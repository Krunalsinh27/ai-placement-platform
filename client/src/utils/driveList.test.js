import { describe, it, expect } from 'vitest';
import {
  daysLeft,
  deadlineTag,
  matchTone,
  matchesDriveFilter,
  driveFilterCounts,
  visibleDriveFilters,
  matchesDriveSearch,
  requirementsLine,
} from './driveList';

const now = new Date('2026-12-25T10:00:00Z').getTime();
const inDays = (n) => new Date(now + n * 86400e3 - 3600e3).toISOString(); // a bit under n days
const drive = (over = {}) => ({
  _id: 'd1',
  role: 'SDE',
  location: 'Bengaluru',
  company: { name: 'Acme' },
  lastDateToApply: inDays(10),
  match: { score: 70 },
  ...over,
});

describe('daysLeft and deadlineTag', () => {
  it('counts whole days, never below zero', () => {
    expect(daysLeft(inDays(3), now)).toBe(3);
    expect(daysLeft(new Date(now - 5 * 86400e3).toISOString(), now)).toBe(0);
    expect(daysLeft(undefined, now)).toBeNull();
    expect(daysLeft('not a date', now)).toBeNull();
  });
  it('colours urgency', () => {
    expect(deadlineTag(0).label).toBe('Last day');
    expect(deadlineTag(2).tone).toContain('rose');
    expect(deadlineTag(5).tone).toContain('amber');
    expect(deadlineTag(9).tone).toContain('slate');
    expect(deadlineTag(null)).toBeNull();
  });
  it('picks a match colour per band', () => {
    expect(matchTone(90)).toContain('emerald');
    expect(matchTone(65)).toContain('brand');
    expect(matchTone(45)).toContain('amber');
    expect(matchTone(10)).toContain('slate');
  });
});

describe('filters', () => {
  const drives = [
    drive({ _id: 'a', match: { score: 92 } }),
    drive({ _id: 'b', match: { score: 55 }, lastDateToApply: inDays(2) }),
    drive({ _id: 'c', match: { score: null }, applicationsClosed: true, lastDateToApply: inDays(1) }),
    drive({ _id: 'd', match: undefined }),
  ];
  const opts = { appliedIds: new Set(['a']), now };

  it('top match needs a score of 80 or more', () => {
    expect(drives.filter((d) => matchesDriveFilter(d, 'top', opts)).map((d) => d._id)).toEqual(['a']);
  });
  it('closing soon ignores closed drives and far deadlines', () => {
    expect(drives.filter((d) => matchesDriveFilter(d, 'closing', opts)).map((d) => d._id)).toEqual(['b']);
  });
  it('not applied hides applied and closed drives', () => {
    expect(drives.filter((d) => matchesDriveFilter(d, 'open', opts)).map((d) => d._id)).toEqual(['b', 'd']);
  });
  it('counts every chip', () => {
    expect(driveFilterCounts(drives, opts)).toEqual({ all: 4, top: 1, closing: 1, open: 2, mycollege: 4, alldrives: 0 });
  });
});

describe('search and requirements', () => {
  it('searches company, role and location', () => {
    expect(matchesDriveSearch(drive(), 'acme')).toBe(true);
    expect(matchesDriveSearch(drive(), 'bengal')).toBe(true);
    expect(matchesDriveSearch(drive(), 'sde')).toBe(true);
    expect(matchesDriveSearch(drive(), 'xyz')).toBe(false);
    expect(matchesDriveSearch(drive(), '')).toBe(true);
  });
  it('builds a readable requirements line', () => {
    expect(requirementsLine({ minCgpa: 7.5, maxBacklogs: 0, allowedBranches: ['CSE', 'IT'] })).toBe('CGPA 7.5+ · no backlogs · CSE, IT');
    expect(requirementsLine({ minCgpa: 6, maxBacklogs: 2 })).toBe('CGPA 6+ · max 2 backlogs');
    expect(requirementsLine({})).toBe('');
  });
});

describe('source filters', () => {
  const mixed = [{ _id: 'a', audience: 'colleges' }, { _id: 'b', audience: 'all_students' }];
  it('hides the source chips when no drive is open', () => {
    expect(visibleDriveFilters([{ _id: 'a' }]).map((f) => f.key)).toEqual(['all', 'top', 'closing', 'open']);
  });
  it('shows them and filters when an open drive exists', () => {
    expect(visibleDriveFilters(mixed).map((f) => f.key)).toContain('alldrives');
    expect(mixed.filter((d) => matchesDriveFilter(d, 'alldrives')).map((d) => d._id)).toEqual(['b']);
    expect(mixed.filter((d) => matchesDriveFilter(d, 'mycollege')).map((d) => d._id)).toEqual(['a']);
  });
});
