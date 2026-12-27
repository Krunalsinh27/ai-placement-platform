const assert = require('assert');
const { summariseOffCampus } = require('../services/offCampusActivity');

assert.deepStrictEqual(summariseOffCampus([]), { total: 0, active: 0, selected: 0, rejected: 0, students: 0, companies: 0 });
const apps = [
  { status: 'applied', student: { _id: 's1' }, drive: { company: { _id: 'c1' } } },
  { status: 'interview', student: { _id: 's1' }, drive: { company: { _id: 'c2' } } },
  { status: 'selected', student: 's2', drive: { company: 'c1' } },
  { status: 'rejected', student: { _id: 's3' }, drive: { company: { _id: 'c1' } } },
  { status: 'shortlisted', student: { _id: 's3' }, drive: {} },
];
assert.deepStrictEqual(summariseOffCampus(apps), { total: 5, active: 3, selected: 1, rejected: 1, students: 3, companies: 2 });
console.log('off-campus activity tests passed');
