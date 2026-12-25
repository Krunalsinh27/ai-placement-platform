import { describe, it, expect } from 'vitest';
import {
  filterCounts,
  matchesFilter,
  matchesSearch,
  progressNote,
  pickNextSlot,
  dayLabel,
  canJoinSlot,
  roundBadge,
  roundStepState,
  firstCurrentRoundId,
  pickDefaultApplication,
} from './applicationTracker';

const app = (over = {}) => ({
  _id: 'a1',
  status: 'applied',
  drive: { role: 'SDE', company: { name: 'Acme' } },
  ...over,
});
const summary = (over = {}) => ({ total: 4, cleared: 0, state: 'not_started', steps: [], current: null, failedAt: null, ...over });

describe('filters', () => {
  const apps = [
    app({ _id: '1', status: 'applied' }),
    app({ _id: '2', status: 'shortlisted' }),
    app({ _id: '3', status: 'interview' }),
    app({ _id: '4', status: 'selected' }),
    app({ _id: '5', status: 'rejected' }),
  ];
  it('counts each chip', () => {
    expect(filterCounts(apps)).toEqual({ all: 5, progress: 3, interview: 1, offer: 1, closed: 1 });
  });
  it('matches chips', () => {
    expect(matchesFilter(apps[3], 'offer')).toBe(true);
    expect(matchesFilter(apps[3], 'progress')).toBe(false);
    expect(matchesFilter(apps[4], 'closed')).toBe(true);
  });
  it('searches company and role, ignoring case', () => {
    expect(matchesSearch(app(), 'acm')).toBe(true);
    expect(matchesSearch(app(), 'SDE')).toBe(true);
    expect(matchesSearch(app(), 'zzz')).toBe(false);
    expect(matchesSearch(app(), '  ')).toBe(true);
  });
});

describe('progressNote', () => {
  it('describes every state', () => {
    expect(progressNote(app({ roundSummary: summary({ state: 'in_progress', current: { order: 4, name: 'Tech 2' } }) }))).toBe('Round 4 of 4 · Tech 2');
    expect(progressNote(app({ status: 'selected', roundSummary: summary({ state: 'completed' }) }))).toBe('All rounds cleared · Selected');
    expect(progressNote(app({ roundSummary: summary({ state: 'eliminated', failedAt: { order: 2, name: 'Test' } }) }))).toBe('Stopped at Round 2 · Test');
    expect(progressNote(app({ roundSummary: summary({ state: 'waiting', cleared: 1 }) }))).toBe('Cleared 1 of 4 · waiting for the next round');
    expect(progressNote(app({ roundSummary: summary() }))).toBe('Waiting for shortlist');
    expect(progressNote(app({ status: 'shortlisted', roundSummary: summary() }))).toBe('Waiting for the first round');
    expect(progressNote(app({ roundSummary: summary({ total: 0 }) }))).toBe('Rounds not announced yet');
  });
  it('is empty when the server sent no summary', () => {
    expect(progressNote(app())).toBe('');
  });
});

describe('interview slots', () => {
  const now = new Date('2026-12-25T10:00:00Z').getTime();
  const slot = (id, startH, status = 'scheduled') => ({
    _id: id,
    status,
    startTime: new Date(now + startH * 3600e3).toISOString(),
    endTime: new Date(now + (startH + 1) * 3600e3).toISOString(),
  });
  it('picks the earliest unfinished slot', () => {
    const slots = [slot('late', 30), slot('done', 2, 'completed'), slot('soon', 5), slot('past', -5)];
    expect(pickNextSlot(slots, now)._id).toBe('soon');
  });
  it('returns null when nothing is upcoming', () => {
    expect(pickNextSlot([slot('p', -5)], now)).toBeNull();
    expect(pickNextSlot([], now)).toBeNull();
  });
  it('opens the meeting link 10 minutes before the start', () => {
    const s = { ...slot('x', 1), meetingLink: 'https://m' };
    expect(canJoinSlot(s, now)).toBe(false);
    expect(canJoinSlot(s, now + 51 * 60e3)).toBe(true);
    expect(canJoinSlot({ ...s, status: 'in_progress' }, now)).toBe(true);
    expect(canJoinSlot({ ...s, meetingLink: '' }, now + 3600e3)).toBe(false);
  });
});

describe('dayLabel (IST)', () => {
  // 25 Dec 2026, 10:00 IST
  const now = new Date('2026-12-25T04:30:00Z').getTime();
  it('says Today and Tomorrow by IST calendar day', () => {
    expect(dayLabel('2026-12-25T15:00:00Z', now)).toBe('Today'); // 26 Dec 00:30 IST? no: 20:30 IST same day
    expect(dayLabel('2026-12-26T04:30:00Z', now)).toBe('Tomorrow');
  });
  it('rolls over at IST midnight, not UTC midnight', () => {
    // 25 Dec 19:00 UTC = 26 Dec 00:30 IST -> tomorrow for the student
    expect(dayLabel('2026-12-25T19:00:00Z', now)).toBe('Tomorrow');
  });
  it('shows a weekday and date further out', () => {
    expect(dayLabel('2026-12-30T04:30:00Z', now)).toMatch(/Wed/);
  });
});

describe('round steps and badges', () => {
  const rounds = [
    { roundId: 'r1', result: 'cleared', isEnrolled: true },
    { roundId: 'r2', result: 'pending', isEnrolled: true, deliveryMode: 'platform_test', attemptStatus: 'not_started' },
    { roundId: 'r3', result: 'pending', isEnrolled: true },
    { roundId: 'r4', result: 'pending', isEnrolled: false },
  ];
  it('marks only the first open round as current', () => {
    const cur = firstCurrentRoundId(rounds);
    expect(cur).toBe('r2');
    expect(rounds.map((r) => roundStepState(r, cur))).toEqual(['done', 'current', 'todo', 'todo']);
  });
  it('shows a failed round as fail', () => {
    expect(roundStepState({ roundId: 'x', result: 'rejected', isEnrolled: true }, null)).toBe('fail');
  });
  it('labels test windows', () => {
    const now = new Date('2026-12-25T10:00:00Z');
    const base = { ...rounds[1], testWindowStart: '2026-12-25T09:00:00Z', testWindowEnd: '2026-12-25T12:00:00Z' };
    expect(roundBadge(base, now).label).toBe('Assessment open');
    expect(roundBadge({ ...base, testWindowEnd: '2026-12-25T09:30:00Z' }, now).label).toBe('Window closed');
    expect(roundBadge({ ...base, testWindowStart: '2026-12-25T11:00:00Z' }, now).label).toBe('Assessment upcoming');
    expect(roundBadge({ ...base, attemptStatus: 'submitted' }, now).label).toBe('Evaluation pending');
    expect(roundBadge(rounds[0], now).label).toBe('Cleared');
    expect(roundBadge(rounds[3], now).label).toBe('Not enrolled');
    expect(roundBadge({ result: 'pending', isEnrolled: true, attendance: 'absent' }, now).label).toBe('Absent');
  });
});

describe('pickDefaultApplication', () => {
  it('opens the interview application first', () => {
    const apps = [app({ _id: 'a', status: 'rejected' }), app({ _id: 'b', status: 'applied' }), app({ _id: 'c', status: 'interview' })];
    expect(pickDefaultApplication(apps, [])).toBe('c');
  });
  it('falls back to the first application and handles empty lists', () => {
    expect(pickDefaultApplication([app({ _id: 'z', status: 'rejected' })], [])).toBe('z');
    expect(pickDefaultApplication([], [])).toBeNull();
  });
});
