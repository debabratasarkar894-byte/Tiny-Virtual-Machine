import React, { useMemo, useState } from 'react';
import { ArrowRight, AlertCircle } from 'lucide-react';
import { compileMiniLangToIR } from '../vm/compiler';
import { MINI_LANG_PRESETS } from '../vm/presets';

interface MiniCompilerViewProps {
  onLoadIRIntoVM: (irCode: string, title: string) => void;
}

export const MiniCompilerView: React.FC<MiniCompilerViewProps> = ({ onLoadIRIntoVM }) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(MINI_LANG_PRESETS[0].id);
  const [source, setSource] = useState<string>(MINI_LANG_PRESETS[0].code);

  const compiled = useMemo(() => compileMiniLangToIR(source), [source]);

  const handlePresetChange = (id: string) => {
    setSelectedPresetId(id);
    const found = MINI_LANG_PRESETS.find((p) => p.id === id);
    if (found) setSource(found.code);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label htmlFor="minilang-preset" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Example
            </label>
            <select
              id="minilang-preset"
              value={selectedPresetId}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              {MINI_LANG_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
          <span className="text-xs text-slate-500">
            Supports <code className="font-mono text-slate-700">let</code>,{' '}
            <code className="font-mono text-slate-700">fn</code>,{' '}
            <code className="font-mono text-slate-700">if/else</code>,{' '}
            <code className="font-mono text-slate-700">while</code>,{' '}
            <code className="font-mono text-slate-700">return</code>, and{' '}
            <code className="font-mono text-slate-700">print()</code>
          </span>
        </div>

        <button
          type="button"
          disabled={!compiled.success}
          onClick={() => onLoadIRIntoVM(compiled.irCode, 'Compiled Mini-Lang')}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-sky-700 hover:bg-sky-800 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <span>Load IR into VM</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Side-by-Side Source & Lowered IR */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden h-[540px]">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between shrink-0">
            <h2 className="text-sm font-semibold text-slate-900">High-Level Source (Mini-Lang)</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {source.split(/\r?\n/).length} lines
            </span>
          </div>
          <label htmlFor="minilang-source" className="sr-only">
            Mini-Lang Source Code Editor
          </label>
          <textarea
            id="minilang-source"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            spellCheck={false}
            className="flex-1 p-4 font-mono text-[13px] leading-6 text-slate-900 bg-slate-50/40 resize-none focus:outline-none overflow-auto"
          />
        </section>

        <section className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden h-[540px]">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between shrink-0">
            <h2 className="text-sm font-semibold text-slate-900">Generated TinyIR Intermediate Code</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {compiled.success
                ? `${compiled.stats.functions} functions · ${compiled.stats.irLines} instructions`
                : 'Compile error'}
            </span>
          </div>

          {!compiled.success ? (
            <div role="alert" className="p-4 m-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-900">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-semibold">Compilation Failed</div>
                <div className="mt-1">{compiled.error}</div>
              </div>
            </div>
          ) : (
            <pre
              data-testid="compiled-ir-preview"
              className="flex-1 p-4 font-mono text-[13px] leading-6 text-slate-800 bg-slate-50/40 overflow-auto whitespace-pre"
            >
              {compiled.irCode}
            </pre>
          )}
        </section>
      </div>
    </div>
  );
};
