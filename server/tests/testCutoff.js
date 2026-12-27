const assert = require('assert');
const { resolveCutoff, cutoffResult } = require('../services/cutoff');

const test = { deliveryMode: 'platform_test', totalMarks: 4 };
assert.deepStrictEqual(resolveCutoff({ cutoffPercent: 50 }, test), { cutoff: 2, stored: 50 });
assert.deepStrictEqual(resolveCutoff({ cutoffPercent: 100 }, test), { cutoff: 4, stored: 100 });
assert.ok(resolveCutoff({ cutoffPercent: 120 }, test).error);
assert.ok(resolveCutoff({ cutoffPercent: 50 }, { totalMarks: 0 }).error);
// The mistake from the demo: a 50-mark cutoff on a 4-mark test is refused.
assert.ok(/higher than the test total/.test(resolveCutoff({ cutoffScore: 50 }, test).error));
// Other rounds keep working in plain marks.
assert.deepStrictEqual(resolveCutoff({ cutoffScore: 65 }, { deliveryMode: 'offline_campus', totalMarks: 0 }), { cutoff: 65, stored: 65 });
assert.ok(resolveCutoff({ cutoffScore: -1 }, {}).error);
assert.ok(resolveCutoff({}, {}).error);
// Marks given as a number on a test are saved as a percentage.
assert.strictEqual(resolveCutoff({ cutoffScore: 2 }, test).stored, 50);

// The bug: a 50 % pass mark must clear a student who scored 4 out of 4.
const t = { totalMarks: 4, cutoffScore: 50, deliveryMode: 'platform_test' };
assert.strictEqual(cutoffResult({ ...t, score: 4 }), 'cleared');
assert.strictEqual(cutoffResult({ ...t, score: 2 }), 'cleared');
assert.strictEqual(cutoffResult({ ...t, score: 1 }), 'rejected');
assert.strictEqual(cutoffResult({ ...t, score: null }), 'rejected');
assert.strictEqual(cutoffResult({ score: 70, cutoffScore: 65, deliveryMode: 'offline_campus', totalMarks: 0 }), 'cleared');
assert.strictEqual(cutoffResult({ score: 60, cutoffScore: 65, deliveryMode: 'online_external', totalMarks: 0 }), 'rejected');
console.log('cutoff tests passed');
