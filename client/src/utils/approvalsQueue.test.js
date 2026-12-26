import { describe, it, expect } from 'vitest';
import { buildQueueRows, filterRows, tabCounts, waitingDays, waitingTag } from './approvalsQueue';

const now = new Date('2026-12-26T10:00:00Z').getTime();
const ago = (d) => new Date(now - d * 86400e3 - 3600e3).toISOString();

const data = {
  totals: { colleges: { pending: 7 } },
  pendingCounts: { analysts: 1, accounts: 9 },
  recentPending: {
    colleges: [{ _id: 'c1', name: 'KV University', code: 'KVU', city: 'Pune', state: 'MH', createdAt: ago(4) }],
    analysts: [{ _id: 'a1', name: 'Karan', email: 'k@x.com', organisation: 'NASSCOM', designation: 'Lead', createdAt: ago(1) }],
    accounts: [
      { _id: 'u1', name: 'Isha', email: 'i@x.com', role: 'student', college: { name: 'LDRP' }, createdAt: ago(9) },
      { _id: 'u2', name: 'Rahul', email: 'r@acme.com', role: 'recruiter', company: { name: 'Acme' }, createdAt: ago(0) },
      { _id: 'u3', name: 'Tina', email: 't@x.com', role: 'tpo', createdAt: undefined },
    ],
  },
};

describe('waiting helpers', () => {
  it('counts whole days and tolerates bad dates', () => {
    expect(waitingDays(ago(4), now)).toBe(4);
    expect(waitingDays(undefined, now)).toBeNull();
    expect(waitingDays('nope', now)).toBeNull();
    expect(waitingDays(new Date(now + 86400e3).toISOString(), now)).toBe(0);
  });
  it('colours how long something has waited', () => {
    expect(waitingTag(0).label).toBe('Today');
    expect(waitingTag(1).label).toBe('1 day');
    expect(waitingTag(3).tone).toContain('amber');
    expect(waitingTag(7).tone).toContain('rose');
    expect(waitingTag(null).label).toBe('—');
  });
});

describe('buildQueueRows', () => {
  const rows = buildQueueRows(data, now);

  it('merges all three lists with the right type labels', () => {
    expect(rows).toHaveLength(5);
    expect(rows.find((r) => r.id === 'c1').typeLabel).toBe('College');
    expect(rows.find((r) => r.id === 'a1').typeLabel).toBe('Analyst');
    expect(rows.find((r) => r.id === 'u1').typeLabel).toBe('Student');
    expect(rows.find((r) => r.id === 'u3').typeLabel).toBe('TPO');
  });

  it('puts the longest-waiting first and unknown dates last', () => {
    expect(rows.map((r) => r.id)).toEqual(['u1', 'c1', 'a1', 'u2', 'u3']);
    expect(rows[0].id).toBe('u1');
    expect(rows[1].id).toBe('c1');
    expect(rows[rows.length - 1].id).toBe('u3');
  });

  it('fills in details per kind', () => {
    expect(rows.find((r) => r.id === 'u2').detail).toBe('Acme');
    expect(rows.find((r) => r.id === 'u1').detail).toBe('LDRP');
    expect(rows.find((r) => r.id === 'u3').detail).toBe('Unassigned college');
    expect(rows.find((r) => r.id === 'a1').detail).toBe('NASSCOM · Lead');
    expect(rows.find((r) => r.id === 'c1').contact).toBe('Pune, MH');
  });

  it('only colleges and accounts can be rejected here', () => {
    expect(rows.find((r) => r.id === 'a1').canReject).toBe(false);
    expect(rows.find((r) => r.id === 'c1').canReject).toBe(true);
    expect(rows.find((r) => r.id === 'u1').canReject).toBe(true);
  });

  it('keys are unique even if ids collide across types', () => {
    const dup = buildQueueRows({ recentPending: { colleges: [{ _id: 'x' }], analysts: [{ _id: 'x' }], accounts: [] } }, now);
    expect(new Set(dup.map((r) => r.key)).size).toBe(2);
  });

  it('handles an empty or missing response', () => {
    expect(buildQueueRows(null, now)).toEqual([]);
    expect(buildQueueRows({}, now)).toEqual([]);
  });
});

describe('tabs', () => {
  it('uses server totals for the counts, not just the rows shown', () => {
    expect(tabCounts(data)).toEqual({ all: 17, college: 7, analyst: 1, account: 9 });
    expect(tabCounts(null)).toEqual({ all: 0, college: 0, analyst: 0, account: 0 });
  });
  it('filters by kind', () => {
    const rows = buildQueueRows(data, now);
    expect(filterRows(rows, 'all')).toHaveLength(5);
    expect(filterRows(rows, 'account')).toHaveLength(3);
    expect(filterRows(rows, 'college')).toHaveLength(1);
  });
});
