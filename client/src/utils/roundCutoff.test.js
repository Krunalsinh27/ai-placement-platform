import { describe, it, expect } from 'vitest';
import { cutoffMode, initialCutoffInput, cutoffMarks, previewCutoff, cutoffPayload } from './roundCutoff';

const test = cutoffMode({ deliveryMode: 'platform_test', totalMarks: 4 });
const plain = cutoffMode({ deliveryMode: 'offline_campus' });

describe('cutoffMode', () => {
  it('uses percentages only for on-platform tests with marks', () => {
    expect(test).toEqual({ isPercent: true, total: 4 });
    expect(plain.isPercent).toBe(false);
    expect(cutoffMode({ deliveryMode: 'platform_test' }, { totalMarks: 10 }).total).toBe(10);
    expect(cutoffMode({ deliveryMode: 'platform_test' }).isPercent).toBe(false);
  });
});

describe('initialCutoffInput', () => {
  it('treats a test pass mark as a percentage and defaults to 50', () => {
    expect(initialCutoffInput({ cutoffScore: 60 }, test)).toBe('60');
    expect(initialCutoffInput({ cutoffScore: null }, test)).toBe('50');
    expect(initialCutoffInput({ cutoffScore: 400 }, test)).toBe('50');
  });
  it('keeps saved marks for other rounds', () => {
    expect(initialCutoffInput({ cutoffScore: 65 }, plain)).toBe('65');
    expect(initialCutoffInput({}, plain)).toBe('');
  });
});

describe('previewCutoff', () => {
  it('passes a student who scored 4 out of 4 at a 50 percent mark', () => {
    const r = previewCutoff([{ score: 4, attendance: 'present' }, { score: 1, attendance: 'present' }, { score: null }], '50', test);
    expect(r).toEqual({ cleared: 1, rejected: 2, marks: 2 });
  });
  it('rejects absent students and bad input', () => {
    expect(previewCutoff([{ score: 9, attendance: 'absent' }], '5', plain).rejected).toBe(1);
    expect(previewCutoff([], '120', test)).toBeNull();
    expect(cutoffMarks('', plain)).toBeNull();
  });
});

describe('cutoffPayload', () => {
  it('sends the right field', () => {
    expect(cutoffPayload('50', test)).toEqual({ cutoffPercent: 50 });
    expect(cutoffPayload('65', plain)).toEqual({ cutoffScore: 65 });
  });
});
