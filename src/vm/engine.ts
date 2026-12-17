import { AssembledInstruction, Operand, TraceEntry, VMSnapshot, VMState, VMStatus } from './types';

export const MEMORY_WORDS = 64;
export const MAX_STACK_DEPTH = 128;
export const MAX_HISTORY = 400;
export const MAX_RUN_CYCLES = 10000;

export function createSnapshot(state: VMSnapshot): VMSnapshot {
  return {
    registers: [...state.registers],
    pc: state.pc,
    sp: state.sp,
    fp: state.fp,
    zf: state.zf,
    nf: state.nf,
    memory: [...state.memory],
    operandStack: [...state.operandStack],
    callStack: state.callStack.map((f) => ({ ...f })),
    output: [...state.output],
    charOutput: state.charOutput,
    cycle: state.cycle,
    status: state.status,
    faultMessage: state.faultMessage,
    lastChangedReg: state.lastChangedReg,
    lastChangedMem: state.lastChangedMem,
    lastReadMem: state.lastReadMem,
  };
}

export function createInitialVMState(initialMemory?: number[]): VMState {
  const memory = new Array<number>(MEMORY_WORDS).fill(0);
  if (initialMemory) {
    for (let i = 0; i < Math.min(initialMemory.length, MEMORY_WORDS); i++) {
      memory[i] = initialMemory[i] | 0;
    }
  }

  return {
    registers: new Array<number>(8).fill(0),
    pc: 0,
    sp: 0,
    fp: 0,
    zf: false,
    nf: false,
    memory,
    operandStack: [],
    callStack: [],
    output: [],
    charOutput: '',
    cycle: 0,
    status: 'ready',
    faultMessage: null,
    lastChangedReg: null,
    lastChangedMem: null,
    lastReadMem: null,
    trace: [],
    history: [],
  };
}

function readValue(op: Operand, registers: number[]): number {
  if (op.kind === 'reg') return registers[op.reg] | 0;
  if (op.kind === 'imm') return op.value | 0;
  return 0;
}

function resolveMemAddress(op: Operand, registers: number[]): number {
  if (op.kind !== 'mem') return -1;
  const base = op.base !== undefined ? registers[op.base] | 0 : 0;
  return (base + op.offset) | 0;
}

export function stepVM(
  state: VMState,
  instructions: AssembledInstruction[],
  breakpoints: Set<number> = new Set(),
  respectBreakpoints = false
): VMState {
  if (state.status === 'halted' || state.status === 'fault') {
    return state;
  }

  if (instructions.length === 0) {
    return {
      ...state,
      status: 'halted',
    };
  }

  if (state.pc < 0 || state.pc >= instructions.length) {
    return {
      ...state,
      status: 'halted',
    };
  }

  const instr = instructions[state.pc];
  if (respectBreakpoints && breakpoints.has(instr.lineNumber)) {
    return {
      ...state,
      status: 'breakpoint',
    };
  }

  const prevSnapshot = createSnapshot(state);
  const nextRegisters = [...state.registers];
  const nextMemory = [...state.memory];
  const nextOperandStack = [...state.operandStack];
  const nextCallStack = state.callStack.map((f) => ({ ...f }));
  const nextOutput = [...state.output];
  let nextCharOutput = state.charOutput;
  let nextPC = state.pc + 1;
  let nextSP = state.sp;
  let nextFP = state.fp;
  let nextZF = state.zf;
  let nextNF = state.nf;
  let nextStatus: VMStatus =
    state.status === 'ready' || state.status === 'breakpoint' ? 'paused' : state.status;
  let faultMessage: string | null = null;
  let lastChangedReg: number | null = null;
  let lastChangedMem: number | null = null;
  let lastReadMem: number | null = null;
  let effectSummary = '';

  const setReg = (regIdx: number, val: number) => {
    const signed = val | 0;
    nextRegisters[regIdx] = signed;
    lastChangedReg = regIdx;
  };

  const setFlags = (val: number) => {
    const signed = val | 0;
    nextZF = signed === 0;
    nextNF = signed < 0;
  };

  const fault = (msg: string) => {
    nextStatus = 'fault';
    faultMessage = msg;
    effectSummary = `FAULT: ${msg}`;
  };

  const ops = instr.operands;

  switch (instr.opcode) {
    case 'NOP': {
      effectSummary = 'No operation';
      break;
    }
    case 'MOV': {
      const rd = (ops[0] as Extract<Operand, { kind: 'reg' }>).reg;
      const val = readValue(ops[1], nextRegisters);
      setReg(rd, val);
      effectSummary = `R${rd} = ${val | 0}`;
      break;
    }
    case 'LOAD': {
      const rd = (ops[0] as Extract<Operand, { kind: 'reg' }>).reg;
      const addr = resolveMemAddress(ops[1], nextRegisters);
      if (addr < 0 || addr >= MEMORY_WORDS) {
        fault(`Memory read out of bounds at address [${addr}] (valid 0..${MEMORY_WORDS - 1}).`);
        break;
      }
      const val = nextMemory[addr] | 0;
      setReg(rd, val);
      lastReadMem = addr;
      effectSummary = `R${rd} = MEM[${addr}] (${val})`;
      break;
    }
    case 'STORE': {
      const rs = (ops[0] as Extract<Operand, { kind: 'reg' }>).reg;
      const addr = resolveMemAddress(ops[1], nextRegisters);
      if (addr < 0 || addr >= MEMORY_WORDS) {
        fault(`Memory write out of bounds at address [${addr}] (valid 0..${MEMORY_WORDS - 1}).`);
        break;
      }
      const val = nextRegisters[rs] | 0;
      nextMemory[addr] = val;
      lastChangedMem = addr;
      effectSummary = `MEM[${addr}] = ${val}`;
      break;
    }
    case 'PUSH': {
      if (nextOperandStack.length >= MAX_STACK_DEPTH) {
        fault(`Operand stack overflow (max ${MAX_STACK_DEPTH} entries).`);
        break;
      }
      const val = readValue(ops[0], nextRegisters);
      nextOperandStack.push(val);
      nextSP = nextOperandStack.length;
      effectSummary = `PUSH ${val} (SP=${nextSP})`;
      break;
    }
    case 'POP': {
      if (nextOperandStack.length === 0) {
        fault('Operand stack underflow on POP.');
        break;
      }
      const rd = (ops[0] as Extract<Operand, { kind: 'reg' }>).reg;
      const val = nextOperandStack.pop()! | 0;
      nextSP = nextOperandStack.length;
      setReg(rd, val);
      effectSummary = `R${rd} = POP (${val})`;
      break;
    }
    case 'ADD':
    case 'SUB':
    case 'MUL':
    case 'DIV':
    case 'MOD':
    case 'AND':
    case 'OR':
    case 'XOR':
    case 'SHL':
    case 'SHR': {
      const rd = (ops[0] as Extract<Operand, { kind: 'reg' }>).reg;
      const ra = (ops[1] as Extract<Operand, { kind: 'reg' }>).reg;
      const a = nextRegisters[ra] | 0;
      const b = readValue(ops[2], nextRegisters);
      let res = 0;

      if (instr.opcode === 'ADD') res = (a + b) | 0;
      else if (instr.opcode === 'SUB') res = (a - b) | 0;
      else if (instr.opcode === 'MUL') res = Math.imul(a, b);
      else if (instr.opcode === 'DIV') {
        if (b === 0) {
          fault('Division by zero.');
          break;
        }
        res = Math.trunc(a / b) | 0;
      } else if (instr.opcode === 'MOD') {
        if (b === 0) {
          fault('Modulo by zero.');
          break;
        }
        res = (a % b) | 0;
      } else if (instr.opcode === 'AND') res = a & b;
      else if (instr.opcode === 'OR') res = a | b;
      else if (instr.opcode === 'XOR') res = a ^ b;
      else if (instr.opcode === 'SHL') res = a << (b & 31);
      else if (instr.opcode === 'SHR') res = a >> (b & 31);

      setReg(rd, res);
      setFlags(res);
      effectSummary = `R${rd} = ${res}`;
      break;
    }
    case 'CMP': {
      const ra = (ops[0] as Extract<Operand, { kind: 'reg' }>).reg;
      const a = nextRegisters[ra] | 0;
      const b = readValue(ops[1], nextRegisters);
      const diff = (a - b) | 0;
      setFlags(diff);
      effectSummary = `CMP(${a}, ${b}) → ZF=${nextZF ? 1 : 0}, NF=${nextNF ? 1 : 0}`;
      break;
    }
    case 'JMP': {
      const target = (ops[0] as Extract<Operand, { kind: 'label' }>).resolvedAddress!;
      nextPC = target;
      effectSummary = `PC → ${target} (${(ops[0] as Extract<Operand, { kind: 'label' }>).name})`;
      break;
    }
    case 'JZ': {
      const target = (ops[0] as Extract<Operand, { kind: 'label' }>).resolvedAddress!;
      if (nextZF) {
        nextPC = target;
        effectSummary = `Taken → PC=${target}`;
      } else {
        effectSummary = 'Not taken';
      }
      break;
    }
    case 'JNZ': {
      const target = (ops[0] as Extract<Operand, { kind: 'label' }>).resolvedAddress!;
      if (!nextZF) {
        nextPC = target;
        effectSummary = `Taken → PC=${target}`;
      } else {
        effectSummary = 'Not taken';
      }
      break;
    }
    case 'JLT': {
      const target = (ops[0] as Extract<Operand, { kind: 'label' }>).resolvedAddress!;
      if (nextNF) {
        nextPC = target;
        effectSummary = `Taken → PC=${target}`;
      } else {
        effectSummary = 'Not taken';
      }
      break;
    }
    case 'JGT': {
      const target = (ops[0] as Extract<Operand, { kind: 'label' }>).resolvedAddress!;
      if (!nextZF && !nextNF) {
        nextPC = target;
        effectSummary = `Taken → PC=${target}`;
      } else {
        effectSummary = 'Not taken';
      }
      break;
    }
    case 'JLE': {
      const target = (ops[0] as Extract<Operand, { kind: 'label' }>).resolvedAddress!;
      if (nextZF || nextNF) {
        nextPC = target;
        effectSummary = `Taken → PC=${target}`;
      } else {
        effectSummary = 'Not taken';
      }
      break;
    }
    case 'JGE': {
      const target = (ops[0] as Extract<Operand, { kind: 'label' }>).resolvedAddress!;
      if (!nextNF) {
        nextPC = target;
        effectSummary = `Taken → PC=${target}`;
      } else {
        effectSummary = 'Not taken';
      }
      break;
    }
    case 'CALL': {
      if (nextCallStack.length >= MAX_STACK_DEPTH) {
        fault(`Call stack overflow (max recursion depth ${MAX_STACK_DEPTH}).`);
        break;
      }
      const labelOp = ops[0] as Extract<Operand, { kind: 'label' }>;
      const target = labelOp.resolvedAddress!;
      nextCallStack.push({
        returnAddress: state.pc + 1,
        targetLabel: labelOp.name,
        entryAddress: target,
        savedFP: nextFP,
      });
      nextFP = nextCallStack.length;
      nextPC = target;
      effectSummary = `CALL ${labelOp.name} (ret=${state.pc + 1})`;
      break;
    }
    case 'RET': {
      if (nextCallStack.length === 0) {
        nextStatus = 'halted';
        effectSummary = 'Top-level RET → Halted';
        break;
      }
      const frame = nextCallStack.pop()!;
      nextPC = frame.returnAddress;
      nextFP = frame.savedFP;
      effectSummary = `RET → PC=${nextPC}`;
      break;
    }
    case 'OUT': {
      const val = readValue(ops[0], nextRegisters);
      nextOutput.push(String(val));
      effectSummary = `OUT ${val}`;
      break;
    }
    case 'OUTC': {
      const val = readValue(ops[0], nextRegisters);
      const ch = String.fromCharCode(val & 0xff);
      nextCharOutput += ch;
      effectSummary = `OUTC '${ch === '\n' ? '\\n' : ch}' (${val})`;
      break;
    }
    case 'HALT': {
      nextStatus = 'halted';
      nextPC = state.pc;
      effectSummary = 'HALT';
      break;
    }
  }

  if (faultMessage === null && nextStatus !== 'halted' && nextPC >= instructions.length) {
    nextStatus = 'halted';
  }

  const traceEntry: TraceEntry = {
    cycle: state.cycle + 1,
    pc: state.pc,
    lineNumber: instr.lineNumber,
    instructionText: instr.rawText,
    effectSummary,
    zf: nextZF,
    nf: nextNF,
  };

  const nextHistory = [...state.history, prevSnapshot];
  if (nextHistory.length > MAX_HISTORY) {
    nextHistory.shift();
  }

  return {
    registers: nextRegisters,
    pc: nextPC,
    sp: nextSP,
    fp: nextFP,
    zf: nextZF,
    nf: nextNF,
    memory: nextMemory,
    operandStack: nextOperandStack,
    callStack: nextCallStack,
    output: nextOutput,
    charOutput: nextCharOutput,
    cycle: state.cycle + 1,
    status: nextStatus,
    faultMessage,
    lastChangedReg,
    lastChangedMem,
    lastReadMem,
    trace: [...state.trace, traceEntry],
    history: nextHistory,
  };
}

export function stepBackVM(state: VMState): VMState {
  if (state.history.length === 0) {
    return state;
  }
  const previous = state.history[state.history.length - 1];
  return {
    ...previous,
    status: previous.cycle === 0 ? 'ready' : 'paused',
    trace: state.trace.slice(0, -1),
    history: state.history.slice(0, -1),
  };
}

export function runProgramToStop(
  initialState: VMState,
  instructions: AssembledInstruction[],
  breakpoints: Set<number> = new Set(),
  maxCycles: number = MAX_RUN_CYCLES
): VMState {
  let curr = initialState;
  if (curr.status === 'breakpoint') {
    // Step past the current breakpoint instruction once before checking subsequent breakpoints
    curr = stepVM(curr, instructions, breakpoints, false);
  }
  let executed = 0;
  while (curr.status !== 'halted' && curr.status !== 'fault' && curr.status !== 'breakpoint') {
    if (executed >= maxCycles) {
      return {
        ...curr,
        status: 'fault',
        faultMessage: `Execution cycle limit (${maxCycles}) exceeded — possible infinite loop.`,
      };
    }
    curr = stepVM(curr, instructions, breakpoints, true);
    executed++;
  }
  return curr;
}
