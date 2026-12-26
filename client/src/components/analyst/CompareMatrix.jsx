import React from 'react';
import { Check } from 'lucide-react';
import { PrivacyBadge } from '../common/PrivacyBadge';
import { buildCompareMatrix, compareHighlights } from '../../utils/compareMatrix';

/** Metrics as rows, colleges as columns, best value highlighted. */
export default function CompareMatrix({ colleges }) {
  if (!colleges || colleges.length === 0) return null;
  const rows = buildCompareMatrix(colleges);
  const highlights = compareHighlights(colleges);

  return (
    <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden" data-testid="compare-matrix">
      <div className="p-4 sm:p-5 border-b border-slate-100">
        <h2 className="text-sm font-bold text-slate-900">Side-by-side comparison</h2>
        <p className="text-[11px] text-slate-500">The best value in each row is highlighted.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-slate-50/75 border-b border-slate-200/80">
              <th className="py-3 px-4 text-slate-500 uppercase tracking-wider font-semibold text-[11px]">Metric</th>
              {colleges.map((c) => (
                <th key={c._id} className="py-3 px-4">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-600 font-mono">{c.code}</span>
                  <span className="block text-xs font-bold text-slate-900">{c.name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row" className="py-3 px-4 font-semibold text-slate-600 whitespace-nowrap">{row.label}</th>
                {row.cells.map((cell, i) => (
                  <td key={colleges[i]._id} className={`py-3 px-4 ${cell.best ? 'bg-emerald-50/70' : ''}`}>
                    {cell.kind === 'suppressed' ? (
                      <PrivacyBadge />
                    ) : (
                      <span className={`inline-flex items-center gap-1 text-sm ${cell.best ? 'font-extrabold text-emerald-700' : 'font-bold text-slate-800'}`}>
                        {cell.text}
                        {cell.best && (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                            <span className="sr-only">highest in this row</span>
                          </>
                        )}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {highlights.length > 0 && (
        <ul className="px-5 py-3 border-t border-slate-100 space-y-1 text-xs text-slate-600">
          {highlights.map((h) => (
            <li key={h} className="flex items-start gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-px" />
              <span>{h}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
