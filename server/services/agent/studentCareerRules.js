/**
 * Student Career Agent - rules engine.
 * Pure functions: a student's snapshot in, a ranked list of next steps out. No database, no AI.
 *
 * Snapshot:
 * {
 *   now: Date,
 *   hasResume: boolean,
 *   drives:     [{ id, label, lastDateToApply, applied, requiredSkills: [], missingSkills: [] }]  // open drives the student is eligible for
 *   tests:      [{ roundId, driveLabel, name, windowStart, windowEnd, attempted }]               // for drives the student applied to
 *   interviews: [{ slotId, driveLabel, startTime, meetingLink }]                                 // scheduled slots
 *   offers:     [{ id, label, expiryDate }]                                                      // status 'offered'
 * }
 */

const HOUR = 60 * 60 * 1000;
const RANK = { high: 0, medium: 1, low: 2 };
const MAX_SKILL_GAP_ITEMS = 2;

const toDate = (v) => (v ? new Date(v) : null);
const hoursBetween = (later, earlier) => (later.getTime() - earlier.getTime()) / HOUR;
const isoDay = (d) => d.toISOString().slice(0, 10);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const hoursText = (h) => (h < 1 ? 'less than an hour' : h < 48 ? `${Math.round(h)} hours` : `${Math.round(h / 24)} days`);

function detectOffersExpiring(s) {
  return (s.offers || []).flatMap((o) => {
    const exp = toDate(o.expiryDate);
    if (!exp) return [];
    const h = hoursBetween(exp, s.now);
    if (h <= 0 || h > 72) return [];
    return [{
      type: 'offer_expiring', severity: 'high', dedupeKey: `offer:${o.id}:${isoDay(exp)}`,
      title: `Respond to your offer from ${o.label}`,
      reason: `This offer expires in ${hoursText(h)}. Accept or decline before then.`,
      evidence: { hoursLeft: Math.round(h) }, link: '/student/applications',
    }];
  });
}

function detectInterviewsSoon(s) {
  return (s.interviews || []).flatMap((i) => {
    const start = toDate(i.startTime);
    if (!start) return [];
    const h = hoursBetween(start, s.now);
    if (h <= 0 || h > 48) return [];
    return [{
      type: 'interview_soon', severity: h <= 24 ? 'high' : 'medium', dedupeKey: `interview:${i.slotId}`,
      title: `Interview for ${i.driveLabel} in ${hoursText(h)}`,
      reason: i.meetingLink ? 'Your meeting link is ready. Test it before the interview.' : 'Check the venue and reporting time in your applications.',
      evidence: { hoursLeft: Math.round(h) }, link: '/student/applications',
    }];
  });
}

function detectTestsSoon(s) {
  return (s.tests || []).flatMap((t) => {
    if (t.attempted) return [];
    const start = toDate(t.windowStart);
    const end = toDate(t.windowEnd);
    if (!start) return [];
    const open = start <= s.now && (!end || end > s.now);
    const h = hoursBetween(start, s.now);
    if (!open && (h <= 0 || h > 24)) return [];
    const left = end ? hoursBetween(end, s.now) : null;
    return [{
      type: 'test_soon', severity: open ? 'high' : 'medium', dedupeKey: `test:${t.roundId}`,
      title: open ? `${t.name} for ${t.driveLabel} is open now` : `${t.name} for ${t.driveLabel} opens in ${hoursText(h)}`,
      reason: open && left !== null ? `You haven't taken it yet. The window closes in ${hoursText(left)}.` : 'Make sure you have a stable connection and a quiet place.',
      evidence: { open, hoursLeft: Math.round(open && left !== null ? left : h) }, link: '/student/tests',
    }];
  });
}

function detectDrivesClosing(s) {
  return (s.drives || []).flatMap((d) => {
    if (d.applied) return [];
    const dl = toDate(d.lastDateToApply);
    if (!dl) return [];
    const h = hoursBetween(dl, s.now);
    if (h <= 0 || h > 72) return [];
    return [{
      type: 'drive_closing', severity: h <= 24 ? 'high' : 'medium', dedupeKey: `apply:${d.id}`, driveId: d.id,
      title: `Apply to ${d.label} before it closes`,
      reason: `You are eligible and applications close in ${hoursText(h)}.`,
      evidence: { hoursLeft: Math.round(h) }, link: '/student/drives',
    }];
  });
}

function detectResumeMissing(s) {
  if (s.hasResume) return [];
  const open = (s.drives || []).filter((d) => !d.applied);
  if (open.length === 0) return [];
  return [{
    type: 'resume_missing', severity: 'medium', dedupeKey: 'resume-missing',
    title: 'Build your resume before applying',
    reason: `You are eligible for ${plural(open.length, 'open drive')} but have no resume yet. Recruiters review it when you apply.`,
    evidence: { openDrives: open.length }, link: '/student/resume-builder',
  }];
}

function detectSkillGaps(s) {
  const gaps = (s.drives || [])
    .filter((d) => !d.applied && (d.missingSkills || []).length > 0 && (d.requiredSkills || []).length > 0)
    .map((d) => ({ d, missing: d.missingSkills.length, total: d.requiredSkills.length }))
    .filter(({ missing, total }) => missing < total) // some overlap: close enough to be worth closing
    .sort((a, b) => a.missing / a.total - b.missing / b.total || a.missing - b.missing)
    .slice(0, MAX_SKILL_GAP_ITEMS);
  return gaps.map(({ d, missing, total }) => ({
    type: 'skill_gap', severity: 'low', dedupeKey: `skill-gap:${d.id}`, driveId: d.id,
    title: `Close ${plural(missing, 'skill gap')} for ${d.label}`,
    reason: `You match ${total - missing} of ${total} required skills. Missing: ${d.missingSkills.slice(0, 4).join(', ')}.`,
    evidence: { matched: total - missing, total, missingSkills: d.missingSkills.slice(0, 4) },
    link: '/student/mock-interview',
  }));
}

const DETECTORS = [detectOffersExpiring, detectInterviewsSoon, detectTestsSoon, detectDrivesClosing, detectResumeMissing, detectSkillGaps];

function runStudentRules(snapshot) {
  const snap = { ...snapshot, now: snapshot.now ? new Date(snapshot.now) : new Date() };
  return DETECTORS.flatMap((fn) => fn(snap)).sort(
    (a, b) => RANK[a.severity] - RANK[b.severity] || (a.evidence?.hoursLeft ?? Infinity) - (b.evidence?.hoursLeft ?? Infinity)
  );
}

module.exports = {
  runStudentRules, detectOffersExpiring, detectInterviewsSoon, detectTestsSoon,
  detectDrivesClosing, detectResumeMissing, detectSkillGaps, MAX_SKILL_GAP_ITEMS,
};
