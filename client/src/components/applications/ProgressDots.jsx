import React from 'react';
import { Check, X } from 'lucide-react';

/**
 * Row of round markers: green tick = cleared, orange = current,
 * red cross = eliminated, grey number = not reached yet.
 * Long pipelines (more than 8 rounds) collapse into a bar.
 */
export default function ProgressDots({ steps = [] }) {
  if (!steps.length) return null;
  const done = steps.filter((s) => s === 'done').length;
  const label = `${done} of ${steps.length} rounds cleared`;

  if (steps.length > 8) {
    const failed = steps.includes('fail');
    return (
      <div className="flex items-center gap-2" role="img" aria-label={label}>
        <div className="h-2 w-40 rounded-full bg-slate-200 overflow-hidden">
          <div
            className={`h-full rounded-full ${failed ? 'bg-rose-500' : 'bg-brand-600'}`}
            style={{ width: `${Math.round((done / steps.length) * 100)}%` }}
          />
        </div>
        <span className="text-[11px] font-semibold text-slate-600">{label}</span>
      </div>
    );
  }

  return (
    <div className="flex items-center" role="img" aria-label={label}>
      {steps.map((s, i) => (
        <React.Fragment key={i}>
          {s === 'done' && (
            <span className="w-5 h-5 rounded-full bg-brand-600 text-white flex items-center justify-center shrink-0">
              <Check className="w-3 h-3 stroke-[3]" />
            </span>
          )}
          {s === 'fail' && (
            <span className="w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0">
              <X className="w-3 h-3 stroke-[3]" />
            </span>
          )}
          {s === 'current' && (
            <span className="w-5 h-5 rounded-full bg-white border-2 border-amber-500 flex items-center justify-center shrink-0">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
            </span>
          )}
          {s === 'todo' && (
            <span className="w-5 h-5 rounded-full bg-white border-2 border-slate-300 text-[9px] font-bold text-slate-400 flex items-center justify-center shrink-0">
              {i + 1}
            </span>
          )}
          {i < steps.length - 1 && (
            <span className={`h-0.5 w-5 sm:w-7 ${s === 'done' ? 'bg-brand-600' : 'bg-slate-200'}`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
