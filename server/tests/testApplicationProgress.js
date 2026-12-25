/**
 * Unit tests for the application round-progress summary (no database needed).
 * Run: node tests/testApplicationProgress.js
 */
const assert = require('assert');
const { summarizeRounds } = require('../services/applicationProgress');

const rounds = [
  { _id: 'r3', order: 3, name: 'Technical Interview' },
  { _id: 'r1', order: 1, name: 'Resume Screening' },
  { _id: 'r2', order: 2, name: 'Online Test' },
  { _id: 'r4', order: 4, name: 'HR Round' },
];

// Mid-process: cleared two, now in round 3 (rounds given out of order on purpose)
let s = summarizeRounds(rounds, new Map([['r1', 'cleared'], ['r2', 'cleared'], ['r3', 'pending']]));
assert.deepStrictEqual(s.steps, ['done', 'done', 'current', 'todo']);
assert.strictEqual(s.state, 'in_progress');
assert.strictEqual(s.cleared, 2);
assert.strictEqual(s.total, 4);
assert.deepStrictEqual(s.current, { order: 3, name: 'Technical Interview' });
assert.strictEqual(s.failedAt, null);

// Eliminated: later rounds are shown as not reached, even if data says otherwise
s = summarizeRounds(rounds, { r1: 'cleared', r2: 'rejected', r3: 'pending' });
assert.deepStrictEqual(s.steps, ['done', 'fail', 'todo', 'todo']);
assert.strictEqual(s.state, 'eliminated');
assert.deepStrictEqual(s.failedAt, { order: 2, name: 'Online Test' });
assert.strictEqual(s.current, null);

// Everything cleared
s = summarizeRounds(rounds, { r1: 'cleared', r2: 'cleared', r3: 'cleared', r4: 'cleared' });
assert.strictEqual(s.state, 'completed');
assert.deepStrictEqual(s.steps, ['done', 'done', 'done', 'done']);

// Cleared round 1 but not yet enrolled in round 2: waiting
s = summarizeRounds(rounds, { r1: 'cleared' });
assert.strictEqual(s.state, 'waiting');
assert.deepStrictEqual(s.steps, ['done', 'todo', 'todo', 'todo']);
assert.strictEqual(s.current, null);

// Applied, not enrolled anywhere yet
s = summarizeRounds(rounds, new Map());
assert.strictEqual(s.state, 'not_started');
assert.deepStrictEqual(s.steps, ['todo', 'todo', 'todo', 'todo']);

// Drive with no rounds configured
s = summarizeRounds([], new Map());
assert.strictEqual(s.total, 0);
assert.strictEqual(s.state, 'not_started');
assert.deepStrictEqual(s.steps, []);

// Missing inputs do not throw
assert.strictEqual(summarizeRounds(undefined, undefined).total, 0);

// Only the first pending round is "current"
s = summarizeRounds(rounds, { r1: 'pending', r2: 'pending' });
assert.deepStrictEqual(s.steps, ['current', 'todo', 'todo', 'todo']);

// Object ids (with toString) are matched by string value
const oid = (v) => ({ toString: () => v });
s = summarizeRounds([{ _id: oid('a'), order: 1, name: 'A' }], new Map([['a', 'cleared']]));
assert.strictEqual(s.state, 'completed');

console.log('Application progress tests passed');
