import { useState } from 'react';
import { Plus, X, Users, Clock, Link2 } from 'lucide-react';
import {
  DURATIONS,
  emptyInterviewerRows,
  estimateSchedule,
  describeDuration,
  validateInterviewSetup,
} from '../../utils/interviewSetup';

/**
 * One form instead of three: who interviews, where, and when.
 * The parent creates the panels and the schedule when `onSubmit` is called.
 */
export default function InterviewSetup({ existingPanels = [], candidateCount = 0, defaultStart = '', saving = false, onClose, onSubmit }) {
  const [form, setForm] = useState({
    interviewers: emptyInterviewerRows(),
    venueOrLink: '',
    startTime: defaultStart,
    minutes: 30,
    breakMinutes: 0,
  });
  const [showMore, setShowMore] = useState(false);
  const [errors, setErrors] = useState({});

  const namedNew = form.interviewers.filter((r) => r.name.trim()).length;
  const panelCount = existingPanels.length + namedNew;
  const estimate = estimateSchedule({
    candidates: candidateCount,
    panelCount,
    minutes: form.minutes,
    breakMinutes: form.breakMinutes,
    startTime: form.startTime,
  });

  const setRow = (i, key, value) =>
    setForm((f) => ({ ...f, interviewers: f.interviewers.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)) }));

  const submit = (e) => {
    e.preventDefault();
    const found = validateInterviewSetup(form, existingPanels.length, candidateCount);
    setErrors(found);
    if (Object.keys(found).length === 0) onSubmit(form);
  };

  const field = 'w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/30';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl border border-slate-100 space-y-5 text-xs">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-base font-black text-slate-900">Set up interviews</h3>
            <p className="text-slate-500 mt-0.5">
              {candidateCount} candidate{candidateCount === 1 ? '' : 's'} will be given a time slot, one after another.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <section className="space-y-2">
          <h4 className="flex items-center gap-1.5 font-bold text-slate-800 text-xs">
            <Users className="w-3.5 h-3.5 text-brand-600" /> 1. Who will interview?
          </h4>
          {existingPanels.length > 0 && (
            <p className="text-slate-500">
              Already added:{' '}
              {existingPanels.map((p) => `${p.name} (${(p.interviewers || []).map((i) => i.name).join(', ') || 'no name'})`).join('; ')}.
              Add more below to interview in parallel.
            </p>
          )}
          {form.interviewers.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="text"
                value={r.name}
                onChange={(e) => setRow(i, 'name', e.target.value)}
                placeholder="Interviewer name"
                aria-label={`Interviewer ${i + 1} name`}
                className={field}
              />
              <input
                type="email"
                value={r.email}
                onChange={(e) => setRow(i, 'email', e.target.value)}
                placeholder="Email (optional)"
                aria-label={`Interviewer ${i + 1} email`}
                className={field}
              />
              {form.interviewers.length > 1 && (
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, interviewers: f.interviewers.filter((_, idx) => idx !== i) }))}
                  aria-label="Remove interviewer"
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => setForm((f) => ({ ...f, interviewers: [...f.interviewers, { name: '', email: '' }] }))}
            className="inline-flex items-center gap-1 text-brand-700 font-bold hover:underline cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add another interviewer
          </button>
          {errors.interviewers && <p className="text-rose-600 font-medium">{errors.interviewers}</p>}
        </section>

        <section className="space-y-2">
          <h4 className="flex items-center gap-1.5 font-bold text-slate-800 text-xs">
            <Link2 className="w-3.5 h-3.5 text-brand-600" /> 2. Where?
          </h4>
          <input
            type="text"
            value={form.venueOrLink}
            onChange={(e) => setForm((f) => ({ ...f, venueOrLink: e.target.value }))}
            placeholder="Meeting link or room (optional)"
            aria-label="Meeting link or room"
            className={field}
          />
          <p className="text-slate-500">Leave it empty and every interview gets its own video link.</p>
        </section>

        <section className="space-y-2">
          <h4 className="flex items-center gap-1.5 font-bold text-slate-800 text-xs">
            <Clock className="w-3.5 h-3.5 text-brand-600" /> 3. When?
          </h4>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">First interview starts</label>
              <input
                type="datetime-local"
                value={form.startTime}
                onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
                className={field}
              />
              {errors.startTime && <p className="text-rose-600 font-medium mt-1">{errors.startTime}</p>}
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Minutes for each interview</label>
              <select
                value={form.minutes}
                onChange={(e) => setForm((f) => ({ ...f, minutes: Number(e.target.value) }))}
                className={field}
              >
                {DURATIONS.map((d) => (
                  <option key={d} value={d}>{d} minutes</option>
                ))}
              </select>
              {errors.minutes && <p className="text-rose-600 font-medium mt-1">{errors.minutes}</p>}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
          >
            {showMore ? 'Hide extra options' : 'Need a break between interviews?'}
          </button>
          {showMore && (
            <div className="w-40">
              <label className="font-semibold text-slate-700 block mb-1">Break (minutes)</label>
              <input
                type="number"
                min="0"
                max="60"
                value={form.breakMinutes}
                onChange={(e) => setForm((f) => ({ ...f, breakMinutes: e.target.value }))}
                className={field}
              />
            </div>
          )}
        </section>

        {errors.candidates && <p className="text-rose-600 font-medium">{errors.candidates}</p>}
        {estimate && (
          <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-900">
            With {panelCount} interviewer{panelCount === 1 ? '' : 's'}, each sees about {estimate.perPanel} candidate
            {estimate.perPanel === 1 ? '' : 's'}. All interviews take about {describeDuration(estimate.totalMinutes)}
            {estimate.endLabel ? `, ending around ${estimate.endLabel}${estimate.nextDay ? ' the next day' : ''}` : ''}.
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Creating schedule...' : 'Create interview schedule'}
          </button>
        </div>
      </form>
    </div>
  );
}
