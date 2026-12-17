import React, { useState } from 'react';
import { VMState } from '../vm/types';

interface VMStatePaneProps {
  vmState: VMState;
  onEditMemoryCell: (addr: number, val: number) => void;
}

export const VMStatePane: React.FC<VMStatePaneProps> = ({ vmState, onEditMemoryCell }) => {
  const [memPage, setMemPage] = useState<'low' | 'high'>('low');
  const [regFormat, setRegFormat] = useState<'dec' | 'hex'>('dec');

  const formatSignedHex = (val: number) => {
    const unsigned = val >>> 0;
    return `0x${unsigned.toString(16).toUpperCase().padStart(8, '0')}`;
  };

  const memStart = memPage === 'low' ? 0 : 32;
  const visibleMemory = vmState.memory.slice(memStart, memStart + 32);

  return (
    <section
      aria-label="Virtual Machine Hardware State"
      className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden flex-1 flex flex-col justify-between"
    >
      {/* 1. Registers & Architectural Flags */}
      <div className="p-3.5">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-slate-900">Registers &amp; Flags</h2>
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setRegFormat('dec')}
              className={`px-2.5 py-0.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                regFormat === 'dec' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dec
            </button>
            <button
              type="button"
              onClick={() => setRegFormat('hex')}
              className={`px-2.5 py-0.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                regFormat === 'hex' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hex
            </button>
          </div>
        </div>

        {/* R0..R7 */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
          {vmState.registers.map((val, idx) => {
            const changed = vmState.lastChangedReg === idx;
            return (
              <div
                key={idx}
                data-testid={`register-R${idx}`}
                className={`px-2.5 py-1.5 rounded-lg border transition-colors ${
                  changed
                    ? 'bg-sky-50 border-sky-300 text-sky-950'
                    : 'bg-slate-50/70 border-slate-200 text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                  <span className="font-mono">R{idx}</span>
                  {changed && <span className="text-sky-700 font-semibold">Updated</span>}
                </div>
                <div className="font-mono text-sm font-semibold tabular-nums truncate">
                  {regFormat === 'dec' ? val : formatSignedHex(val)}
                </div>
              </div>
            );
          })}
        </div>

        {/* Architectural registers & flags */}
        <div className="grid grid-cols-5 gap-2 text-center">
          <div className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="text-[10px] font-medium text-slate-500 font-mono">PC</div>
            <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">{vmState.pc}</div>
          </div>
          <div className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="text-[10px] font-medium text-slate-500 font-mono">SP</div>
            <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">{vmState.sp}</div>
          </div>
          <div className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="text-[10px] font-medium text-slate-500 font-mono">FP</div>
            <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">{vmState.fp}</div>
          </div>
          <div
            className={`px-2 py-1 rounded-lg border ${
              vmState.zf ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-slate-50/70 border-slate-200 text-slate-600'
            }`}
          >
            <div className="text-[10px] font-medium font-mono">ZF</div>
            <div className="font-mono text-xs font-semibold tabular-nums">{vmState.zf ? '1' : '0'}</div>
          </div>
          <div
            className={`px-2 py-1 rounded-lg border ${
              vmState.nf ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-slate-50/70 border-slate-200 text-slate-600'
            }`}
          >
            <div className="text-[10px] font-medium font-mono">NF</div>
            <div className="font-mono text-xs font-semibold tabular-nums">{vmState.nf ? '1' : '0'}</div>
          </div>
        </div>
      </div>

      {/* 2. Linear Memory (RAM) */}
      <div className="p-3.5">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Linear Memory</h2>
            <span className="text-xs text-slate-500 hidden sm:inline">64 Words · Click cell to edit</span>
          </div>
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMemPage('low')}
              className={`px-2.5 py-0.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                memPage === 'low' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              00–31
            </button>
            <button
              type="button"
              onClick={() => setMemPage('high')}
              className={`px-2.5 py-0.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                memPage === 'high' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              32–63
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
          {visibleMemory.map((val, offset) => {
            const addr = memStart + offset;
            const isWritten = vmState.lastChangedMem === addr;
            const isRead = vmState.lastReadMem === addr;
            const nonZero = val !== 0;
            return (
              <div
                key={addr}
                className={`rounded-md border px-1 py-0.5 text-center transition-colors ${
                  isWritten
                    ? 'bg-amber-50 border-amber-300'
                    : isRead
                    ? 'bg-sky-50 border-sky-300'
                    : nonZero
                    ? 'bg-slate-100 border-slate-300'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="text-[10px] font-mono text-slate-400 tabular-nums leading-tight">
                  [{addr.toString().padStart(2, '0')}]
                </div>
                <input
                  type="number"
                  aria-label={`Memory address ${addr}`}
                  value={val}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    onEditMemoryCell(addr, Number.isNaN(parsed) ? 0 : parsed);
                  }}
                  className="w-full bg-transparent text-center font-mono text-xs font-semibold text-slate-900 tabular-nums focus:outline-none focus:text-sky-700 leading-tight"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Operand Stack & Call Stack */}
      <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <h3 className="text-xs font-semibold text-slate-900">Operand Stack</h3>
            <span className="text-xs text-slate-500 tabular-nums">{vmState.operandStack.length} items</span>
          </div>
          <div className="h-20 overflow-y-auto border border-slate-200 rounded-lg bg-slate-50/70 p-1.5 font-mono text-xs">
            {vmState.operandStack.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-400">Empty stack</div>
            ) : (
              <div className="flex flex-col-reverse gap-1">
                {vmState.operandStack.map((item, i) => (
                  <div
                    key={i}
                    className={`flex items-center justify-between px-2 py-0.5 rounded ${
                      i === vmState.operandStack.length - 1
                        ? 'bg-sky-100 text-sky-900 font-semibold'
                        : 'bg-white text-slate-700'
                    }`}
                  >
                    <span className="text-[10px] text-slate-400">#{i}</span>
                    <span className="tabular-nums">{item}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <h3 className="text-xs font-semibold text-slate-900">Call Stack</h3>
            <span className="text-xs text-slate-500 tabular-nums">{vmState.callStack.length} frames</span>
          </div>
          <div className="h-20 overflow-y-auto border border-slate-200 rounded-lg bg-slate-50/70 p-1.5 font-mono text-xs">
            {vmState.callStack.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-400">Top-level frame</div>
            ) : (
              <div className="flex flex-col-reverse gap-1">
                {vmState.callStack.map((frame, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-800"
                  >
                    <span className="font-semibold truncate">{frame.targetLabel}()</span>
                    <span className="text-[11px] text-slate-500 tabular-nums">ret → {frame.returnAddress}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. Standard Output Console */}
      <div className="p-3.5">
        <div className="flex items-center justify-between mb-1.5">
          <h3 className="text-xs font-semibold text-slate-900">Output Console</h3>
          <span className="text-xs text-slate-500 tabular-nums">
            {vmState.output.length} values · {vmState.charOutput.length} chars
          </span>
        </div>
        <div
          data-testid="vm-console-output"
          className="min-h-[56px] max-h-24 overflow-y-auto rounded-lg bg-slate-900 text-slate-100 px-3 py-2 font-mono text-xs leading-relaxed"
        >
          {vmState.output.length === 0 && !vmState.charOutput ? (
            <span className="text-slate-400">No output emitted yet. Use OUT or OUTC instructions.</span>
          ) : (
            <div className="space-y-1">
              {vmState.charOutput && (
                <div className="text-emerald-300 whitespace-pre-wrap">{vmState.charOutput}</div>
              )}
              {vmState.output.length > 0 && (
                <div className="text-slate-100 tabular-nums">{vmState.output.join(', ')}</div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
