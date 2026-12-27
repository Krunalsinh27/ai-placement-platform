import { describe, it, expect } from 'vitest';
import { classifyDrive, groupDrives, closesIn, driveCounts } from './recruiterDrives';

const now = new Date('2026-12-27T06:00:00Z').getTime();
const day = 24 * 60 * 60 * 1000;
const iso = (offset) => new Date(now + offset * day).toISOString();

describe('classifyDrive', () => {
  it('held open drive is in review, rejected goes to past', () => {
    expect(classifyDrive({ audience: 'all_students', moderation: { status: 'held' } }, now)).toBe('review');
    expect(classifyDrive({ audience: 'all_students', moderation: { status: 'rejected' } }, now)).toBe('past');
  });
  it('open for applications until the deadline', () => {
    expect(classifyDrive({ status: 'open', lastDateToApply: iso(2) }, now)).toBe('collecting');
    expect(classifyDrive({ status: 'open', lastDateToApply: iso(-1), driveDate: iso(-10) }, now)).toBe('past');
  });
  it('closed applications with a recent or upcoming drive date are running', () => {
    expect(classifyDrive({ status: 'closed', applicationsClosed: true, driveDate: iso(3) }, now)).toBe('running');
    expect(classifyDrive({ status: 'closed', applicationsClosed: true, driveDate: iso(-4) }, now)).toBe('running');
    expect(classifyDrive({ status: 'closed', applicationsClosed: true, driveDate: iso(-6) }, now)).toBe('past');
  });
  it('closed drive without frozen flag and an old date is past', () => {
    expect(classifyDrive({ status: 'closed', driveDate: iso(-30) }, now)).toBe('past');
  });
});

describe('groupDrives', () => {
  it('orders each group sensibly', () => {
    const g = groupDrives([
      { _id: 'a', status: 'open', lastDateToApply: iso(5) },
      { _id: 'b', status: 'open', lastDateToApply: iso(1) },
      { _id: 'c', status: 'closed', driveDate: iso(-20) },
      { _id: 'd', status: 'closed', driveDate: iso(-40) },
    ], now);
    expect(g.collecting.map((d) => d._id)).toEqual(['b', 'a']);
    expect(g.past.map((d) => d._id)).toEqual(['c', 'd']);
  });
});

describe('closesIn / driveCounts', () => {
  it('words the deadline by calendar day in IST', () => {
    // now is 11:30 IST on 27 Dec
    expect(closesIn('2026-12-27T18:29:59Z', now)).toBe('closes today'); // 23:59 IST same day
    expect(closesIn('2026-12-28T18:29:59Z', now)).toBe('closes tomorrow');
    expect(closesIn('2026-12-30T18:29:59Z', now)).toBe('closes in 3 days');
    expect(closesIn('2026-12-25T10:00:00Z', now)).toBe('closes today');
    expect(closesIn(null, now)).toBe('');
  });
  it('counts campus vs open', () => {
    const c = driveCounts([
      { audience: 'all_students', status: 'open', lastDateToApply: iso(2) },
      { audience: 'colleges', status: 'closed', driveDate: iso(-40) },
      { audience: 'all_students', moderation: { status: 'held' } },
    ], now);
    expect(c).toEqual({ total: 3, open: 2, campus: 1, active: 1, review: 1 });
  });
});
