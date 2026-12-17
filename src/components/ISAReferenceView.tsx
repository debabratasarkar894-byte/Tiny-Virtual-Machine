import React, { useMemo, useState } from 'react';
import { INSTRUCTION_SPECS, InstructionSpec } from '../vm/isa';

const CATEGORIES: Array<'All' | InstructionSpec['category']> = [
  'All',
  'Data Movement',
  'Arithmetic & Logic',
  'Comparison & Branch',
  'Subroutines & I/O',
];

export const ISAReferenceView: React.FC = () => {
  const [category, setCategory] = useState<'All' | InstructionSpec['category']>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INSTRUCTION_SPECS.filter((spec) => {
      if (category !== 'All' && spec.category !== category) return false;
      if (!q) return true;
      return (
        spec.opcode.toLowerCase().includes(q) ||
        spec.syntax.toLowerCase().includes(q) ||
        spec.description.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <div className="space-y-4">
      {/* 32-bit Instruction Encoding Diagram */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="text-base font-semibold text-slate-900">32-Bit Bytecode Word Format</h2>
          <span className="text-xs text-slate-500">Fixed-width 4-byte instruction encoding</span>
        </div>

        <div className="grid grid-cols-4 border border-slate-200 rounded-lg overflow-hidden font-mono text-xs text-center">
          <div className="p-3 bg-sky-50 border-r border-slate-200">
            <div className="text-[11px] text-slate-500">Bits 31..24 (8b)</div>
            <div className="mt-1 font-semibold text-sky-900">Opcode</div>
          </div>
          <div className="p-3 bg-slate-50 border-r border-slate-200">
            <div className="text-[11px] text-slate-500">Bits 23..20 (4b)</div>
            <div className="mt-1 font-semibold text-slate-900">Rd / Mode</div>
          </div>
          <div className="p-3 bg-slate-50 border-r border-slate-200">
            <div className="text-[11px] text-slate-500">Bits 19..16 (4b)</div>
            <div className="mt-1 font-semibold text-slate-900">Ra / Base</div>
          </div>
          <div className="p-3 bg-slate-50">
            <div className="text-[11px] text-slate-500">Bits 15..0 (16b)</div>
            <div className="mt-1 font-semibold text-slate-900">Rb / Imm16 / Target</div>
          </div>
        </div>
      </section>

      {/* Instruction Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist" aria-label="ISA categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="isa-search" className="sr-only">
              Filter instructions
            </label>
            <input
              id="isa-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter opcodes..."
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2.5 px-4 font-medium w-24">Opcode</th>
                <th className="py-2.5 px-4 font-medium w-20">Hex</th>
                <th className="py-2.5 px-4 font-medium w-60">Syntax</th>
                <th className="py-2.5 px-4 font-medium w-24">Flags</th>
                <th className="py-2.5 px-4 font-medium">Semantics</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No instructions match &ldquo;{query}&rdquo;.
                  </td>
                </tr>
              ) : (
                filtered.map((spec) => (
                  <tr key={spec.opcode} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">{spec.opcode}</td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 tabular-nums">
                      0x{spec.codeByte.toString(16).toUpperCase().padStart(2, '0')}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-sky-800">{spec.syntax}</td>
                    <td className="py-2.5 px-4 text-slate-600">{spec.affectsFlags ? 'ZF, NF' : 'None'}</td>
                    <td className="py-2.5 px-4 text-slate-700">{spec.description}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
