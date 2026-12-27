// Pure helpers for the student "Find Drives" list.

export const DRIVE_FILTERS = [
  { key: 'all', label: 'All eligible' },
  { key: 'top', label: 'Top match (80%+)' },
  { key: 'closing', label: 'Closing soon' },
  { key: 'open', label: 'Not applied yet' },
  { key: 'mycollege', label: 'From my college' },
  { key: 'alldrives', label: 'Open to all colleges' },
];

// The two source filters only make sense when the list has at least one open drive.
export function visibleDriveFilters(drives = []) {
  const hasOpen = drives.some((d) => d.audience === 'all_students');
  return DRIVE_FILTERS.filter((f) => hasOpen || !['mycollege', 'alldrives'].includes(f.key));
}

const DAY = 24 * 60 * 60 * 1000;

/** Whole days left until the apply deadline (0 = last day). Null when unknown. */
export function daysLeft(lastDate, now = Date.now()) {
  if (!lastDate) return null;
  const end = new Date(lastDate).getTime();
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.ceil((end - now) / DAY));
}

/** Short tag shown next to the deadline. */
export function deadlineTag(days) {
  if (days === null) return null;
  if (days === 0) return { label: 'Last day', tone: 'bg-rose-50 text-rose-700 border-rose-200' };
  if (days <= 2) return { label: `${days}d left`, tone: 'bg-rose-50 text-rose-700 border-rose-200' };
  if (days <= 5) return { label: `${days}d left`, tone: 'bg-amber-50 text-amber-700 border-amber-200' };
  return { label: `${days}d left`, tone: 'bg-slate-50 text-slate-600 border-slate-200' };
}

export function matchTone(score) {
  if (score >= 80) return 'bg-emerald-100 text-emerald-800';
  if (score >= 60) return 'bg-brand-100 text-brand-800';
  if (score >= 40) return 'bg-amber-100 text-amber-800';
  return 'bg-slate-100 text-slate-600';
}

const hasScore = (d) => d.match?.score !== null && d.match?.score !== undefined;

export function matchesDriveFilter(drive, key, { appliedIds = new Set(), now = Date.now() } = {}) {
  switch (key) {
    case 'top':
      return hasScore(drive) && drive.match.score >= 80;
    case 'closing': {
      if (drive.applicationsClosed) return false;
      const d = daysLeft(drive.lastDateToApply, now);
      return d !== null && d <= 3;
    }
    case 'open':
      return !appliedIds.has(drive._id) && !drive.applicationsClosed;
    case 'mycollege':
      return drive.audience !== 'all_students';
    case 'alldrives':
      return drive.audience === 'all_students';
    default:
      return true;
  }
}

export function driveFilterCounts(drives = [], opts = {}) {
  const counts = {};
  DRIVE_FILTERS.forEach((f) => {
    counts[f.key] = drives.filter((d) => matchesDriveFilter(d, f.key, opts)).length;
  });
  return counts;
}

export function matchesDriveSearch(drive, query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return true;
  return [drive.company?.name, drive.role, drive.location].some((v) => (v || '').toLowerCase().includes(q));
}

/** One line of requirements, e.g. "CGPA 7.5+ · max 0 backlogs · CSE, IT". */
export function requirementsLine(drive) {
  const parts = [];
  if (drive.minCgpa !== undefined && drive.minCgpa !== null) parts.push(`CGPA ${drive.minCgpa}+`);
  if (drive.maxBacklogs !== undefined && drive.maxBacklogs !== null) {
    parts.push(drive.maxBacklogs === 0 ? 'no backlogs' : `max ${drive.maxBacklogs} backlogs`);
  }
  if (drive.allowedBranches?.length) parts.push(drive.allowedBranches.join(', '));
  return parts.join(' · ');
}
