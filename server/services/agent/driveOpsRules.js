/**
 * Drive Operations Agent - rules engine.
 *
 * Pure functions: they take a plain snapshot of a college's current state and return a list
 * of suggestions. No database, no network, no AI, so the same input always gives the same
 * output and every suggestion can be explained from its `evidence`.
 *
 * Snapshot shape:
 * {
 *   now: Date,
 *   drives:  [{ id, label, lastDateToApply, status, applicationsClosed, listFrozenAt,
 *               eligibleCount, appliedCount, notAppliedUserIds: [] }],
 *   rounds:  [{ id, driveId, driveLabel, name, deliveryMode, status, testWindowStart,
 *               questionCount, isAssessmentPublished }],
 *   pendingStudents: { count, oldestCreatedAt }
 * }
 */

const HOUR = 60 * 60 * 1000;
const MAX_NOTIFY_RECIPIENTS = 500;

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 };

const toDate = (v) => (v ? new Date(v) : null);
const hoursBetween = (later, earlier) => (later.getTime() - earlier.getTime()) / HOUR;
const isoDay = (d) => d.toISOString().slice(0, 10);

/** ISO-like week bucket (YYYY-Www) so a recurring condition is suggested at most once a week. */
const weekBucket = (d) => {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t - yearStart) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
};

/** 1. Application deadline close and eligible students have not applied. Actionable. */
function detectDeadlineApproaching(snapshot) {
  const out = [];
  const now = snapshot.now;
  for (const drive of snapshot.drives || []) {
    const deadline = toDate(drive.lastDateToApply);
    if (!deadline || drive.status !== 'open' || drive.applicationsClosed) continue;
    const hoursLeft = hoursBetween(deadline, now);
    if (hoursLeft <= 0 || hoursLeft > 48) continue;

    const notApplied = drive.notAppliedUserIds || [];
    if (notApplied.length === 0) continue;

    const eligible = drive.eligibleCount || 0;
    const applied = drive.appliedCount || 0;
    const pct = eligible > 0 ? Math.round((applied / eligible) * 100) : 0;

    out.push({
      type: 'deadline_approaching',
      severity: hoursLeft <= 24 ? 'high' : 'medium',
      dedupeKey: `deadline:${drive.id}:${isoDay(deadline)}`,
      driveId: drive.id,
      title: `Remind ${notApplied.length} eligible student${notApplied.length === 1 ? '' : 's'} to apply to ${drive.label}`,
      reason: `Applications close in ${Math.max(1, Math.round(hoursLeft))} hours and only ${applied} of ${eligible} eligible students (${pct}%) have applied.`,
      evidence: {
        hoursLeft: Math.round(hoursLeft),
        eligibleCount: eligible,
        appliedCount: applied,
        notAppliedCount: notApplied.length,
        deadline: deadline.toISOString(),
      },
      action: {
        kind: 'notify_students',
        payload: { driveId: drive.id, userIds: notApplied.slice(0, MAX_NOTIFY_RECIPIENTS) },
      },
      link: `/admin/drives/${drive.id}/progress`,
    });
  }
  return out;
}

/** 2. A platform test starts soon but has no questions or is not published. Alert only. */
function detectTestRoundNotReady(snapshot) {
  const out = [];
  const now = snapshot.now;
  for (const round of snapshot.rounds || []) {
    if (round.deliveryMode !== 'platform_test' || round.status !== 'scheduled') continue;
    const start = toDate(round.testWindowStart);
    if (!start) continue;
    const hoursLeft = hoursBetween(start, now);
    if (hoursLeft <= 0 || hoursLeft > 48) continue;

    const problems = [];
    if (!round.questionCount) problems.push('has no questions');
    if (!round.isAssessmentPublished) problems.push('is not published to students');
    if (problems.length === 0) continue;

    out.push({
      type: 'test_round_not_ready',
      severity: hoursLeft <= 24 ? 'high' : 'medium',
      dedupeKey: `test-not-ready:${round.id}:${isoDay(start)}`,
      driveId: round.driveId,
      roundId: round.id,
      title: `${round.name} for ${round.driveLabel} may not be ready`,
      reason: `The test window opens in ${Math.max(1, Math.round(hoursLeft))} hours but the test ${problems.join(' and ')}.`,
      evidence: {
        hoursLeft: Math.round(hoursLeft),
        questionCount: round.questionCount || 0,
        isAssessmentPublished: Boolean(round.isAssessmentPublished),
        testWindowStart: start.toISOString(),
      },
      action: { kind: 'acknowledge', payload: {} },
      link: `/admin/drives/${round.driveId}/progress`,
    });
  }
  return out;
}

/** 3. Applications closed days ago but the candidate list is still not frozen. Alert only. */
function detectListNotFrozen(snapshot) {
  const out = [];
  const now = snapshot.now;
  for (const drive of snapshot.drives || []) {
    const deadline = toDate(drive.lastDateToApply);
    if (!deadline || drive.status !== 'open' || drive.listFrozenAt) continue;
    const hoursSince = hoursBetween(now, deadline);
    if (hoursSince < 72 || !drive.appliedCount) continue;

    const daysSince = Math.floor(hoursSince / 24);
    out.push({
      type: 'list_not_frozen',
      severity: 'medium',
      dedupeKey: `unfrozen:${drive.id}`,
      driveId: drive.id,
      title: `Freeze the candidate list for ${drive.label}`,
      reason: `The application deadline passed ${daysSince} days ago and ${drive.appliedCount} application${drive.appliedCount === 1 ? '' : 's'} are waiting, but the candidate list has not been frozen.`,
      evidence: { daysSinceDeadline: daysSince, appliedCount: drive.appliedCount },
      action: { kind: 'acknowledge', payload: {} },
      link: `/admin/drives/${drive.id}/progress`,
    });
  }
  return out;
}

/** 4. Student accounts have been waiting for approval for days. Alert only. */
function detectPendingApprovalsAging(snapshot) {
  const pending = snapshot.pendingStudents;
  if (!pending || !pending.count) return [];
  const oldest = toDate(pending.oldestCreatedAt);
  if (!oldest) return [];
  const daysWaiting = Math.floor(hoursBetween(snapshot.now, oldest) / 24);
  if (daysWaiting < 3) return [];

  return [
    {
      type: 'pending_approvals_aging',
      severity: daysWaiting >= 7 ? 'high' : 'medium',
      dedupeKey: `pending-students:${weekBucket(snapshot.now)}`,
      title: `${pending.count} student account${pending.count === 1 ? ' is' : 's are'} waiting for approval`,
      reason: `The oldest request has been waiting ${daysWaiting} days. Students cannot apply to drives until they are approved.`,
      evidence: { pendingCount: pending.count, oldestDaysWaiting: daysWaiting },
      action: { kind: 'acknowledge', payload: {} },
      link: '/admin/students',
    },
  ];
}

/** 5. A published drive's date has passed but it is still open. TPO decides: completed, cancelled or rescheduled. */
const DRIVE_PASSED_GRACE_HOURS = 24;
const AUTO_CLOSE_DAYS = 5;

function detectDrivePassed(snapshot) {
  const out = [];
  for (const dr of snapshot.driveRequests || []) {
    const date = toDate(dr.confirmedDate);
    if (!date) continue;
    const hoursSince = hoursBetween(snapshot.now, date);
    if (hoursSince < DRIVE_PASSED_GRACE_HOURS) continue;

    const days = Math.floor(hoursSince / 24);
    const applications = dr.applicationCount || 0;
    // A drive that drew applications most likely happened; one with none most likely never ran.
    const suggestedOutcome = applications > 0 ? 'completed' : 'cancelled';
    out.push({
      type: 'drive_date_passed',
      severity: days >= 3 ? 'high' : 'medium',
      dedupeKey: `drive-passed:${dr.id}`,
      driveId: dr.driveId || undefined,
      title: `${dr.label} was scheduled ${days} day${days === 1 ? '' : 's'} ago. What happened?`,
      reason: `${applications > 0 ? `${applications} student${applications === 1 ? '' : 's'} applied, so it was probably held.` : 'Nobody applied, so it may never have run.'} Mark it completed or cancelled, or reschedule it. If you don't respond it will be closed as "${suggestedOutcome}" after ${AUTO_CLOSE_DAYS} days.`,
      evidence: { daysSinceDriveDate: days, applicationCount: applications, suggestedOutcome, driveDate: date.toISOString() },
      action: { kind: 'resolve_drive', payload: { requestId: dr.id, driveId: dr.driveId || null, suggestedOutcome } },
      link: '/admin/drive-requests',
    });
  }
  return out;
}

const DETECTORS = [
  detectDeadlineApproaching,
  detectTestRoundNotReady,
  detectListNotFrozen,
  detectPendingApprovalsAging,
  detectDrivePassed,
];

/** Run every rule and return suggestions, most urgent first. */
function runRules(snapshot) {
  const snap = { ...snapshot, now: snapshot.now ? new Date(snapshot.now) : new Date() };
  const all = DETECTORS.flatMap((fn) => fn(snap));
  return all.sort((a, b) => {
    const s = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (s !== 0) return s;
    return (a.evidence?.hoursLeft ?? Infinity) - (b.evidence?.hoursLeft ?? Infinity);
  });
}

module.exports = {
  runRules,
  detectDeadlineApproaching,
  detectTestRoundNotReady,
  detectListNotFrozen,
  detectPendingApprovalsAging,
  detectDrivePassed,
  AUTO_CLOSE_DAYS,
  MAX_NOTIFY_RECIPIENTS,
};
