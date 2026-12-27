import { describe, it, expect } from 'vitest';
import { applyAttendance, applyResult, candidateStatus } from './roundCandidates';

const base = { _id: 'a', attendance: 'pending', result: 'pending' };

describe('applyAttendance', () => {
  it("didn't come rejects the candidate", () => {
    expect(applyAttendance(base, 'absent')).toMatchObject({ attendance: 'absent', result: 'rejected' });
  });
  it('came after a mistaken absent clears the automatic rejection', () => {
    const p = { ...base, attendance: 'absent', result: 'rejected' };
    expect(applyAttendance(p, 'present')).toMatchObject({ attendance: 'present', result: 'pending' });
  });
  it('came keeps an existing result', () => {
    const p = { ...base, result: 'cleared' };
    expect(applyAttendance(p, 'present').result).toBe('cleared');
  });
});

describe('applyResult', () => {
  it('pass also marks the candidate as present', () => {
    expect(applyResult(base, 'cleared')).toMatchObject({ result: 'cleared', attendance: 'present' });
  });
  it('reject leaves attendance alone', () => {
    expect(applyResult(base, 'rejected')).toMatchObject({ result: 'rejected', attendance: 'pending' });
  });
});

describe('candidateStatus', () => {
  it('covers each situation in plain words', () => {
    expect(candidateStatus(base).label).toBe('Waiting');
    expect(candidateStatus({ ...base, attendance: 'present' }).label).toBe('Came, result needed');
    expect(candidateStatus({ ...base, attendance: 'present', result: 'cleared' }).label).toBe('Passed');
    expect(candidateStatus({ ...base, attendance: 'absent', result: 'rejected' }).label).toBe("Didn't come");
    expect(candidateStatus({ ...base, attendance: 'present', result: 'rejected' }).label).toBe('Not selected');
  });
});
