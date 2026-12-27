const DAY = 24 * 60 * 60 * 1000;
const RECENT_DAYS = 5; // same window the platform uses before auto-closing old drives

/**
 * Sorts a company's drives into what the recruiter should look at now.
 *  review     open drive waiting for platform admin approval
 *  collecting applications still open
 *  running    applications closed, drive date recent or upcoming (rounds / offers)
 *  past       everything else (finished, rejected, old)
 */
export function classifyDrive(drive, now = Date.now()) {
  const open = drive.audience === 'all_students';
  const mod = drive.moderation?.status;
  if (open && mod === 'held') return 'review';
  if (open && mod === 'rejected') return 'past';

  const deadline = drive.lastDateToApply ? new Date(drive.lastDateToApply).getTime() : null;
  if (drive.status === 'open' && !drive.applicationsClosed && (deadline === null || deadline >= now)) return 'collecting';

  const date = drive.driveDate ? new Date(drive.driveDate).getTime() : null;
  if (drive.applicationsClosed && (date === null || date >= now - RECENT_DAYS * DAY)) return 'running';
  return 'past';
}

export function groupDrives(drives = [], now = Date.now()) {
  const groups = { review: [], collecting: [], running: [], past: [] };
  drives.forEach((d) => groups[classifyDrive(d, now)].push(d));
  const time = (v) => (v ? new Date(v).getTime() : Infinity);
  groups.collecting.sort((a, b) => time(a.lastDateToApply) - time(b.lastDateToApply)); // closing soonest first
  groups.running.sort((a, b) => time(a.driveDate) - time(b.driveDate));
  groups.review.sort((a, b) => time(a.createdAt) - time(b.createdAt));
  groups.past.sort((a, b) => time(b.driveDate) - time(a.driveDate)); // newest first
  return groups;
}

const istDay = (ms) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** "closes today", "closes tomorrow", "closes in 3 days" (by calendar day in IST) */
export function closesIn(deadline, now = Date.now()) {
  if (!deadline) return '';
  const days = Math.round((Date.parse(istDay(new Date(deadline).getTime())) - Date.parse(istDay(now))) / DAY);
  if (days <= 0) return 'closes today';
  if (days === 1) return 'closes tomorrow';
  return `closes in ${days} days`;
}

export function driveCounts(drives = [], now = Date.now()) {
  const g = groupDrives(drives, now);
  return {
    total: drives.length,
    open: drives.filter((d) => d.audience === 'all_students').length,
    campus: drives.filter((d) => d.audience !== 'all_students').length,
    active: g.collecting.length + g.running.length,
    review: g.review.length,
  };
}
