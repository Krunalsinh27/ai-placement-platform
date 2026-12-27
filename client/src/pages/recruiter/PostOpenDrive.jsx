import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Globe2, ShieldAlert, CheckCircle2, Clock, Check, ArrowLeft, ArrowRight, ChevronUp, ChevronDown, X, Plus } from 'lucide-react';
import api from '../../services/api';
import { formatISTDate } from '../../utils/dateTime';
import {
  BRANCH_OPTIONS, emptyOpenDriveForm, validateOpenDrive, validateStep, toOpenDrivePayload, openDriveState, WIZARD_STEPS,
} from '../../utils/openDriveForm';
import {
  PRESETS, ROUND_KINDS, MAX_ROUNDS, DELIVERY_LABEL, presetRounds, matchingPreset, addRound, removeRound, moveRound, renameRound,
} from '../../utils/roundPlan';

const inputCls = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-500';

function Field({ label, error, hint, children }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-slate-700">{label}</span>
      <div className="mt-1">{children}</div>
      {error ? <p className="text-[11px] text-red-600 mt-1">{error}</p> : hint ? <p className="text-[11px] text-slate-400 mt-1">{hint}</p> : null}
    </label>
  );
}

export default function PostOpenDrive() {
  const [status, setStatus] = useState(null); // { enabled, companyVerified }
  const [mine, setMine] = useState([]);
  const [form, setForm] = useState(emptyOpenDriveForm());
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null); // { held }
  const [step, setStep] = useState(0);

  const loadMine = useCallback(async () => {
    try {
      const res = await api.get('/drives');
      setMine((res.data.drives || []).filter((d) => d.audience === 'all_students'));
    } catch (_) { /* list is a convenience */ }
  }, []);

  useEffect(() => {
    api.get('/drives/open/status')
      .then((r) => setStatus({ enabled: r.data.enabled, companyVerified: r.data.companyVerified }))
      .catch(() => setStatus({ enabled: false, companyVerified: false }));
    loadMine();
  }, [loadMine]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleBranch = (b) => setForm((f) => ({
    ...f,
    allowedBranches: f.allowedBranches.includes(b) ? f.allowedBranches.filter((x) => x !== b) : [...f.allowedBranches, b],
  }));

  const setPlan = (plan) => setForm((f) => ({ ...f, roundPlan: plan }));

  const goNext = () => {
    const errs = validateStep(step, form);
    setErrors(errs);
    if (Object.keys(errs).length === 0) setStep((n) => Math.min(n + 1, WIZARD_STEPS.length - 1));
  };
  const goBack = () => {
    setErrors({});
    setStep((n) => Math.max(n - 1, 0));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (step < WIZARD_STEPS.length - 1) return goNext();
    // check every step once more before sending
    const errs = { ...validateOpenDrive(form), ...validateStep(WIZARD_STEPS.length - 1, form) };
    const firstBad = WIZARD_STEPS.findIndex((st) => st.fields.some((f) => errs[f]));
    if (firstBad !== -1) {
      setErrors(errs);
      setStep(firstBad);
      return undefined;
    }
    setSaving(true);
    try {
      const res = await api.post('/drives/open', toOpenDrivePayload(form));
      setResult({ held: Boolean(res.data.held) });
      setForm(emptyOpenDriveForm());
      setStep(0);
      loadMine();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not post the drive');
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  if (!status) return <div className="h-40 rounded-xl bg-slate-100 animate-pulse" />;

  if (!status.enabled || !status.companyVerified) {
    return (
      <div className="max-w-xl bg-white rounded-xl border border-slate-200/80 p-8 text-center mx-auto mt-6">
        <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto mb-2" />
        <h1 className="text-lg font-bold text-slate-900">
          {status.enabled ? 'Your company is not verified yet' : 'Open hiring is not available yet'}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {status.enabled
            ? 'Open drives can be posted once the platform team verifies your company. Check your company profile for status.'
            : 'You will be able to post drives for students of every college here soon.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Globe2 className="w-6 h-6 text-brand-600" /> Open hiring
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Post a drive that students from every college can apply to. You run the rounds yourself from the Drive Pipeline.
        </p>
      </div>

      {result && (
        <div className={`rounded-xl border p-4 text-sm flex items-start gap-3 ${result.held ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`} role="status">
          {result.held ? <Clock className="w-5 h-5 shrink-0 mt-0.5" /> : <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />}
          <div>
            <p className="font-bold">{result.held ? 'Sent for a quick review' : 'Your drive is live'}</p>
            <p className="mt-0.5">
              {result.held
                ? 'New open drives from a company are checked once by the platform team. It will go live as soon as it is approved.'
                : 'Students from all colleges can see it and apply now.'}
            </p>
          </div>
        </div>
      )}

      <form onSubmit={submit} noValidate className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-6">
        <ol className="flex items-center gap-2 sm:gap-3" aria-label="Posting steps">
          {WIZARD_STEPS.map((st, i) => (
            <React.Fragment key={st.key}>
              <li className="flex items-center gap-2 min-w-0" aria-current={i === step ? 'step' : undefined}>
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${i < step ? 'bg-brand-600 text-white' : i === step ? 'bg-brand-50 text-brand-700 ring-2 ring-brand-500' : 'bg-slate-100 text-slate-400'}`}>
                  {i < step ? <Check className="w-3.5 h-3.5" /> : i + 1}
                </span>
                <span className={`text-xs font-bold truncate ${i > step ? 'text-slate-400' : 'text-slate-800'}`}>{st.label}</span>
              </li>
              {i < WIZARD_STEPS.length - 1 && <span className={`flex-1 h-0.5 rounded ${i < step ? 'bg-brand-500' : 'bg-slate-200'}`} aria-hidden="true" />}
            </React.Fragment>
          ))}
        </ol>

        {step === 0 && (
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Job role" error={errors.role}>
              <input className={inputCls} value={form.role} onChange={set('role')} placeholder="e.g. Backend Engineer" />
            </Field>
            <Field label="Package (LPA)" error={errors.packageLpa}>
              <input className={inputCls} type="number" step="0.1" min="0" value={form.packageLpa} onChange={set('packageLpa')} />
            </Field>
            <Field label="Location" error={errors.location}>
              <input className={inputCls} value={form.location} onChange={set('location')} placeholder="City, or Remote" />
            </Field>
            <Field label="Meeting link (optional)" hint="Shared with applicants later">
              <input className={inputCls} value={form.venueOrMeetingLink} onChange={set('venueOrMeetingLink')} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Required skills (optional)" hint="Separate with commas. Used to show students how well they match.">
                <input className={inputCls} value={form.requiredSkills} onChange={set('requiredSkills')} placeholder="React, Node.js, MongoDB" />
              </Field>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Minimum CGPA" error={errors.minCgpa}>
                <input className={inputCls} type="number" step="0.1" min="0" max="10" value={form.minCgpa} onChange={set('minCgpa')} />
              </Field>
              <Field label="Maximum backlogs" error={errors.maxBacklogs}>
                <input className={inputCls} type="number" min="0" value={form.maxBacklogs} onChange={set('maxBacklogs')} />
              </Field>
              <Field label="Last date to apply" error={errors.lastDateToApply}>
                <input className={inputCls} type="date" value={form.lastDateToApply} onChange={set('lastDateToApply')} />
              </Field>
              <Field label="Drive date and time (IST)" error={errors.driveDate}>
                <input className={inputCls} type="datetime-local" value={form.driveDate} onChange={set('driveDate')} />
              </Field>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-700">Eligible branches</p>
              <div className="flex flex-wrap gap-2 mt-2">
                {BRANCH_OPTIONS.map((b) => {
                  const on = form.allowedBranches.includes(b);
                  return (
                    <button key={b} type="button" aria-pressed={on} onClick={() => toggleBranch(b)}
                      className={`px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer ${on ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
                      {b}
                    </button>
                  );
                })}
              </div>
              {errors.allowedBranches && <p className="text-[11px] text-red-600 mt-1">{errors.allowedBranches}</p>}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <p className="text-sm font-bold text-slate-900">How will you select candidates?</p>
              <p className="text-xs text-slate-500 mt-0.5">Pick a ready-made plan. You can still change the rounds below, and set dates and details for each round later.</p>
              <div className="grid sm:grid-cols-2 gap-3 mt-3">
                {PRESETS.map((p) => {
                  const on = matchingPreset(form.roundPlan) === p.key;
                  return (
                    <button key={p.key} type="button" aria-pressed={on} onClick={() => setPlan(presetRounds(p.key))}
                      className={`text-left rounded-lg border p-3 cursor-pointer ${on ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500' : 'border-slate-200 hover:bg-slate-50'}`}>
                      <span className="text-sm font-bold text-slate-900">{p.label}</span>
                      <span className="block text-xs text-slate-500 mt-0.5">{p.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-700">Your rounds</p>
              <ol className="mt-2 space-y-2" data-testid="round-plan">
                {form.roundPlan.map((r, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5">
                    <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold flex items-center justify-center shrink-0">{i + 1}</span>
                    <input aria-label={`Round ${i + 1} name`} className="flex-1 min-w-0 rounded border border-slate-200 px-2 py-1 text-sm" value={r.name} onChange={(e) => setPlan(renameRound(form.roundPlan, i, e.target.value))} />
                    <span className="hidden sm:inline text-[11px] text-slate-500 shrink-0">{DELIVERY_LABEL[r.deliveryMode]}</span>
                    <button type="button" aria-label={`Move round ${i + 1} up`} disabled={i === 0} onClick={() => setPlan(moveRound(form.roundPlan, i, -1))} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"><ChevronUp className="w-4 h-4" /></button>
                    <button type="button" aria-label={`Move round ${i + 1} down`} disabled={i === form.roundPlan.length - 1} onClick={() => setPlan(moveRound(form.roundPlan, i, 1))} className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"><ChevronDown className="w-4 h-4" /></button>
                    <button type="button" aria-label={`Remove round ${i + 1}`} onClick={() => setPlan(removeRound(form.roundPlan, i))} className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"><X className="w-4 h-4" /></button>
                  </li>
                ))}
              </ol>
              {errors.roundPlan && <p className="text-[11px] text-red-600 mt-1">{errors.roundPlan}</p>}
              {form.roundPlan.length < MAX_ROUNDS && (
                <label className="inline-flex items-center gap-2 mt-3 text-xs font-semibold text-brand-700">
                  <Plus className="w-3.5 h-3.5" />
                  <select aria-label="Add a round" className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700" value="" onChange={(e) => e.target.value && setPlan(addRound(form.roundPlan, e.target.value))}>
                    <option value="">Add a round…</option>
                    {ROUND_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
                  </select>
                </label>
              )}
            </div>

            <p className="text-[11px] text-slate-500 bg-slate-50 rounded-lg p-3">
              Never ask students for money. Posts that mention a fee or deposit are held for review, and students can report any drive.
            </p>
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <button type="button" onClick={goBack} disabled={step === 0} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40 cursor-pointer">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold disabled:opacity-60 cursor-pointer">
            {step < WIZARD_STEPS.length - 1 ? (<>Next <ArrowRight className="w-4 h-4" /></>) : saving ? 'Posting…' : 'Post open drive'}
          </button>
        </div>
      </form>

      {mine.length > 0 && (
        <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs">
          <h2 className="px-5 py-3 border-b border-slate-100 text-sm font-bold text-slate-800">Your open drives</h2>
          <ul className="divide-y divide-slate-100">
            {mine.map((d) => {
              const st = openDriveState(d);
              return (
                <li key={d._id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{d.role}</p>
                    <p className="text-xs text-slate-500">{`${d.packageLpa} LPA`} · Apply by {formatISTDate(d.lastDateToApply, { year: undefined })}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${st.tone}`}>{st.label}</span>
                    {st.key !== 'review' && st.key !== 'rejected' && (
                      <Link to={`/recruiter/drives/${d._id}/pipeline`} className="text-xs font-semibold text-brand-700 hover:underline">Pipeline</Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
