import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Globe2, ShieldAlert, CheckCircle2, Clock } from 'lucide-react';
import api from '../../services/api';
import { formatISTDate } from '../../utils/dateTime';
import {
  BRANCH_OPTIONS, emptyOpenDriveForm, validateOpenDrive, toOpenDrivePayload, openDriveState,
} from '../../utils/openDriveForm';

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

  const submit = async (e) => {
    e.preventDefault();
    const errs = validateOpenDrive(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const res = await api.post('/drives/open', toOpenDrivePayload(form));
      setResult({ held: Boolean(res.data.held) });
      setForm(emptyOpenDriveForm());
      loadMine();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not post the drive');
    } finally {
      setSaving(false);
    }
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

      <form onSubmit={submit} noValidate className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-5 sm:p-6 space-y-5">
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
                <button
                  key={b}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleBranch(b)}
                  className={`px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer ${on ? 'bg-brand-600 border-brand-600 text-white' : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'}`}
                >
                  {b}
                </button>
              );
            })}
          </div>
          {errors.allowedBranches && <p className="text-[11px] text-red-600 mt-1">{errors.allowedBranches}</p>}
        </div>

        <Field label="Required skills (optional)" hint="Separate with commas. Used to show students how well they match.">
          <input className={inputCls} value={form.requiredSkills} onChange={set('requiredSkills')} placeholder="React, Node.js, MongoDB" />
        </Field>

        <p className="text-[11px] text-slate-500 bg-slate-50 rounded-lg p-3">
          Never ask students for money. Posts that mention a fee or deposit are held for review, and students can report any drive.
        </p>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold disabled:opacity-60 cursor-pointer">
            {saving ? 'Posting…' : 'Post open drive'}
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
