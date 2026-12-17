import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CirclePause,
  RotateCcw,
  StepBack,
  StepForward,
} from 'lucide-react';
import { CodeWorkbenchPane } from './components/CodeWorkbenchPane';
import { AppView, Header } from './components/Header';
import { ISAReferenceView } from './components/ISAReferenceView';
import { MiniCompilerView } from './components/MiniCompilerView';
import { TraceLogView } from './components/TraceLogView';
import { VMStatePane } from './components/VMStatePane';
import { assembleIR } from './vm/assembler';
import { createInitialVMState, runProgramToStop, stepBackVM, stepVM } from './vm/engine';
import { IR_PRESETS } from './vm/presets';
import { IRPreset, VMState, VMStatus } from './vm/types';

const STORAGE_KEY = 'tinyvm_saved_snippets_v1';

type SpeedOption = 'instant' | 'fast' | 'medium' | 'slow';
const SPEED_DELAYS: Record<SpeedOption, number> = {
  instant: 0,
  fast: 60,
  medium: 220,
  slow: 500,
};

function loadSavedSnippets(): IRPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('workbench');
  const [savedSnippets, setSavedSnippets] = useState<IRPreset[]>(() => loadSavedSnippets());
  const [selectedPresetId, setSelectedPresetId] = useState<string>(IR_PRESETS[0].id);
  const [sourceCode, setSourceCode] = useState<string>(IR_PRESETS[0].code);
  const [editorMode, setEditorMode] = useState<'ir' | 'bytecode'>('ir');
  const [breakpoints, setBreakpoints] = useState<Set<number>>(() => new Set());
  const [speed, setSpeed] = useState<SpeedOption>('fast');
  const [isRunning, setIsRunning] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [vmState, setVmState] = useState<VMState>(() => createInitialVMState());

  const assembly = useMemo(() => assembleIR(sourceCode), [sourceCode]);

  const allPrograms = useMemo(() => [...IR_PRESETS, ...savedSnippets], [savedSnippets]);
  const activePreset = useMemo(
    () => allPrograms.find((p) => p.id === selectedPresetId),
    [allPrograms, selectedPresetId]
  );

  const handleReset = useCallback(() => {
    setIsRunning(false);
    setVmState(createInitialVMState());
  }, []);

  const handleSelectPreset = (id: string) => {
    const found = allPrograms.find((p) => p.id === id);
    if (!found) return;
    setSelectedPresetId(id);
    setSourceCode(found.code);
    setBreakpoints(new Set());
    setIsRunning(false);
    setVmState(createInitialVMState());
  };

  const handleSourceChange = (nextCode: string) => {
    setSourceCode(nextCode);
    setIsRunning(false);
    setVmState(createInitialVMState());
  };

  const handleToggleBreakpoint = (lineNumber: number) => {
    setBreakpoints((prev) => {
      const next = new Set(prev);
      if (next.has(lineNumber)) next.delete(lineNumber);
      else next.add(lineNumber);
      return next;
    });
  };

  const handleStep = useCallback(() => {
    if (!assembly.success) return;
    setIsRunning(false);
    setVmState((prev) => stepVM(prev, assembly.instructions, breakpoints, false));
  }, [assembly, breakpoints]);

  const handleStepBack = useCallback(() => {
    setIsRunning(false);
    setVmState((prev) => stepBackVM(prev));
  }, []);

  const handleToggleRun = useCallback(() => {
    if (!assembly.success) return;
    if (isRunning) {
      setIsRunning(false);
      return;
    }

    // If halted or faulted, restart from cycle 0 before running
    const startingState =
      vmState.status === 'halted' || vmState.status === 'fault'
        ? createInitialVMState()
        : vmState;

    if (speed === 'instant') {
      const completed = runProgramToStop(startingState, assembly.instructions, breakpoints);
      setVmState(completed);
      setIsRunning(false);
      return;
    }

    if (startingState !== vmState) {
      setVmState(startingState);
    } else if (vmState.status === 'breakpoint') {
      // Advance past current breakpoint so Run doesn't immediately pause on the same line
      setVmState((prev) => stepVM(prev, assembly.instructions, breakpoints, false));
    }
    setIsRunning(true);
  }, [assembly, breakpoints, isRunning, speed, vmState]);

  useEffect(() => {
    if (!isRunning) return;
    if (!assembly.success) {
      setIsRunning(false);
      return;
    }

    const delay = SPEED_DELAYS[speed];
    const timer = window.setInterval(() => {
      setVmState((prev) => {
        if (prev.status === 'halted' || prev.status === 'fault' || prev.status === 'breakpoint') {
          setIsRunning(false);
          return prev;
        }
        const next = stepVM(prev, assembly.instructions, breakpoints, true);
        if (next.status === 'halted' || next.status === 'fault' || next.status === 'breakpoint') {
          setIsRunning(false);
        }
        return next;
      });
    }, Math.max(delay, 16));

    return () => window.clearInterval(timer);
  }, [isRunning, speed, assembly, breakpoints]);

  const handleEditMemoryCell = (addr: number, val: number) => {
    setVmState((prev) => {
      const nextMem = [...prev.memory];
      nextMem[addr] = val | 0;
      return {
        ...prev,
        memory: nextMem,
        lastChangedMem: addr,
      };
    });
  };

  const handleSaveSnippet = () => {
    const id = `custom_${Date.now()}`;
    const customIndex = savedSnippets.length + 1;
    const newSnippet: IRPreset = {
      id,
      title: `Custom Program ${customIndex}`,
      category: 'Algorithms',
      summary: 'Saved locally in browser storage.',
      expectedOutput: 'Custom',
      code: sourceCode,
    };
    const next = [...savedSnippets, newSnippet];
    setSavedSnippets(next);
    setSelectedPresetId(id);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleLoadCompiledIR = (irCode: string) => {
    setSourceCode(irCode);
    setSelectedPresetId('compiled_temp');
    setBreakpoints(new Set());
    setIsRunning(false);
    setVmState(createInitialVMState());
    setActiveView('workbench');
  };

  const effectiveStatus: VMStatus = isRunning ? 'running' : vmState.status;

  const statusDisplay = (() => {
    if (!assembly.success) {
      return { label: 'Syntax Error', colorClass: 'text-red-700', icon: <AlertTriangle className="w-3.5 h-3.5 text-red-600" aria-hidden="true" /> };
    }
    switch (effectiveStatus) {
      case 'running':
        return { label: 'Running', colorClass: 'text-sky-700', icon: null };
      case 'breakpoint':
        return { label: 'Breakpoint', colorClass: 'text-amber-700', icon: <CirclePause className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" /> };
      case 'halted':
        return { label: 'Halted', colorClass: 'text-emerald-700', icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> };
      case 'fault':
        return { label: 'Fault', colorClass: 'text-red-700', icon: <AlertTriangle className="w-3.5 h-3.5 text-red-600" aria-hidden="true" /> };
      case 'paused':
        return { label: 'Paused', colorClass: 'text-slate-700', icon: null };
      default:
        return { label: 'Ready', colorClass: 'text-slate-700', icon: null };
    }
  })();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header
        activeView={activeView}
        onSelectView={setActiveView}
        isRunning={isRunning}
        canRun={assembly.success && assembly.instructions.length > 0}
        onToggleRun={handleToggleRun}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-3.5 space-y-3">
        {activeView === 'workbench' && (
          <>
            {/* Workspace Transport & Program Toolbar */}
            <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label htmlFor="preset-select" className="text-xs font-medium text-slate-600 whitespace-nowrap">
                    Program
                  </label>
                  <select
                    id="preset-select"
                    value={selectedPresetId}
                    onChange={(e) => handleSelectPreset(e.target.value)}
                    className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    {selectedPresetId === 'compiled_temp' && (
                      <option value="compiled_temp">Compiled Mini-Lang Output</option>
                    )}
                    <optgroup label="Standard Benchmarks">
                      {IR_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </optgroup>
                    {savedSnippets.length > 0 && (
                      <optgroup label="Saved Snippets">
                        {savedSnippets.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div className="h-5 w-px bg-slate-200 hidden sm:block" aria-hidden="true" />

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleStepBack}
                    disabled={vmState.history.length === 0 || isRunning}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <StepBack className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Step Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStep}
                    disabled={!assembly.success || vmState.status === 'halted' || vmState.status === 'fault' || isRunning}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <StepForward className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Step</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="speed-select" className="text-xs font-medium text-slate-600 whitespace-nowrap">
                    Speed
                  </label>
                  <select
                    id="speed-select"
                    value={speed}
                    onChange={(e) => setSpeed(e.target.value as SpeedOption)}
                    className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
                  >
                    <option value="instant">Instant</option>
                    <option value="fast">Fast (60ms)</option>
                    <option value="medium">Medium (220ms)</option>
                    <option value="slow">Slow (500ms)</option>
                  </select>
                </div>
              </div>

              {/* Clean unboxed execution metadata */}
              <div
                data-testid="vm-status-summary"
                className="flex items-center gap-2 text-xs text-slate-600 tabular-nums"
              >
                <span className={`inline-flex items-center gap-1 font-semibold ${statusDisplay.colorClass}`}>
                  {statusDisplay.icon}
                  <span>{statusDisplay.label}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>Cycle {vmState.cycle}</span>
                <span aria-hidden="true">·</span>
                <span>PC {vmState.pc}</span>
                {activePreset && (
                  <>
                    <span className="hidden xl:inline" aria-hidden="true">·</span>
                    <span className="hidden xl:inline text-slate-500 truncate max-w-[260px]">
                      Expected: {activePreset.expectedOutput}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Main 2-Column Split Workbench */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-6 flex flex-col">
                <CodeWorkbenchPane
                  sourceCode={sourceCode}
                  onChangeSource={handleSourceChange}
                  assembly={assembly}
                  currentPC={vmState.pc}
                  vmStatus={effectiveStatus}
                  faultMessage={vmState.faultMessage}
                  breakpoints={breakpoints}
                  onToggleBreakpoint={handleToggleBreakpoint}
                  editorMode={editorMode}
                  onChangeEditorMode={setEditorMode}
                  onSaveProgram={handleSaveSnippet}
                  onResetVM={handleReset}
                  savedNotice={savedNotice}
                />
              </div>

              <div className="lg:col-span-6 flex flex-col">
                <VMStatePane vmState={vmState} onEditMemoryCell={handleEditMemoryCell} />
              </div>
            </div>
          </>
        )}

        {activeView === 'compiler' && <MiniCompilerView onLoadIRIntoVM={handleLoadCompiledIR} />}

        {activeView === 'isa' && <ISAReferenceView />}

        {activeView === 'trace' && (
          <TraceLogView trace={vmState.trace} onGoToWorkbench={() => setActiveView('workbench')} />
        )}
      </main>
    </div>
  );
}
