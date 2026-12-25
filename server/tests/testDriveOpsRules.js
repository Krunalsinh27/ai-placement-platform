/**
 * Unit tests for the Drive Operations Agent rules (no database needed).
 * Run: node tests/testDriveOpsRules.js
 */
const assert = require('assert');
const {
  runRules,
  detectDeadlineApproaching,
  detectTestRoundNotReady,
  detectListNotFrozen,
  detectPendingApprovalsAging,
  detectDrivePassed,
  AUTO_CLOSE_DAYS,
  MAX_NOTIFY_RECIPIENTS,
} = require('../services/agent/driveOpsRules');

const NOW = new Date('2026-12-08T06:00:00Z');
const hours = (h) => new Date(NOW.getTime() + h * 3600 * 1000);
const baseDrive = (over = {}) => ({
  id: 'd1', label: 'SDE at Acme', lastDateToApply: hours(20), status: 'open', applicationsClosed: false,
  listFrozenAt: null, eligibleCount: 100, appliedCount: 40, notAppliedUserIds: ['u1', 'u2', 'u3'], ...over,
});
const baseRound = (over = {}) => ({
  id: 'r1', driveId: 'd1', driveLabel: 'SDE at Acme', name: 'Aptitude Test', deliveryMode: 'platform_test',
  status: 'scheduled', testWindowStart: hours(10), questionCount: 20, isAssessmentPublished: true, ...over,
});

// ---- deadline_approaching
{
  const [s] = detectDeadlineApproaching({ now: NOW, drives: [baseDrive()] });
  assert.strictEqual(s.type, 'deadline_approaching');
  assert.strictEqual(s.severity, 'high', 'under 24h is high');
  assert.strictEqual(s.action.kind, 'notify_students');
  assert.deepStrictEqual(s.action.payload.userIds, ['u1', 'u2', 'u3']);
  assert.strictEqual(s.evidence.appliedCount, 40);
  assert.match(s.reason, /40 of 100 eligible students \(40%\)/);
  assert.strictEqual(s.dedupeKey, 'deadline:d1:2026-12-09');

  const [m] = detectDeadlineApproaching({ now: NOW, drives: [baseDrive({ lastDateToApply: hours(40) })] });
  assert.strictEqual(m.severity, 'medium');

  const none = (over) => detectDeadlineApproaching({ now: NOW, drives: [baseDrive(over)] });
  assert.strictEqual(none({ lastDateToApply: hours(60) }).length, 0, 'more than 48h away');
  assert.strictEqual(none({ lastDateToApply: hours(-1) }).length, 0, 'already passed');
  assert.strictEqual(none({ status: 'closed' }).length, 0, 'closed drive');
  assert.strictEqual(none({ applicationsClosed: true }).length, 0, 'applications closed');
  assert.strictEqual(none({ notAppliedUserIds: [] }).length, 0, 'everyone applied');

  const many = Array.from({ length: MAX_NOTIFY_RECIPIENTS + 50 }, (_, i) => `u${i}`);
  const [capped] = detectDeadlineApproaching({ now: NOW, drives: [baseDrive({ notAppliedUserIds: many })] });
  assert.strictEqual(capped.action.payload.userIds.length, MAX_NOTIFY_RECIPIENTS, 'recipient list is capped');
  assert.strictEqual(capped.evidence.notAppliedCount, many.length, 'evidence reports the true count');
}

// ---- test_round_not_ready
{
  const [a] = detectTestRoundNotReady({ now: NOW, rounds: [baseRound({ questionCount: 0 })] });
  assert.strictEqual(a.type, 'test_round_not_ready');
  assert.strictEqual(a.severity, 'high');
  assert.strictEqual(a.action.kind, 'acknowledge');
  assert.match(a.reason, /has no questions/);

  const [b] = detectTestRoundNotReady({ now: NOW, rounds: [baseRound({ isAssessmentPublished: false })] });
  assert.match(b.reason, /not published/);

  const [c] = detectTestRoundNotReady({ now: NOW, rounds: [baseRound({ questionCount: 0, isAssessmentPublished: false })] });
  assert.match(c.reason, /has no questions and is not published/);

  const none = (over) => detectTestRoundNotReady({ now: NOW, rounds: [baseRound(over)] });
  assert.strictEqual(none({}).length, 0, 'ready round gives no suggestion');
  assert.strictEqual(none({ questionCount: 0, deliveryMode: 'offline_campus' }).length, 0, 'only platform tests');
  assert.strictEqual(none({ questionCount: 0, status: 'completed' }).length, 0, 'only scheduled rounds');
  assert.strictEqual(none({ questionCount: 0, testWindowStart: hours(72) }).length, 0, 'too far away');
  assert.strictEqual(none({ questionCount: 0, testWindowStart: hours(-2) }).length, 0, 'already started');
  assert.strictEqual(none({ questionCount: 0, testWindowStart: null }).length, 0, 'no window set');
}

// ---- list_not_frozen
{
  const [s] = detectListNotFrozen({ now: NOW, drives: [baseDrive({ lastDateToApply: hours(-100) })] });
  assert.strictEqual(s.type, 'list_not_frozen');
  assert.match(s.reason, /4 days ago/);
  const none = (over) => detectListNotFrozen({ now: NOW, drives: [baseDrive({ lastDateToApply: hours(-100), ...over })] });
  assert.strictEqual(none({ listFrozenAt: hours(-50) }).length, 0, 'already frozen');
  assert.strictEqual(none({ appliedCount: 0 }).length, 0, 'no applications');
  assert.strictEqual(none({ status: 'closed' }).length, 0, 'closed drive');
  assert.strictEqual(detectListNotFrozen({ now: NOW, drives: [baseDrive({ lastDateToApply: hours(-48) })] }).length, 0, 'under 72h');
}

// ---- pending_approvals_aging
{
  const [s] = detectPendingApprovalsAging({ now: NOW, pendingStudents: { count: 5, oldestCreatedAt: hours(-24 * 5) } });
  assert.strictEqual(s.severity, 'medium');
  assert.match(s.title, /5 student accounts are waiting/);
  const [h] = detectPendingApprovalsAging({ now: NOW, pendingStudents: { count: 1, oldestCreatedAt: hours(-24 * 8) } });
  assert.strictEqual(h.severity, 'high');
  assert.match(h.title, /1 student account is waiting/);
  assert.strictEqual(detectPendingApprovalsAging({ now: NOW, pendingStudents: { count: 5, oldestCreatedAt: hours(-24) } }).length, 0, 'recent');
  assert.strictEqual(detectPendingApprovalsAging({ now: NOW, pendingStudents: { count: 0 } }).length, 0, 'none pending');
  assert.strictEqual(detectPendingApprovalsAging({ now: NOW }).length, 0, 'missing data');
}

// ---- drive_date_passed
{
  const dr = (o = {}) => ({ id: 'req1', driveId: 'd1', label: 'Acme - SDE', confirmedDate: hours(-24 * 3), applicationCount: 12, ...o });
  const [held] = detectDrivePassed({ now: NOW, driveRequests: [dr()] });
  assert.strictEqual(held.type, 'drive_date_passed');
  assert.strictEqual(held.action.kind, 'resolve_drive');
  assert.strictEqual(held.action.payload.suggestedOutcome, 'completed', 'applications mean it was probably held');
  assert.strictEqual(held.action.payload.requestId, 'req1');
  assert.strictEqual(held.severity, 'high', '3 days or more is high');
  assert.match(held.title, /3 days ago/);
  assert.match(held.reason, new RegExp(`after ${AUTO_CLOSE_DAYS} days`));
  assert.strictEqual(held.dedupeKey, 'drive-passed:req1');

  const [none] = detectDrivePassed({ now: NOW, driveRequests: [dr({ applicationCount: 0, confirmedDate: hours(-30) })] });
  assert.strictEqual(none.action.payload.suggestedOutcome, 'cancelled', 'no applications means it may never have run');
  assert.strictEqual(none.severity, 'medium');
  assert.match(none.title, /1 day ago/);

  assert.strictEqual(detectDrivePassed({ now: NOW, driveRequests: [dr({ confirmedDate: hours(-10) })] }).length, 0, 'inside the 24h grace');
  assert.strictEqual(detectDrivePassed({ now: NOW, driveRequests: [dr({ confirmedDate: hours(48) })] }).length, 0, 'future drive');
  assert.strictEqual(detectDrivePassed({ now: NOW, driveRequests: [dr({ confirmedDate: null })] }).length, 0);
  assert.strictEqual(detectDrivePassed({ now: NOW }).length, 0);
  assert.ok(runRules({ now: NOW, driveRequests: [dr()] }).some((r) => r.type === 'drive_date_passed'), 'runRules includes it');
}

// ---- runRules: ordering, determinism, empty input
{
  const snapshot = {
    now: NOW,
    drives: [baseDrive({ id: 'dA', lastDateToApply: hours(40) }), baseDrive({ id: 'dB', lastDateToApply: hours(10) })],
    rounds: [baseRound({ questionCount: 0, testWindowStart: hours(5) })],
    pendingStudents: { count: 2, oldestCreatedAt: hours(-24 * 4) },
  };
  const result = runRules(snapshot);
  assert.deepStrictEqual(result, runRules(snapshot), 'same input gives same output');
  assert.strictEqual(result[0].severity, 'high');
  assert.strictEqual(result[0].evidence.hoursLeft, 5, 'most urgent high-severity item first');
  const sev = result.map((r) => r.severity);
  assert.deepStrictEqual(sev, [...sev].sort((a, b) => ({ high: 0, medium: 1, low: 2 }[a] - { high: 0, medium: 1, low: 2 }[b])));
  const keys = result.map((r) => r.dedupeKey);
  assert.strictEqual(new Set(keys).size, keys.length, 'dedupe keys are unique');
  assert.deepStrictEqual(runRules({ now: NOW }), [], 'empty snapshot gives nothing');
}

console.log('testDriveOpsRules: all assertions passed');
