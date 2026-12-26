/**
 * Unit tests for the campus / off-campus placement split (no database needed).
 * Run: node tests/testPlacementSource.js
 */
const assert = require('assert');
const { splitPlacedBySource } = require('../services/placementSource');

const open = new Set(['O1', 'O2']);

assert.deepStrictEqual(splitPlacedBySource([], open), { campus: 0, offCampus: 0, total: 0 });
assert.deepStrictEqual(splitPlacedBySource(undefined, open), { campus: 0, offCampus: 0, total: 0 });

// Mixed: s1 campus only, s2 off-campus only, s3 both, s2 repeats
const r = [
  { student: 's1', drive: 'C1' },
  { student: 's2', drive: 'O1' },
  { student: 's3', drive: 'C1' },
  { student: 's3', drive: 'O2' },
  { student: 's2', drive: 'O2' },
];
assert.deepStrictEqual(splitPlacedBySource(r, open), { campus: 2, offCampus: 2, total: 3 });

// ObjectId-like values and missing student
assert.deepStrictEqual(
  splitPlacedBySource([{ student: { _id: 'a' }, drive: { _id: 'O1' } }, { drive: 'C1' }], open),
  { campus: 0, offCampus: 1, total: 1 }
);

// No open drives -> everything is campus (flag off / old data)
assert.deepStrictEqual(splitPlacedBySource(r, new Set()), { campus: 3, offCampus: 0, total: 3 });

console.log('testPlacementSource: all assertions passed');
