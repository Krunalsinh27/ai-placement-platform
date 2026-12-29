import { describe, it, expect } from 'vitest';
import { buildPanelPayloads, estimateSchedule, describeDuration, validateInterviewSetup } from './interviewSetup';

describe('buildPanelPayloads', () => {
  it('makes one numbered panel per named interviewer and skips blanks', () => {
    const out = buildPanelPayloads(
      [{ name: ' Asha ', email: 'a@x.com' }, { name: '', email: '' }, { name: 'Ravi', email: '' }],
      { venueOrLink: ' https://meet.example/x ', existingCount: 1 }
    );
    expect(out.map((p) => p.name)).toEqual(['Panel 2', 'Panel 3']);
    expect(out[0]).toMatchObject({ venueOrLink: 'https://meet.example/x', capacity: 1, interviewers: [{ name: 'Asha', email: 'a@x.com' }] });
    expect(out[1].interviewers[0]).toEqual({ name: 'Ravi', email: '' });
  });
  it('returns nothing for empty rows', () => {
    expect(buildPanelPayloads([{ name: '  ', email: '' }])).toEqual([]);
  });
});

describe('estimateSchedule', () => {
  it('splits candidates across interviewers', () => {
    const e = estimateSchedule({ candidates: 12, panelCount: 2, minutes: 30, startTime: '2026-12-30T10:00' });
    expect(e).toEqual({ perPanel: 6, totalMinutes: 180, endLabel: '13:00', nextDay: false });
  });
  it('rounds up and counts breaks between interviews', () => {
    const e = estimateSchedule({ candidates: 5, panelCount: 2, minutes: 20, breakMinutes: 10, startTime: '2026-12-30T09:30' });
    expect(e.perPanel).toBe(3);
    expect(e.totalMinutes).toBe(80);
    expect(e.endLabel).toBe('10:50');
  });
  it('warns when it runs past midnight', () => {
    expect(estimateSchedule({ candidates: 10, panelCount: 1, minutes: 60, startTime: '2026-12-30T20:00' }).nextDay).toBe(true);
  });
  it('is null until inputs make sense', () => {
    expect(estimateSchedule({ candidates: 0, panelCount: 1, minutes: 30 })).toBeNull();
    expect(estimateSchedule({ candidates: 4, panelCount: 0, minutes: 30 })).toBeNull();
  });
  it('describes durations', () => {
    expect(describeDuration(45)).toBe('45 min');
    expect(describeDuration(120)).toBe('2 h');
    expect(describeDuration(150)).toBe('2 h 30 min');
  });
});

describe('validateInterviewSetup', () => {
  const ok = { interviewers: [{ name: 'Asha', email: '' }], startTime: '2026-12-30T10:00', minutes: 30 };
  it('accepts a complete form', () => {
    expect(validateInterviewSetup(ok, 0, 5)).toEqual({});
  });
  it('needs an interviewer unless panels already exist', () => {
    const f = { ...ok, interviewers: [{ name: '', email: '' }] };
    expect(validateInterviewSetup(f, 0, 5).interviewers).toBeTruthy();
    expect(validateInterviewSetup(f, 2, 5).interviewers).toBeUndefined();
  });
  it('checks email, start time, minutes and candidates', () => {
    expect(validateInterviewSetup({ ...ok, interviewers: [{ name: 'A', email: 'nope' }] }, 0, 5).interviewers).toMatch(/email/);
    expect(validateInterviewSetup({ ...ok, startTime: '' }, 0, 5).startTime).toBeTruthy();
    expect(validateInterviewSetup({ ...ok, minutes: 2 }, 0, 5).minutes).toBeTruthy();
    expect(validateInterviewSetup(ok, 0, 0).candidates).toBeTruthy();
  });
});
