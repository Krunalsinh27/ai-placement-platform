import React from 'react';
import { Check, ArrowRight, UserCheck } from 'lucide-react';

/** Three-step progress bar plus one "what to do now" card. */
export default function GuidedStepBar({ stage, busy, onAction }) {
  if (!stage) return null;
  const { steps, next } = stage;
  return (
    <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-5 space-y-4" data-testid="guided-step-bar">
      <ol className="flex items-center gap-2 sm:gap-3" aria-label="Drive progress">
        {steps.map((s, i) => (
          <React.Fragment key={s.key}>
            <li className="flex items-center gap-2 min-w-0" aria-current={s.state === 'current' ? 'step' : undefined}>
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                  s.state === 'done'
                    ? 'bg-brand-600 text-white'
                    : s.state === 'current'
                    ? 'bg-brand-50 text-brand-700 ring-2 ring-brand-500'
                    : 'bg-slate-100 text-slate-400'
                }`}
              >
                {s.state === 'done' ? <Check className="w-3.5 h-3.5" /> : i + 1}
              </span>
              <span className={`text-xs font-bold truncate ${s.state === 'todo' ? 'text-slate-400' : 'text-slate-800'}`}>{s.label}</span>
            </li>
            {i < steps.length - 1 && <span className={`flex-1 h-0.5 rounded ${s.state === 'done' ? 'bg-brand-500' : 'bg-slate-200'}`} aria-hidden="true" />}
          </React.Fragment>
        ))}
      </ol>

      <div className="rounded-lg bg-brand-50/60 border border-brand-100 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700 flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5" /> Next step · {next.actor}
          </p>
          <p className="text-sm font-bold text-slate-900 mt-0.5">{next.title}</p>
          <p className="text-xs text-slate-600 mt-0.5">{next.text}</p>
          {next.hint && <p className="text-[11px] text-slate-500 mt-1">{next.hint}</p>}
        </div>
        {next.action && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onAction(next.action, next)}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
          >
            {busy ? 'Please wait…' : next.actionLabel} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </section>
  );
}
