/**
 * Unit tests for open-drive safety rules (no database needed).
 * Run: node tests/testOpenDriveGuard.js
 */
const assert = require('assert');
const { evaluateOpenDrive, shouldAutoHide, findFeeWording, reasonLabel } = require('../services/openDriveGuard');

const good = { role: 'Backend Engineer', location: 'Remote', packageLpa: 12, requiredSkills: ['Node.js'] };

// Trusted company, normal post -> live
assert.deepStrictEqual(evaluateOpenDrive({ drive: good, postedLast24h: 0, hasApprovedOpenDrive: true }), { status: 'live', reasons: [] });

// First ever open drive -> held once
assert.deepStrictEqual(evaluateOpenDrive({ drive: good, hasApprovedOpenDrive: false }), { status: 'held', reasons: ['first_open_drive'] });

// Volume: 3 already today -> this one is held
assert.deepStrictEqual(evaluateOpenDrive({ drive: good, postedLast24h: 2, hasApprovedOpenDrive: true }).status, 'live');
assert.deepStrictEqual(evaluateOpenDrive({ drive: good, postedLast24h: 3, hasApprovedOpenDrive: true }).reasons, ['high_volume']);

// Package far outside range
assert.deepStrictEqual(evaluateOpenDrive({ drive: { ...good, packageLpa: 250 }, hasApprovedOpenDrive: true }).reasons, ['package_out_of_range']);
assert.strictEqual(evaluateOpenDrive({ drive: { ...good, packageLpa: 100 }, hasApprovedOpenDrive: true }).status, 'live');

// Fee wording
['Registration fee Rs. 2000', 'Pay a deposit to join', 'security deposit required', 'training fee', 'pay to register', 'INR 500 registration'].forEach((t) => {
  assert.strictEqual(findFeeWording([t]), true, t);
  assert.deepStrictEqual(evaluateOpenDrive({ drive: { ...good, role: t }, hasApprovedOpenDrive: true }).reasons, ['fee_wording']);
});
// No false alarm on normal words
['Fee-based product team', 'Payments platform engineer', 'Deposit insurance analyst', 'Application Developer'].forEach((t) =>
  assert.strictEqual(findFeeWording([t]), false, t));

// Several reasons at once
assert.deepStrictEqual(
  evaluateOpenDrive({ drive: { ...good, packageLpa: 500, role: 'training fee' }, postedLast24h: 5, hasApprovedOpenDrive: false }).reasons,
  ['first_open_drive', 'fee_wording', 'high_volume', 'package_out_of_range']
);

// Reports: 3 different students needed; repeats from one student don't count
assert.strictEqual(shouldAutoHide([{ student: 'a' }, { student: 'a' }, { student: 'a' }]), false);
assert.strictEqual(shouldAutoHide([{ student: 'a' }, { student: 'b' }]), false);
assert.strictEqual(shouldAutoHide([{ student: 'a' }, { student: 'b' }, { student: { _id: 'c' } }]), true);
assert.strictEqual(shouldAutoHide(undefined), false);

assert.strictEqual(reasonLabel('fee_wording'), 'Mentions a fee or deposit');
assert.strictEqual(reasonLabel('x'), 'x');
console.log('testOpenDriveGuard: all assertions passed');
