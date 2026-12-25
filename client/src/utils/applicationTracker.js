// Pure helpers for the student "My Applications" tracker (no React, easy to test).

export const STATUS_BADGES = {
  applied: { bg: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Applied' },
  shortlisted: { bg: 'bg-amber-50 text-amber-700 border-amber-200', label: 'Shortlisted' },
  interview: { bg: 'bg-purple-50 text-purple-700 border-purple-200', label: 'Interview round' },
  selected: { bg: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: 'Selected' },
  rejected: { bg: 'bg-rose-50 text-rose-700 border-rose-200', label: 'Not selected' },
};

export const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'progress', label: 'In progress' },
  { key: 'interview', label: 'Interview' },
  { key: 'offer', label: 'Offer' },
  { key: 'closed', label: 'Closed' },
];

const IN_PROGRESS = ['applied', 'shortlisted', 'interview'];

/** Does an application belong to a filter chip? */
export function matchesFilter(app, key) {
  switch (key) {
    case 'all':
      return true;
    case 'progress':
      return IN_PROGRESS.includes(app.status);
    case 'interview':
      return app.status === 'interview';
    case 'offer':
      return app.status === 'selected';
    case 'closed':
      return app.status === 'rejected';
    default:
      return true;
  }
}

export function filterCounts(apps = []) {
  const counts = {};
  FILTERS.forEach((f) => {
    counts[f.key] = apps.filter((a) => matchesFilter(a, f.key)).length;
  });
  return counts;
}

export function matchesSearch(app, query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return true;
  const company = app.drive?.company?.name?.toLowerCase() || '';
  const role = app.drive?.role?.toLowerCase() || '';
  return company.includes(q) || role.includes(q);
}

/** One short line under the progress dots. */
export function progressNote(app) {
  const s = app?.roundSummary;
  if (!s) return '';
  switch (s.state) {
    case 'in_progress':
      return `Round ${s.current.order} of ${s.total} · ${s.current.name}`;
    case 'completed':
      return app.status === 'selected' ? 'All rounds cleared · Selected' : 'All rounds cleared';
    case 'eliminated':
      return `Stopped at Round ${s.failedAt.order} · ${s.failedAt.name}`;
    case 'waiting':
      return `Cleared ${s.cleared} of ${s.total} · waiting for the next round`;
    default:
      if (s.total === 0) return app.status === 'rejected' ? 'Not selected' : 'Rounds not announced yet';
      if (app.status === 'rejected') return 'Not shortlisted';
      return app.status === 'applied' ? 'Waiting for shortlist' : 'Waiting for the first round';
  }
}

const OPEN_SLOT_STATUSES = ['scheduled', 'checked_in', 'in_progress'];

/** Earliest interview slot that has not finished yet. */
export function pickNextSlot(slots = [], now = Date.now()) {
  return (
    slots
      .filter((s) => OPEN_SLOT_STATUSES.includes(s.status || 'scheduled'))
      .filter((s) => s.endTime && new Date(s.endTime).getTime() >= now)
      .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))[0] || null
  );
}

const IST = 'Asia/Kolkata';
const istDay = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: IST }); // YYYY-MM-DD

/** "Today", "Tomorrow" or "Sat 26 Dec", in IST. */
export function dayLabel(date, now = Date.now()) {
  const [y1, m1, d1] = istDay(date).split('-').map(Number);
  const [y2, m2, d2] = istDay(now).split('-').map(Number);
  const diff = Math.round((Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return new Date(date).toLocaleDateString('en-IN', {
    timeZone: IST,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function timeLabel(date) {
  return new Date(date)
    .toLocaleTimeString('en-IN', { timeZone: IST, hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(/\s/g, ' ')
    .toLowerCase();
}

/** Can the student open the meeting link yet? (10 minutes before start) */
export function canJoinSlot(slot, now = Date.now()) {
  if (!slot?.meetingLink) return false;
  if (slot.status === 'in_progress') return true;
  if (!slot.startTime) return false;
  return now >= new Date(slot.startTime).getTime() - 10 * 60 * 1000;
}

/** Visual state of one round step, from the timeline API row. */
export function roundStepState(r, firstCurrentId) {
  if (r.result === 'cleared') return 'done';
  if (r.result === 'rejected') return 'fail';
  if (r.isEnrolled && r.roundId === firstCurrentId) return 'current';
  return 'todo';
}

export function firstCurrentRoundId(rounds = []) {
  const hit = rounds.find((r) => r.isEnrolled && r.result !== 'cleared' && r.result !== 'rejected');
  return hit ? hit.roundId : null;
}

/** Label + colour for the small status tag next to a round. */
export function roundBadge(r, now = new Date()) {
  if (r.result === 'cleared') return { label: 'Cleared', color: 'bg-emerald-100 text-emerald-800' };
  if (r.result === 'rejected') return { label: 'Eliminated', color: 'bg-rose-100 text-rose-800' };
  if (!r.isEnrolled) return { label: 'Not enrolled', color: 'bg-slate-100 text-slate-600' };

  if (r.deliveryMode === 'platform_test') {
    const attempt = r.attemptStatus || 'not_started';
    if (attempt === 'submitted' || attempt === 'auto_submitted') {
      return { label: 'Evaluation pending', color: 'bg-amber-100 text-amber-800' };
    }
    if (attempt === 'in_progress') return { label: 'In progress', color: 'bg-sky-100 text-sky-800' };
    const start = r.testWindowStart ? new Date(r.testWindowStart) : null;
    const end = r.testWindowEnd ? new Date(r.testWindowEnd) : null;
    if (start && end) {
      if (now > end) return { label: 'Window closed', color: 'bg-rose-100 text-rose-800' };
      if (now >= start) return { label: 'Assessment open', color: 'bg-emerald-100 text-emerald-800' };
      return { label: 'Assessment upcoming', color: 'bg-brand-100 text-brand-800' };
    }
    return { label: 'Scheduling pending', color: 'bg-slate-100 text-slate-600' };
  }

  if (r.attendance === 'absent') return { label: 'Absent', color: 'bg-rose-100 text-rose-800' };
  if (r.attendance === 'present') return { label: 'Evaluation pending', color: 'bg-amber-100 text-amber-800' };
  return { label: 'Scheduled', color: 'bg-sky-100 text-sky-800' };
}

/** Which application should be open when the page first loads. */
export function pickDefaultApplication(apps = [], slots = []) {
  if (!apps.length) return null;
  const next = pickNextSlot(slots);
  if (next?.round?._id) {
    // Prefer the application whose drive this slot belongs to, when we can tell.
    const company = next.round?.drive?.company?.name;
    const role = next.round?.drive?.role;
    const hit = apps.find((a) => a.drive?.company?.name === company && a.drive?.role === role);
    if (hit) return hit._id;
  }
  const active = apps.find((a) => a.status === 'interview') || apps.find((a) => IN_PROGRESS.includes(a.status));
  return (active || apps[0])._id;
}
