/** Student Career Agent rules tests (no database). Run: node tests/testStudentCareerRules.js */
const assert = require('assert');
const R = require('../services/agent/studentCareerRules');

const NOW = new Date('2026-12-09T06:00:00Z');
const h = (x) => new Date(NOW.getTime() + x * 3600 * 1000);
const drive = (o = {}) => ({ id: 'd1', label: 'Acme - SDE', lastDateToApply: h(20), applied: false, requiredSkills: [], missingSkills: [], ...o });

// drive closing
{
  const [s] = R.detectDrivesClosing({ now: NOW, drives: [drive()] });
  assert.strictEqual(s.severity, 'high');
  assert.strictEqual(s.dedupeKey, 'apply:d1');
  assert.strictEqual(R.detectDrivesClosing({ now: NOW, drives: [drive({ lastDateToApply: h(50) })] })[0].severity, 'medium');
  for (const o of [{ applied: true }, { lastDateToApply: h(100) }, { lastDateToApply: h(-1) }, { lastDateToApply: null }])
    assert.strictEqual(R.detectDrivesClosing({ now: NOW, drives: [drive(o)] }).length, 0);
}
// tests
{
  const t = (o = {}) => ({ roundId: 'r1', driveLabel: 'Acme', name: 'Aptitude', windowStart: h(5), windowEnd: h(8), attempted: false, ...o });
  const [soon] = R.detectTestsSoon({ now: NOW, tests: [t()] });
  assert.strictEqual(soon.severity, 'medium');
  assert.match(soon.title, /opens in 5 hours/);
  const [open] = R.detectTestsSoon({ now: NOW, tests: [t({ windowStart: h(-1), windowEnd: h(3) })] });
  assert.strictEqual(open.severity, 'high');
  assert.match(open.title, /open now/);
  for (const o of [{ attempted: true }, { windowStart: h(30) }, { windowStart: h(-5), windowEnd: h(-1) }, { windowStart: null }])
    assert.strictEqual(R.detectTestsSoon({ now: NOW, tests: [t(o)] }).length, 0);
}
// interviews
{
  const i = (o = {}) => ({ slotId: 's1', driveLabel: 'Acme', startTime: h(10), meetingLink: 'x', ...o });
  assert.strictEqual(R.detectInterviewsSoon({ now: NOW, interviews: [i()] })[0].severity, 'high');
  assert.strictEqual(R.detectInterviewsSoon({ now: NOW, interviews: [i({ startTime: h(40) })] })[0].severity, 'medium');
  assert.strictEqual(R.detectInterviewsSoon({ now: NOW, interviews: [i({ startTime: h(60) })] }).length, 0);
  assert.strictEqual(R.detectInterviewsSoon({ now: NOW, interviews: [i({ startTime: h(-1) })] }).length, 0);
}
// offers
{
  assert.strictEqual(R.detectOffersExpiring({ now: NOW, offers: [{ id: 'o1', label: 'Acme', expiryDate: h(30) }] })[0].severity, 'high');
  assert.strictEqual(R.detectOffersExpiring({ now: NOW, offers: [{ id: 'o1', label: 'Acme', expiryDate: h(100) }] }).length, 0);
  assert.strictEqual(R.detectOffersExpiring({ now: NOW, offers: [{ id: 'o1', label: 'Acme', expiryDate: h(-2) }] }).length, 0);
}
// resume
{
  assert.strictEqual(R.detectResumeMissing({ now: NOW, hasResume: false, drives: [drive()] }).length, 1);
  assert.strictEqual(R.detectResumeMissing({ now: NOW, hasResume: true, drives: [drive()] }).length, 0);
  assert.strictEqual(R.detectResumeMissing({ now: NOW, hasResume: false, drives: [] }).length, 0, 'no drives, no nag');
  assert.strictEqual(R.detectResumeMissing({ now: NOW, hasResume: false, drives: [drive({ applied: true })] }).length, 0);
}
// skill gaps
{
  const g = (id, req, miss) => drive({ id, label: `Co${id}`, requiredSkills: req, missingSkills: miss });
  const out = R.detectSkillGaps({ now: NOW, drives: [
    g('a', ['x', 'y', 'z', 'w'], ['w']), g('b', ['x', 'y'], ['x', 'y']), g('c', ['x', 'y'], ['y']), g('d', ['x', 'y', 'z'], ['y', 'z']), g('e', ['x'], []),
  ] });
  assert.deepStrictEqual(out.map((o) => o.driveId), ['a', 'c'], 'closest first, capped, zero-overlap and no-gap excluded');
  assert.match(out[0].reason, /3 of 4/);
  assert.ok(out.length <= R.MAX_SKILL_GAP_ITEMS);
}
// runStudentRules
{
  const snap = { now: NOW, hasResume: false, drives: [drive({ lastDateToApply: h(60) }), drive({ id: 'd2', label: 'B - QA', lastDateToApply: h(10) })],
    offers: [{ id: 'o', label: 'Z', expiryDate: h(5) }], tests: [], interviews: [] };
  const r = R.runStudentRules(snap);
  assert.deepStrictEqual(r, R.runStudentRules(snap), 'deterministic');
  assert.strictEqual(r[0].type, 'offer_expiring');
  const ranks = r.map((x) => ({ high: 0, medium: 1, low: 2 }[x.severity]));
  assert.deepStrictEqual(ranks, [...ranks].sort((a, b) => a - b));
  assert.strictEqual(new Set(r.map((x) => x.dedupeKey)).size, r.length);
  assert.deepStrictEqual(R.runStudentRules({ now: NOW }), []);
}
console.log('testStudentCareerRules: all assertions passed');
