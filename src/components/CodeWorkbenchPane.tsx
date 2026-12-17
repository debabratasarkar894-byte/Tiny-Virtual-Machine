import React, { useRef } from 'react';
import { AlertCircle, Check, Copy, Save } from 'lucide-react';
import { AssemblyResult, VMStatus } from '../vm/types';

interface CodeWorkbenchPaneProps {
  sourceCode: string;
  onChangeSource: (next: string) => void;
  assembly: AssemblyResult;
  currentPC: number;
  vmStatus: VMStatus;
  faultMessage: string | null;
  breakpoints: Set<number>;
  onToggleBreakpoint: (lineNumber: number) => void;
  editorMode: 'ir' | 'bytecode';
  onChangeEditorMode: (mode: 'ir' | 'bytecode') => void;
  onSaveProgram: () => void;
  onResetVM: () => void;
  savedNotice: boolean;
}

export const CodeWorkbenchPane: React.FC<CodeWorkbenchPaneProps> = ({
  sourceCode,
  onChangeSource,
  assembly,
  currentPC,
  vmStatus,
  faultMessage,
  breakpoints,
  onToggleBreakpoint,
  editorMode,
  onChangeEditorMode,
  onSaveProgram,
  onResetVM,
  savedNotice,
}) => {
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [copied, setCopied] = React.useState(false);

  const lines = sourceCode.split(/\r?\n/);
  const activeInstruction = assembly.instructions[currentPC];
  const activeLineNumber =
    vmStatus !== 'halted' && activeInstruction ? activeInstruction.lineNumber : null;

  const diagnosticLines = new Map<number, string>();
  for (const d of assembly.diagnostics) {
    if (!diagnosticLines.has(d.lineNumber)) {
      diagnosticLines.set(d.lineNumber, d.message);
    }
  }

  const handleScroll = () => {
    if (gutterRef.current && textareaRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sourceCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  return (
    <section
      aria-label="Intermediate Code Workspace"
      className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden min-h-[540px]"
    >
      {/* Panel Header */}
      <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-sm font-semibold text-slate-900 whitespace-nowrap shrink-0">Intermediate Code</h2>
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg" role="tablist" aria-label="Code view mode">
            <button
              type="button"
              role="tab"
              aria-selected={editorMode === 'ir'}
              onClick={() => onChangeEditorMode('ir')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                editorMode === 'ir'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              IR Editor
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={editorMode === 'bytecode'}
              onClick={() => onChangeEditorMode('bytecode')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                editorMode === 'bytecode'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bytecode ({assembly.instructions.length * 4}B)
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={onSaveProgram}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {savedNotice ? <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> : <Save className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{savedNotice ? 'Saved' : 'Save Snippet'}</span>
          </button>
        </div>
      </div>

      {/* Diagnostics or Runtime Fault Banner */}
      {(!assembly.success || (vmStatus === 'fault' && faultMessage)) && (
        <div
          role="alert"
          className="px-4 py-2.5 bg-red-50 border-b border-red-200 flex items-start justify-between gap-3 text-xs text-red-900"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-semibold">
                {!assembly.success ? 'Assembly Error' : 'Runtime Fault'}:
              </span>{' '}
              {!assembly.success
                ? `Line ${assembly.diagnostics[0].lineNumber} — ${assembly.diagnostics[0].message}`
                : faultMessage}
            </div>
          </div>
          {vmStatus === 'fault' && (
            <button
              type="button"
              onClick={onResetVM}
              className="px-2.5 py-1 text-xs font-medium bg-white border border-red-300 text-red-800 rounded hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset VM
            </button>
          )}
        </div>
      )}

      {/* Editor or Bytecode Table */}
      {editorMode === 'ir' ? (
        <div className="relative flex flex-1 min-h-[460px] max-h-[620px] overflow-hidden bg-slate-50/40">
          {/* Line numbers & Breakpoints gutter */}
          <div
            ref={gutterRef}
            aria-label="Line numbers and breakpoints"
            className="w-16 shrink-0 bg-slate-50 border-r border-slate-200 py-3 overflow-hidden select-none font-mono text-xs"
          >
            {lines.map((_, index) => {
              const lineNum = index + 1;
              const isBP = breakpoints.has(lineNum);
              const isActive = activeLineNumber === lineNum;
              const hasErr = diagnosticLines.has(lineNum);
              const hasInstr = assembly.lineToAddress[lineNum] !== undefined;

              return (
                <div
                  key={lineNum}
                  className={`h-6 px-2 flex items-center justify-between ${
                    isActive
                      ? 'bg-sky-100/90 text-sky-900 font-semibold'
                      : hasErr
                      ? 'bg-red-100 text-red-800 font-semibold'
                      : 'text-slate-400'
                  }`}
                >
                  <button
                    type="button"
                    disabled={!hasInstr}
                    onClick={() => onToggleBreakpoint(lineNum)}
                    aria-label={
                      isBP
                        ? `Remove breakpoint on line ${lineNum}`
                        : `Set breakpoint on line ${lineNum}`
                    }
                    title={hasInstr ? 'Toggle breakpoint' : undefined}
                    className={`w-4 h-4 flex items-center justify-center rounded-sm transition-colors ${
                      hasInstr ? 'cursor-pointer hover:bg-slate-200/80' : 'cursor-default opacity-30'
                    }`}
                  >
                    {isBP ? (
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-600 block" />
                    ) : isActive ? (
                      <span className="text-[10px] text-sky-700 font-bold" aria-hidden="true">▶</span>
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-transparent block" />
                    )}
                  </button>
                  <span className="tabular-nums">{lineNum}</span>
                </div>
              );
            })}
          </div>

          {/* Code Textarea with active line highlight strip */}
          <div className="relative flex-1 overflow-hidden">
            {activeLineNumber !== null && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 h-6 bg-sky-50 border-y border-sky-200/70 transition-transform duration-100"
                style={{
                  transform: `translateY(${12 + (activeLineNumber - 1) * 24 - (textareaRef.current?.scrollTop ?? 0)}px)`,
                }}
              />
            )}
            <label htmlFor="tinyir-editor" className="sr-only">
              TinyIR Intermediate Code Editor
            </label>
            <textarea
              id="tinyir-editor"
              ref={textareaRef}
              value={sourceCode}
              onChange={(e) => onChangeSource(e.target.value)}
              onScroll={handleScroll}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              className="relative z-10 w-full h-full resize-none bg-transparent py-3 px-4 font-mono text-[13px] leading-6 text-slate-900 focus:outline-none overflow-auto whitespace-pre"
            />
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-[460px] max-h-[620px] overflow-y-auto">
          {assembly.instructions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No assembled instructions yet. Enter TinyIR instructions in the IR Editor tab.
            </div>
          ) : (
            <table className="w-full text-left border-collapse font-mono text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 px-3 font-medium w-14">Addr</th>
                  <th className="py-2 px-3 font-medium w-28">Word (32-bit)</th>
                  <th className="py-2 px-3 font-medium w-24">Label</th>
                  <th className="py-2 px-3 font-medium">Instruction</th>
                  <th className="py-2 px-3 font-medium w-16 text-right">Line</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assembly.instructions.map((instr) => {
                  const isPC = vmStatus !== 'halted' && instr.address === currentPC;
                  const isBP = breakpoints.has(instr.lineNumber);
                  return (
                    <tr
                      key={instr.address}
                      onClick={() => onToggleBreakpoint(instr.lineNumber)}
                      className={`cursor-pointer transition-colors ${
                        isPC
                          ? 'bg-sky-50 text-sky-950 font-semibold'
                          : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <td className="py-2 px-3 tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isBP ? 'bg-amber-600' : isPC ? 'bg-sky-600' : 'bg-transparent'
                            }`}
                          />
                          0x{instr.address.toString(16).toUpperCase().padStart(2, '0')}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-600 tabular-nums">{instr.bytecodeHex}</td>
                      <td className="py-2 px-3 text-sky-700">{instr.labelHere ? `${instr.labelHere}:` : '—'}</td>
                      <td className="py-2 px-3">{instr.rawText}</td>
                      <td className="py-2 px-3 text-right text-slate-400 tabular-nums">{instr.lineNumber}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Quiet Footer Metadata */}
      <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
        <span>
          Click a gutter line number to toggle a breakpoint
        </span>
        <span className="tabular-nums">
          {assembly.instructions.length} instructions · {Object.keys(assembly.labels).length} labels ·{' '}
          {breakpoints.size} breakpoints
        </span>
      </div>
    </section>
  );
};
