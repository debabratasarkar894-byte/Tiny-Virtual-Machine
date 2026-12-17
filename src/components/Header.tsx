import React from 'react';
import { Pause, Play } from 'lucide-react';

export type AppView = 'workbench' | 'compiler' | 'isa' | 'trace';

interface HeaderProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  isRunning: boolean;
  canRun: boolean;
  onToggleRun: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'workbench', label: 'Workbench' },
  { id: 'compiler', label: 'Mini-Compiler' },
  { id: 'isa', label: 'ISA Reference' },
  { id: 'trace', label: 'Trace Log' },
];

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onSelectView,
  isRunning,
  canRun,
  onToggleRun,
}) => {
  return (
    <header className="bg-white border-b border-slate-200">
      <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-4 md:gap-8">
        <a
          href="#workbench"
          onClick={(e) => {
            e.preventDefault();
            onSelectView('workbench');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 rounded"
        >
          TinyVM
        </a>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                  active
                    ? 'border-sky-600 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onToggleRun}
            disabled={!canRun && !isRunning}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sky-600 ${
              isRunning
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-sky-700 hover:bg-sky-800 text-white'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{isRunning ? 'Pause' : 'Run Program'}</span>
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav aria-label="Mobile navigation" className="md:hidden px-4 border-t border-slate-100 flex items-center justify-between gap-2 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-sky-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
