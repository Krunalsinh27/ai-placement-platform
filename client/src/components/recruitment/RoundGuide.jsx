import React from 'react';
import { Check, ArrowRight } from 'lucide-react';

/** "Set up, Run, Publish" checklist shown at the top of every round. */
export default function RoundGuide({ guide, busy, onAction }) {
  if (!guide) return null;
  return (
    <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-4 sm:p-5" aria-label="Round checklist" data-testid="round-guide">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">Round checklist</p>
      <ol className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {guide.steps.map((s, i) => (
          <li
            key={s.key}
            aria-current={s.state === 'current' ? 'step' : undefined}
            className={`rounded-lg border p-3.5 flex flex-col justify-between gap-3 ${
              s.state === 'current' ? 'border-brand-300 bg-brand-50/60' : s.state === 'done' ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50/60'
            }`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                    s.state === 'done' ? 'bg-brand-600 text-white' : s.state === 'current' ? 'bg-white text-brand-700 ring-2 ring-brand-500' : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {s.state === 'done' ? <Check className="w-3.5 h-3.5" /> : i + 1}
                </span>
                <span className={`text-sm font-bold ${s.state === 'todo' ? 'text-slate-400' : 'text-slate-900'}`}>{s.label}</span>
              </div>
              <p className={`text-xs mt-2 ${s.state === 'todo' ? 'text-slate-400' : 'text-slate-600'}`}>{s.text}</p>
            </div>
            {s.action && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onAction(s.action, s)}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-60 ${
                  s.state === 'current' ? 'bg-brand-600 hover:bg-brand-700 text-white' : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {s.actionLabel} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
