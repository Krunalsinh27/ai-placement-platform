import { describe, it, expect } from 'vitest';
import { getRoundGuide, roundSetupGaps, roundResultCounts } from './roundGuide';

const p = (attendance, result) => ({ attendance, result });
const base = { type: 'technical', date: '2027-01-05', deliveryMode: 'online_external', venueOrLink: 'https://meet.x/abc', status: 'scheduled' };

describe('roundSetupGaps', () => {
  it('lists what is missing', () => {
    expect(roundSetupGaps({ type: 'hr' })).toEqual(['date', 'how it is held (online or on campus)']);
    expect(roundSetupGaps({ ...base, venueOrLink: '' })).toEqual(['meeting link']);
    expect(roundSetupGaps({ ...base, deliveryMode: 'offline_campus', venueOrLink: '' })).toEqual(['venue']);
    expect(roundSetupGaps(base)).toEqual([]);
  });
  it('old rounds that only have a mode still count', () => {
    expect(roundSetupGaps({ date: 'x', mode: 'online', venueOrLink: 'link' })).toEqual([]);
  });
  it('platform test needs window, questions and publishing', () => {
    const t = { type: 'aptitude', date: 'x', deliveryMode: 'platform_test' };
    expect(roundSetupGaps(t, 0)).toEqual(['test time window', 'questions']);
    expect(roundSetupGaps({ ...t, testWindowStart: 'a', testWindowEnd: 'b' }, 10)).toEqual(['test published to students']);
    expect(roundSetupGaps({ ...t, testWindowStart: 'a', testWindowEnd: 'b', isAssessmentPublished: true }, 10)).toEqual([]);
  });
});

describe('roundResultCounts', () => {
  it('counts attendance and results, treating missing as pending', () => {
    expect(roundResultCounts([p('present', 'cleared'), p('absent', 'rejected'), {}, p('present', 'pending')])).toEqual({
      total: 4, present: 2, cleared: 1, rejected: 1, recorded: 2, pending: 2,
    });
  });
});

describe('getRoundGuide', () => {
  it('returns null without a round', () => expect(getRoundGuide({})).toBeNull());

  it('step 1 is current while setup is incomplete', () => {
    const g = getRoundGuide({ round: { type: 'hr' }, participants: [p('pending', 'pending')] });
    expect(g.currentKey).toBe('setup');
    expect(g.steps.map((s) => s.state)).toEqual(['current', 'todo', 'todo']);
    expect(g.steps[0].action).toBe('settings');
    expect(g.steps[0].text).toContain('date');
  });

  it('then Run, with progress, until every result is recorded', () => {
    const g = getRoundGuide({ round: base, participants: [p('present', 'cleared'), p('present', 'pending'), p('absent', 'pending')] });
    expect(g.currentKey).toBe('run');
    expect(g.steps[1].text).toBe('1 of 3 results recorded. 2 still pending.');
    expect(g.steps[1].action).toBe('work');
    expect(g.steps[2].action).toBeNull();
    expect(g.steps[2].text).toContain('2 left');
  });

  it('Publish becomes the action once all results are in', () => {
    const g = getRoundGuide({ round: base, participants: [p('present', 'cleared'), p('present', 'cleared'), p('absent', 'rejected')] });
    expect(g.currentKey).toBe('publish');
    expect(g.steps[2].action).toBe('publish');
    expect(g.steps[2].text).toBe('2 cleared candidates will move to the next step. 1 will be told they were not selected.');
  });

  it('a published round is all done, whatever the setup says', () => {
    const g = getRoundGuide({ round: { type: 'hr', resultsPublished: true }, participants: [p('present', 'cleared')] });
    expect(g.currentKey).toBeNull();
    expect(g.steps.every((s) => s.state === 'done')).toBe(true);
    expect(g.published).toBe(true);
  });

  it('a round with no candidates has nothing to run or publish', () => {
    const g = getRoundGuide({ round: base, participants: [] });
    expect(g.steps[1].text).toBe('No candidates in this round yet.');
    expect(g.steps[1].action).toBeNull();
    expect(g.steps[2].action).toBeNull();
  });
});

describe('platform test hint', () => {
  it('tells the recruiter attendance is automatic', () => {
    const g = getRoundGuide({
      round: { date: '2026-12-01', deliveryMode: 'platform_test', testWindowStart: 'a', testWindowEnd: 'b', isAssessmentPublished: true },
      participants: [{ attendance: 'present', result: 'pending' }],
      questionCount: 5,
    });
    expect(g.steps[1].text).toContain('filled in automatically');
  });
});

describe('interview rounds need a schedule', () => {
  const round = { date: '2026-12-30', deliveryMode: 'online_external', venueOrLink: 'x', type: 'technical' };
  const people = [{ attendance: 'pending', result: 'pending' }];
  it('asks to set up interviews when there are no slots yet', () => {
    const g = getRoundGuide({ round, participants: people, slotCount: 0 });
    expect(g.steps[0].done).toBe(false);
    expect(g.steps[0].action).toBe('interviews');
    expect(g.steps[0].actionLabel).toBe('Set up interviews');
  });
  it('is ready once slots exist, or while slots are still loading', () => {
    expect(getRoundGuide({ round, participants: people, slotCount: 3 }).steps[0].done).toBe(true);
    expect(getRoundGuide({ round, participants: people, slotCount: null }).steps[0].done).toBe(true);
  });
  it('does not affect non-interview rounds', () => {
    expect(getRoundGuide({ round: { ...round, type: 'aptitude' }, participants: people, slotCount: 0 }).steps[0].done).toBe(true);
  });
});
