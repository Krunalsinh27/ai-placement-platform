import React from 'react';
import { ArrowRight } from 'lucide-react';
import { buildBoardColumns } from '../../utils/pipelineBoard';

const RESULT_STYLE = {
  pending: { label: 'Pending', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  cleared: { label: 'Cleared', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  rejected: { label: 'Rejected', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

function Card({ card }) {
  const result = card.result ? RESULT_STYLE[card.result] || RESULT_STYLE.pending : null;
  const meta = [card.branch, card.cgpa !== null && card.cgpa !== undefined ? `CGPA ${card.cgpa}` : '']
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="p-3 rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-full bg-brand-50 text-brand-700 text-[11px] font-bold flex items-center justify-center shrink-0">
            {card.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">{card.name}</p>
            {meta && <p className="text-[11px] text-slate-500 truncate">{meta}</p>}
          </div>
        </div>
        {card.score !== null && card.score !== undefined && (
          <span className="text-[11px] font-bold text-slate-700 shrink-0">{card.score}</span>
        )}
      </div>
      {result && (
        <span className={`inline-flex mt-2 px-2 py-0.5 rounded-full border text-[10px] font-bold ${result.cls}`}>
          {result.label}
        </span>
      )}
    </div>
  );
}

/**
 * Read-only overview of the whole drive: one column per stage.
 * All actions stay in the round tabs; the buttons here just jump there.
 */
export default function PipelineBoard({ driveData, onOpenRound, onOpenOffers }) {
  const columns = buildBoardColumns(driveData);

  return (
    <div className="flex gap-4 overflow-x-auto pb-3 items-start" data-testid="pipeline-board">
      {columns.map((col) => (
        <section key={col.key} className="w-72 shrink-0 rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-3">
          <header>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 truncate">{col.title}</h3>
              <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-slate-700">
                {col.count}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">{col.subtitle}</p>
            {col.stats && (
              <div className="flex flex-wrap gap-1.5 mt-2 text-[10px] font-bold">
                <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700">{`${col.stats.pending} pending`}</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700">{`${col.stats.cleared} cleared`}</span>
                <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700">{`${col.stats.rejected} rejected`}</span>
              </div>
            )}
          </header>

          {col.kind !== 'offers' &&
            (col.cards.length === 0 ? (
              <p className="text-[11px] text-slate-400 italic py-3 text-center">No candidates here yet.</p>
            ) : (
              <div className="space-y-2">
                {col.cards.map((c) => (
                  <Card key={c.id} card={c} />
                ))}
              </div>
            ))}

          {col.kind === 'round' && (
            <button
              type="button"
              onClick={() => onOpenRound(col.roundIndex)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              {col.more > 0 ? `Open round (${col.more} more)` : 'Open round'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {col.kind === 'offers' && (
            <button
              type="button"
              onClick={onOpenOffers}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Open offers
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {col.kind === 'applied' && col.more > 0 && (
            <p className="text-[11px] text-slate-500 text-center">{`+ ${col.more} more applicants`}</p>
          )}
        </section>
      ))}
    </div>
  );
}
