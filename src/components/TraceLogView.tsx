import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { TraceEntry } from '../vm/types';

interface TraceLogViewProps {
  trace: TraceEntry[];
  onGoToWorkbench: () => void;
}

export const TraceLogView: React.FC<TraceLogViewProps> = ({ trace, onGoToWorkbench }) => {
  const [filter, setFilter] = useState('');

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return trace;
    return trace.filter(
      (entry) =>
        entry.instructionText.toLowerCase().includes(q) ||
        entry.effectSummary.toLowerCase().includes(q) ||
        String(entry.cycle).includes(q)
    );
  }, [trace, filter]);

  const handleExportCSV = () => {
    const header = 'cycle,pc,line,instruction,effect,zf,nf\n';
    const rows = trace
      .map(
        (t) =>
          `${t.cycle},${t.pc},${t.lineNumber},"${t.instructionText.replace(/"/g, '""')}","${t.effectSummary.replace(/"/g, '""')}",${t.zf ? 1 : 0},${t.nf ? 1 : 0}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tinyvm-execution-trace.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold text-slate-900">Execution Trace Log</h2>
          <span className="text-xs text-slate-500 tabular-nums">{trace.length} cycles recorded</span>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="trace-search" className="sr-only">
            Filter trace entries
          </label>
          <input
            id="trace-search"
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter instruction or effect..."
            className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600"
          />
          <button
            type="button"
            disabled={trace.length === 0}
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {trace.length === 0 ? (
        <div className="py-16 px-6 text-center">
          <p className="text-sm font-medium text-slate-900">No execution trace recorded yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Step through or run a program in the Workbench to inspect cycle-by-cycle instruction effects.
          </p>
          <button
            type="button"
            onClick={onGoToWorkbench}
            className="mt-4 px-4 py-2 text-xs font-semibold bg-sky-700 hover:bg-sky-800 text-white rounded-lg transition-colors cursor-pointer"
          >
            Open Workbench
          </button>
        </div>
      ) : (
        <div className="max-h-[600px] overflow-y-auto">
          <table className="w-full text-left border-collapse font-mono text-xs">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-4 font-medium w-20">Cycle</th>
                <th className="py-2.5 px-4 font-medium w-16">PC</th>
                <th className="py-2.5 px-4 font-medium w-16">Line</th>
                <th className="py-2.5 px-4 font-medium">Instruction</th>
                <th className="py-2.5 px-4 font-medium">State Effect</th>
                <th className="py-2.5 px-4 font-medium w-24 text-right">Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((entry) => (
                <tr key={entry.cycle} className="hover:bg-slate-50/80">
                  <td className="py-2 px-4 text-slate-500 tabular-nums">{entry.cycle}</td>
                  <td className="py-2 px-4 text-slate-700 tabular-nums">{entry.pc}</td>
                  <td className="py-2 px-4 text-slate-400 tabular-nums">{entry.lineNumber}</td>
                  <td className="py-2 px-4 font-medium text-slate-900">{entry.instructionText}</td>
                  <td className="py-2 px-4 text-sky-800">{entry.effectSummary}</td>
                  <td className="py-2 px-4 text-right text-slate-600 tabular-nums">
                    Z:{entry.zf ? 1 : 0} N:{entry.nf ? 1 : 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
