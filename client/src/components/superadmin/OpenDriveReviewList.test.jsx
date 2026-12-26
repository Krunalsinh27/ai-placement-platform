import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import OpenDriveReviewList from './OpenDriveReviewList';
import { reasonLabels, isRoutineOnly } from '../../utils/openDriveReview';

const drive = (over = {}) => ({
  _id: 'd1', role: 'Backend Engineer', packageLpa: 12, location: 'Remote',
  lastDateToApply: '2027-01-20T10:00:00Z', company: { name: 'Acme', verified: true },
  moderation: { reasons: ['first_open_drive'] }, reports: [], reportCount: 0, ...over,
});

describe('open drive review', () => {
  it('turns reason codes into plain language', () => {
    expect(reasonLabels(['fee_wording', 'high_volume'])).toEqual(['Mentions a fee or deposit', 'Many open drives in one day']);
    expect(reasonLabels(['mystery'])).toEqual(['mystery']);
    expect(isRoutineOnly(['first_open_drive'])).toBe(true);
    expect(isRoutineOnly(['first_open_drive', 'fee_wording'])).toBe(false);
    expect(isRoutineOnly([])).toBe(false);
  });

  it('shows an empty state', () => {
    expect(renderToString(<OpenDriveReviewList drives={[]} />)).toContain('Nothing to review');
  });

  it('lists a drive with reasons and Approve / Reject', () => {
    const html = renderToString(<OpenDriveReviewList drives={[drive()]} />);
    expect(html).toContain('Acme');
    expect(html).toContain('Backend Engineer');
    expect(html).toContain("Company&#x27;s first open drive");
    expect(html).toContain('Approve');
    expect(html).toContain('Reject');
  });

  it('shows report counts, the reporters\' words and a not-verified warning', () => {
    const html = renderToString(<OpenDriveReviewList drives={[drive({
      company: { name: 'Shady', verified: false },
      moderation: { reasons: ['reported'] }, reportCount: 3,
      reports: [{ reason: 'Asked me to pay 2000' }],
    })]} />);
    expect(html).toContain('3 reports');
    expect(html).toContain('Asked me to pay 2000');
    expect(html).toContain('Company not verified');
  });
});
