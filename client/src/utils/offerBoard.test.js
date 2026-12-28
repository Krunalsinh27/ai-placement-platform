import { describe, it, expect } from 'vitest';
import { buildOfferRows, offerCounts, offerNextStep, offerFormDefaults, earliestOpenDeadline } from './offerBoard';

const s = (id, name) => ({ _id: id, user: { name }, enrollmentNo: 'EN' + id });
const eligible = [{ student: s('1', 'Asha') }, { student: s('2', 'Ravi') }, { student: s('3', 'Mira') }];
const offers = [
  { _id: 'o2', student: s('2', 'Ravi'), status: 'accepted', expiryDate: '2026-12-30' },
  { _id: 'o3', student: s('3', 'Mira'), status: 'declined' },
  { _id: 'o9', student: s('9', 'Late'), status: 'offered', expiryDate: '2026-12-29T00:00:00Z' },
];

describe('buildOfferRows', () => {
  const rows = buildOfferRows(eligible, offers);
  it('shows real offer status, not a guess', () => {
    expect(rows.map((r) => [r.studentId, r.status])).toEqual([
      ['1', 'ready'], ['2', 'accepted'], ['3', 'declined'], ['9', 'offered'],
    ]);
  });
  it('lets the recruiter send only to ready, declined or expired', () => {
    expect(rows.map((r) => r.canSend)).toEqual([true, false, true, false]);
  });
  it('does not repeat a student', () => {
    expect(buildOfferRows([...eligible, eligible[0]], []).length).toBe(3);
  });
});

describe('offerCounts and next step', () => {
  it('counts each state', () => {
    expect(offerCounts(buildOfferRows(eligible, offers))).toEqual({ ready: 1, offered: 1, accepted: 1, declined: 1, expired: 0 });
  });
  it('asks to send offers first, then to wait', () => {
    expect(offerNextStep({ ready: 2, offered: 0, accepted: 0, declined: 0, expired: 0 }).title).toBe('Send offers to 2 candidates');
    expect(offerNextStep({ ready: 0, offered: 1, accepted: 0, declined: 0, expired: 0 }).title).toBe('Waiting for 1 reply');
    expect(offerNextStep({ ready: 0, offered: 3, accepted: 0, declined: 0, expired: 0 }).title).toBe('Waiting for 3 replies');
    expect(offerNextStep({ ready: 0, offered: 0, accepted: 2, declined: 0, expired: 0 }).tone).toBe('done');
    expect(offerNextStep({ ready: 0, offered: 0, accepted: 0, declined: 0, expired: 0 }).tone).toBe('idle');
    expect(offerNextStep({ ready: 0, offered: 0, accepted: 0, declined: 1, expired: 1 }).tone).toBe('action');
  });
});

describe('offerFormDefaults', () => {
  it('prefills role, package and a deadline a week ahead (IST date)', () => {
    const d = offerFormDefaults({ role: 'Backend developer', packageLpa: 3 }, new Date('2026-12-27T06:00:00Z'));
    expect(d).toEqual({ role: 'Backend developer', packageLpa: '3', joiningDate: '', expiryDate: '2027-01-03' });
  });
  it('copes with a missing package', () => {
    expect(offerFormDefaults({ role: 'QA' }).packageLpa).toBe('');
  });
});

describe('earliestOpenDeadline', () => {
  it('finds the soonest open deadline', () => {
    expect(earliestOpenDeadline(buildOfferRows(eligible, offers)).toISOString()).toBe('2026-12-29T00:00:00.000Z');
    expect(earliestOpenDeadline([])).toBeNull();
  });
});
