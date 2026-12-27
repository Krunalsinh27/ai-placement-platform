import { describe, it, expect } from 'vitest';
import { getDriveStage, currentRoundIndex, collegeLine } from './driveStages';

const open = { audience: 'all_students', applicationsClosed: false };
const campus = { audience: 'colleges', applicationsClosed: false, college: { name: 'Nirmaan' } };
const rd = (status, name = 'R') => ({ status, name });

describe('getDriveStage', () => {
  it('returns null without a drive', () => expect(getDriveStage({})).toBeNull());

  it('open drive collecting applications: recruiter can close once someone applied', () => {
    const s = getDriveStage({ drive: open, metrics: { totalApplied: 1, validApplicants: 1 } });
    expect(s.key).toBe('applications');
    expect(s.steps.map((x) => x.state)).toEqual(['current', 'todo', 'todo']);
    expect(s.next.action).toBe('close');
    expect(s.next.actor).toBe('You');
    expect(s.next.text).toContain('1 candidate has applied');
  });

  it('cannot close with nobody verified', () => {
    const s = getDriveStage({ drive: open, metrics: { totalApplied: 0, validApplicants: 0 } });
    expect(s.next.action).toBeNull();
    expect(s.next.hint).toMatch(/first applicant/);
  });

  it('campus drive: the TPO closes, recruiter gets no button', () => {
    const s = getDriveStage({ drive: campus, metrics: { totalApplied: 12, validApplicants: 12 } });
    expect(s.next.actor).toBe('College TPO');
    expect(s.next.action).toBeNull();
    expect(s.next.text).toContain('12 candidates have applied');
  });

  it('after closing, points at the first unfinished round', () => {
    const s = getDriveStage({
      drive: { ...open, applicationsClosed: true },
      rounds: [rd('completed', 'Round 1'), rd('scheduled', 'Round 2'), rd('scheduled', 'Round 3')],
    });
    expect(s.key).toBe('rounds');
    expect(s.steps.map((x) => x.state)).toEqual(['done', 'current', 'todo']);
    expect(s.next.title).toBe('Run Round 2');
    expect(s.next.roundIndex).toBe(1);
    expect(s.next.action).toBe('openRound');
  });

  it('moves to offers when every round is finished', () => {
    const s = getDriveStage({ drive: { ...open, applicationsClosed: true }, rounds: [rd('completed'), rd('completed')] });
    expect(s.key).toBe('offers');
    expect(s.next.title).toBe('Extend offers');
  });

  it('shows offer counts once offers are out', () => {
    const s = getDriveStage({
      drive: { ...open, applicationsClosed: true },
      metrics: { totalOffers: 2, acceptedOffers: 1 },
      rounds: [rd('completed'), rd('ongoing')],
    });
    expect(s.key).toBe('offers');
    expect(s.next.text).toBe('2 offers extended, 1 accepted so far.');
    expect(s.steps.map((x) => x.state)).toEqual(['done', 'done', 'current']);
  });
});

describe('helpers', () => {
  it('currentRoundIndex skips completed and cancelled rounds', () => {
    expect(currentRoundIndex([rd('completed'), rd('cancelled'), rd('live')])).toBe(2);
    expect(currentRoundIndex([rd('completed')])).toBeNull();
    expect(currentRoundIndex([])).toBeNull();
  });
  it('collegeLine never shows a blank for open drives', () => {
    expect(collegeLine(open)).toBe('Open to all colleges');
    expect(collegeLine(campus)).toBe('Nirmaan');
    expect(collegeLine({})).toBe('Not set');
  });
});
