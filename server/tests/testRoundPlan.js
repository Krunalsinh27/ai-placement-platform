/**
 * Unit tests for drive round plans (no database needed).
 * Run: node tests/testRoundPlan.js
 */
const assert = require('assert');
const { PRESETS, sanitizeRoundPlan, roundDocsFromPlan, MAX_ROUNDS } = require('../services/roundPlan');

// Missing or empty means "use the default rounds"
assert.deepStrictEqual(sanitizeRoundPlan(undefined), { plan: [] });
assert.deepStrictEqual(sanitizeRoundPlan(null), { plan: [] });
assert.deepStrictEqual(sanitizeRoundPlan([]), { plan: [] });

// Every preset is itself valid
Object.entries(PRESETS).forEach(([key, p]) => {
  const r = sanitizeRoundPlan(p.rounds);
  assert.ok(r.plan, `preset ${key} should be valid: ${r.error}`);
  assert.strictEqual(r.plan.length, p.rounds.length);
});

// Cleans names, drops unknown fields
const ok = sanitizeRoundPlan([{ name: '  Tech   round  ', type: 'technical', deliveryMode: 'online_external', evil: 1 }]);
assert.deepStrictEqual(ok, { plan: [{ name: 'Tech round', type: 'technical', deliveryMode: 'online_external' }] });

// Rejections with plain messages
assert.match(sanitizeRoundPlan('x').error, /list/);
assert.match(sanitizeRoundPlan([{ name: '', type: 'hr', deliveryMode: 'online_external' }]).error, /Round 1 needs a name/);
assert.match(sanitizeRoundPlan([{ name: 'A', type: 'magic', deliveryMode: 'online_external' }]).error, /unknown type/);
assert.match(sanitizeRoundPlan([{ name: 'A', type: 'hr', deliveryMode: 'telepathy' }]).error, /needs a mode/);
assert.match(sanitizeRoundPlan([{ name: 'A', type: 'hr', deliveryMode: 'platform_test' }]).error, /only aptitude or coding/);
assert.match(sanitizeRoundPlan(Array(MAX_ROUNDS + 1).fill({ name: 'A', type: 'hr', deliveryMode: 'online_external' })).error, /at most/);
assert.match(sanitizeRoundPlan([{ name: 'A', type: 'hr', deliveryMode: 'online_external' }, null]).error, /Round 2 needs a name/);

// Long names are cut
assert.strictEqual(sanitizeRoundPlan([{ name: 'x'.repeat(200), type: 'hr', deliveryMode: 'online_external' }]).plan[0].name.length, 60);

// Round documents
const docs = roundDocsFromPlan(PRESETS.standard.rounds, { driveId: 'D1', date: 'DATE' });
assert.strictEqual(docs.length, 3);
assert.deepStrictEqual(
  docs.map((d) => [d.order, d.name, d.type, d.deliveryMode, d.mode]),
  [
    [1, 'Round 1: Online Assessment', 'aptitude', 'platform_test', 'online'],
    [2, 'Round 2: Technical Interview', 'technical', 'online_external', 'online'],
    [3, 'Round 3: HR Interview', 'hr', 'online_external', 'online'],
  ]
);
assert.strictEqual(roundDocsFromPlan(PRESETS.walkin.rounds, { driveId: 'D', date: null })[0].mode, 'offline');
assert.ok(docs.every((d) => d.drive === 'D1' && d.status === 'scheduled' && d.date === 'DATE'));

console.log('testRoundPlan: all assertions passed');
