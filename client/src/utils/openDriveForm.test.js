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

import { validateStep, WIZARD_STEPS } from './openDriveForm';
import { presetRounds, addRound, removeRound, moveRound, renameRound, matchingPreset, validateRoundPlan, MAX_ROUNDS, PRESETS } from './roundPlan';

describe('wizard steps', () => {
  it('only reports errors for the current step', () => {
    const empty = emptyOpenDriveForm();
    expect(Object.keys(validateStep(0, empty, now)).sort()).toEqual(['location', 'packageLpa', 'role']);
    expect(Object.keys(validateStep(1, empty, now)).sort()).toEqual(['allowedBranches', 'driveDate', 'lastDateToApply']);
    expect(validateStep(2, empty, now)).toEqual({});
    expect(WIZARD_STEPS.map((s) => s.label)).toEqual(['The job', 'Who and when', 'Rounds']);
  });
  it('rounds step needs at least one named round', () => {
    const f = { ...ok(), roundPlan: [] };
    expect(validateStep(2, f, now).roundPlan).toMatch(/at least one/);
    expect(validateStep(2, { ...f, roundPlan: [{ name: ' ', type: 'hr', deliveryMode: 'online_external' }] }, now).roundPlan).toMatch(/needs a name/);
  });
  it('payload carries the round plan', () => {
    expect(toOpenDrivePayload(ok()).roundPlan.map((r) => r.type)).toEqual(['aptitude', 'technical', 'hr']);
  });
});

describe('round plan helpers', () => {
  it('presets are copies, so editing one never changes the preset', () => {
    const a = presetRounds('standard');
    a[0].name = 'Changed';
    expect(presetRounds('standard')[0].name).toBe('Online Assessment');
    expect(presetRounds('nope')).toEqual([]);
  });
  it('detects when the plan still matches a preset', () => {
    expect(matchingPreset(presetRounds('quick'))).toBe('quick');
    expect(matchingPreset(addRound(presetRounds('quick'), 'gd'))).toBeNull();
    expect(PRESETS.length).toBe(4);
  });
  it('adds, removes, moves and renames rounds without mutating', () => {
    const base = presetRounds('quick');
    const added = addRound(base, 'test');
    expect(added.length).toBe(3);
    expect(base.length).toBe(2);
    expect(removeRound(added, 0).map((r) => r.name)).toEqual(['HR Interview', 'Online Assessment']);
    expect(moveRound(base, 0, 1).map((r) => r.name)).toEqual(['HR Interview', 'Technical Interview']);
    expect(moveRound(base, 0, -1)).toBe(base);
    expect(renameRound(base, 1, 'Final Round')[1].name).toBe('Final Round');
    expect(base[1].name).toBe('HR Interview');
  });
  it('stops at the maximum number of rounds', () => {
    let plan = [];
    for (let i = 0; i < MAX_ROUNDS + 2; i += 1) plan = addRound(plan, 'hr');
    expect(plan.length).toBe(MAX_ROUNDS);
  });
  it('validateRoundPlan explains problems', () => {
    expect(validateRoundPlan([])).toMatch(/at least one/);
    expect(validateRoundPlan(presetRounds('quick'))).toBe('');
  });
});
