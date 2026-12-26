/**
 * Unit tests for drive audience rules (no database needed).
 * Run: node tests/testDriveAudience.js
 */
const assert = require('assert');
const {
  isOpenDrive, canStudentSeeDrive, studentVisibilityConditions, applicationSource, driveCollegeIds,
} = require('../services/driveAudience');

const campus = { college: 'A', colleges: ['A', 'B'] };
const legacy = { college: 'A' }; // no audience field (old data)
const open = { audience: 'all_students', college: null, colleges: [] };

// Campus drive: only listed colleges
assert.strictEqual(canStudentSeeDrive(campus, 'A'), true);
assert.strictEqual(canStudentSeeDrive(campus, 'B'), true);
assert.strictEqual(canStudentSeeDrive(campus, 'C'), false);
assert.strictEqual(canStudentSeeDrive(campus, null), false);

// Old drives without the field behave as campus drives
assert.strictEqual(isOpenDrive(legacy), false);
assert.strictEqual(canStudentSeeDrive(legacy, 'B'), false);

// Open drive: everyone, even a student with no college
assert.strictEqual(canStudentSeeDrive(open, 'Z'), true);
assert.strictEqual(canStudentSeeDrive(open, undefined), true);

// ObjectId-like values are compared by id
assert.strictEqual(canStudentSeeDrive({ college: { _id: 'A' } }, { _id: 'A' }), true);
assert.deepStrictEqual(driveCollegeIds({ college: 'A', colleges: ['A', { _id: 'B' }] }).sort(), ['A', 'B']);

// Query conditions
assert.deepStrictEqual(studentVisibilityConditions('A'), [{ audience: 'all_students', 'moderation.status': { $in: ['live', null] } }, { college: 'A' }, { colleges: 'A' }]);
assert.deepStrictEqual(studentVisibilityConditions(null), [{ audience: 'all_students', 'moderation.status': { $in: ['live', null] } }]);

// Held / rejected open drives are hidden from students
assert.strictEqual(canStudentSeeDrive({ ...open, moderation: { status: 'held' } }, 'Z'), false);
assert.strictEqual(canStudentSeeDrive({ ...open, moderation: { status: 'rejected' } }, 'Z'), false);
assert.strictEqual(canStudentSeeDrive({ ...open, moderation: { status: 'live' } }, 'Z'), true);

// Source label
assert.strictEqual(applicationSource(open), 'off-campus');
assert.strictEqual(applicationSource(campus), 'campus');
assert.strictEqual(applicationSource(legacy), 'campus');

console.log('testDriveAudience: all assertions passed');
