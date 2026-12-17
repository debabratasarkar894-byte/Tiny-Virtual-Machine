import test from 'node:test';
import assert from 'node:assert/strict';
import { assembleIR } from './assembler';
import { compileMiniLangToIR } from './compiler';
import { createInitialVMState, runProgramToStop, stepBackVM, stepVM } from './engine';
import { IR_PRESETS, MINI_LANG_PRESETS } from './presets';

test('assembles and runs all IR presets to expected output', () => {
  for (const preset of IR_PRESETS) {
    const asm = assembleIR(preset.code);
    assert.equal(asm.success, true, `Preset ${preset.id} failed assembly: ${asm.diagnostics.map((d) => d.message).join('; ')}`);
    const initial = createInitialVMState();
    const finalState = runProgramToStop(initial, asm.instructions);
    assert.equal(finalState.status, 'halted', `Preset ${preset.id} ended in ${finalState.status}: ${finalState.faultMessage}`);

    if (preset.id === 'factorial') {
      assert.deepEqual(finalState.output, ['120']);
    } else if (preset.id === 'fibonacci') {
      assert.deepEqual(finalState.output, ['0', '1', '1', '2', '3', '5', '8', '13', '21', '34']);
    } else if (preset.id === 'array_sum') {
      assert.deepEqual(finalState.output, ['150']);
    } else if (preset.id === 'bubble_sort') {
      assert.deepEqual(finalState.output, ['12', '19', '25', '42', '64']);
      assert.deepEqual(finalState.memory.slice(0, 5), [12, 19, 25, 42, 64]);
    } else if (preset.id === 'ascii_banner') {
      assert.equal(finalState.charOutput, 'VM!');
      assert.deepEqual(finalState.output, ['219']);
    }
  }
});

test('step and stepBackVM preserve exact deterministic state', () => {
  const asm = assembleIR(`
    MOV R0, #10
    ADD R1, R0, #5
    OUT R1
    HALT
  `);
  assert.equal(asm.success, true);

  const s0 = createInitialVMState();
  const s1 = stepVM(s0, asm.instructions);
  assert.equal(s1.registers[0], 10);
  assert.equal(s1.cycle, 1);

  const s2 = stepVM(s1, asm.instructions);
  assert.equal(s2.registers[1], 15);
  assert.equal(s2.cycle, 2);

  const back1 = stepBackVM(s2);
  assert.equal(back1.cycle, 1);
  assert.equal(back1.registers[1], 0);
  assert.equal(back1.registers[0], 10);

  const back0 = stepBackVM(back1);
  assert.equal(back0.cycle, 0);
  assert.equal(back0.status, 'ready');
});

test('breakpoints pause execution and resume cleanly', () => {
  const source = [
    'MOV R0, #1',
    'ADD R0, R0, #2',
    'OUT R0',
    'HALT',
  ].join('\n');
  const asm = assembleIR(source);
  assert.equal(asm.success, true);

  const bps = new Set<number>([3]); // line 3: OUT R0
  const s0 = createInitialVMState();
  const paused = runProgramToStop(s0, asm.instructions, bps);
  assert.equal(paused.status, 'breakpoint');
  assert.equal(paused.registers[0], 3);
  assert.deepEqual(paused.output, []);

  const resumed = runProgramToStop(paused, asm.instructions, bps);
  assert.equal(resumed.status, 'halted');
  assert.deepEqual(resumed.output, ['3']);
});

test('runtime division by zero and syntax errors report clean diagnostics', () => {
  const badAsm = assembleIR('MOV R9, #1\nFOO R0');
  assert.equal(badAsm.success, false);
  assert.equal(badAsm.diagnostics.length, 2);

  const divZeroAsm = assembleIR('MOV R0, #10\nDIV R1, R0, #0\nHALT');
  assert.equal(divZeroAsm.success, true);
  const res = runProgramToStop(createInitialVMState(), divZeroAsm.instructions);
  assert.equal(res.status, 'fault');
  assert.match(res.faultMessage ?? '', /Division by zero/);
});

test('Mini-Lang compiler lowers all presets and executes accurately on TinyVM', () => {
  for (const ml of MINI_LANG_PRESETS) {
    const compiled = compileMiniLangToIR(ml.code);
    assert.equal(compiled.success, true, `MiniLang ${ml.id} failed compile: ${compiled.error}`);
    const asm = assembleIR(compiled.irCode);
    assert.equal(asm.success, true, `MiniLang ${ml.id} IR failed assembly: ${asm.diagnostics.map((d) => d.message).join('; ')}`);

    const res = runProgramToStop(createInitialVMState(), asm.instructions);
    assert.equal(res.status, 'halted', `MiniLang ${ml.id} ended in ${res.status}: ${res.faultMessage}`);

    if (ml.id === 'ml_fib_rec') {
      assert.deepEqual(res.output, ['0', '1', '1', '2', '3', '5', '8', '13']);
    } else if (ml.id === 'ml_gcd') {
      assert.deepEqual(res.output, ['21']);
    } else if (ml.id === 'ml_sum_squares') {
      assert.deepEqual(res.output, ['1', '4', '9', '16', '25', '36', '91']);
    }
  }
});
