import { presetRounds, validateRoundPlan } from './roundPlan';

export const BRANCH_OPTIONS = ['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL', 'AI&DS'];

export const emptyOpenDriveForm = () => ({
  role: '',
  packageLpa: '',
  location: '',
  venueOrMeetingLink: '',
  minCgpa: '6',
  maxBacklogs: '0',
  allowedBranches: [],
  requiredSkills: '',
  lastDateToApply: '',
  driveDate: '',
  roundPlan: presetRounds('standard'),
});

const ymd = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** Returns { field: message } for anything wrong; empty object means the form is fine. */
export function validateOpenDrive(form, now = Date.now()) {
  const e = {};
  if (!form.role.trim()) e.role = 'Enter the job role';
  if (!form.location.trim()) e.location = 'Enter the work location, or "Remote"';

  const pkg = Number(form.packageLpa);
  if (form.packageLpa === '' || Number.isNaN(pkg) || pkg < 0) e.packageLpa = 'Enter the package in LPA';
  else if (pkg > 100) e.packageLpa = 'Packages above 100 LPA need admin review';

  const cgpa = Number(form.minCgpa);
  if (form.minCgpa === '' || Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) e.minCgpa = 'CGPA must be between 0 and 10';

  const back = Number(form.maxBacklogs);
  if (form.maxBacklogs === '' || Number.isNaN(back) || back < 0 || !Number.isInteger(back)) e.maxBacklogs = 'Enter 0 or a whole number';

  if (form.allowedBranches.length === 0) e.allowedBranches = 'Pick at least one branch';

  if (!form.lastDateToApply) e.lastDateToApply = 'Choose the last date to apply';
  else if (form.lastDateToApply < ymd(now)) e.lastDateToApply = 'This date has already passed';

  if (!form.driveDate) e.driveDate = 'Choose the drive date and time';
  else if (form.lastDateToApply && form.driveDate.slice(0, 10) < form.lastDateToApply) {
    e.driveDate = 'The drive should be on or after the last date to apply';
  }
  return e;
}

export function toOpenDrivePayload(form) {
  return {
    role: form.role.trim(),
    packageLpa: Number(form.packageLpa),
    location: form.location.trim(),
    venueOrMeetingLink: form.venueOrMeetingLink.trim(),
    minCgpa: Number(form.minCgpa),
    maxBacklogs: Number(form.maxBacklogs),
    allowedBranches: form.allowedBranches,
    requiredSkills: form.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean),
    lastDateToApply: form.lastDateToApply,
    driveDate: form.driveDate,
    roundPlan: form.roundPlan.map((r) => ({ name: r.name.trim(), type: r.type, deliveryMode: r.deliveryMode })),
  };
}

/** Plain status for a recruiter's own open drive. */
export function openDriveState(drive) {
  const m = drive.moderation?.status;
  if (m === 'rejected') return { key: 'rejected', label: 'Rejected', tone: 'bg-red-50 text-red-700 border-red-200' };
  if (m === 'held') return { key: 'review', label: 'In review', tone: 'bg-amber-50 text-amber-800 border-amber-300' };
  if (drive.status === 'closed' || drive.applicationsClosed) return { key: 'closed', label: 'Closed', tone: 'bg-slate-100 text-slate-600 border-slate-200' };
  return { key: 'live', label: 'Live', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
}

export const WIZARD_STEPS = [
  { key: 'job', label: 'The job', fields: ['role', 'packageLpa', 'location'] },
  { key: 'who', label: 'Who and when', fields: ['minCgpa', 'maxBacklogs', 'allowedBranches', 'lastDateToApply', 'driveDate'] },
  { key: 'rounds', label: 'Rounds', fields: ['roundPlan'] },
];

/** Errors for one wizard step only, so the recruiter is never shown problems from steps they have not reached. */
export function validateStep(stepIndex, form, now = Date.now()) {
  const step = WIZARD_STEPS[stepIndex];
  const all = validateOpenDrive(form, now);
  const errors = {};
  step.fields.forEach((f) => {
    if (all[f]) errors[f] = all[f];
  });
  if (step.key === 'rounds') {
    const msg = validateRoundPlan(form.roundPlan);
    if (msg) errors.roundPlan = msg;
  }
  return errors;
}
