import { describe, it, expect } from 'vitest';
import { emptyOpenDriveForm, validateOpenDrive, toOpenDrivePayload, openDriveState } from './openDriveForm';

const now = new Date('2026-12-26T10:00:00Z').getTime();
const ok = () => ({
  ...emptyOpenDriveForm(),
  role: 'Backend Engineer', packageLpa: '12', location: 'Remote',
  allowedBranches: ['CSE'], lastDateToApply: '2027-01-10', driveDate: '2027-01-15T10:00',
});

describe('validateOpenDrive', () => {
  it('accepts a complete form', () => expect(validateOpenDrive(ok(), now)).toEqual({}));
  it('asks for every required field on an empty form', () => {
    const e = validateOpenDrive(emptyOpenDriveForm(), now);
    expect(Object.keys(e).sort()).toEqual(['allowedBranches', 'driveDate', 'lastDateToApply', 'location', 'packageLpa', 'role']);
  });
  it('rejects bad numbers', () => {
    expect(validateOpenDrive({ ...ok(), minCgpa: '11' }, now).minCgpa).toBeTruthy();
    expect(validateOpenDrive({ ...ok(), maxBacklogs: '1.5' }, now).maxBacklogs).toBeTruthy();
    expect(validateOpenDrive({ ...ok(), packageLpa: '-1' }, now).packageLpa).toBeTruthy();
    expect(validateOpenDrive({ ...ok(), packageLpa: '150' }, now).packageLpa).toMatch(/100/);
  });
  it('checks dates', () => {
    expect(validateOpenDrive({ ...ok(), lastDateToApply: '2026-12-20' }, now).lastDateToApply).toBeTruthy();
    expect(validateOpenDrive({ ...ok(), lastDateToApply: '2026-12-26' }, now).lastDateToApply).toBeUndefined();
    expect(validateOpenDrive({ ...ok(), driveDate: '2027-01-05T10:00' }, now).driveDate).toBeTruthy();
  });
});

describe('toOpenDrivePayload', () => {
  it('converts types and splits skills', () => {
    const p = toOpenDrivePayload({ ...ok(), role: '  Dev ', requiredSkills: 'React, Node.js,, ' });
    expect(p.role).toBe('Dev');
    expect(p.packageLpa).toBe(12);
    expect(p.minCgpa).toBe(6);
    expect(p.requiredSkills).toEqual(['React', 'Node.js']);
  });
});

describe('openDriveState', () => {
  it('maps moderation and status to a label', () => {
    expect(openDriveState({ moderation: { status: 'held' } }).label).toBe('In review');
    expect(openDriveState({ moderation: { status: 'rejected' } }).label).toBe('Rejected');
    expect(openDriveState({ moderation: { status: 'live' }, status: 'closed' }).label).toBe('Closed');
    expect(openDriveState({ moderation: { status: 'live' }, status: 'open' }).label).toBe('Live');
    expect(openDriveState({ status: 'open' }).label).toBe('Live');
  });
});
