import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import DriveRow from './DriveRow';

const now = new Date('2026-12-25T10:00:00Z').getTime();
const base = {
  _id: 'd1',
  role: 'Software Engineer',
  location: 'Bengaluru',
  packageLpa: 28,
  minCgpa: 7.5,
  maxBacklogs: 0,
  allowedBranches: ['CSE'],
  lastDateToApply: new Date(now + 2 * 86400e3 - 3600e3).toISOString(),
  company: { name: 'Stripe India', industry: 'Fintech' },
  match: { score: 92, missingSkills: ['Redis'] },
  whyRecommended: 'Strong React and Node.js fit.',
};
const render = (over = {}, props = {}) =>
  renderToString(<DriveRow drive={{ ...base, ...over }} applied={false} applying={false} onApply={() => {}} onBridgeGap={() => {}} now={now} {...props} />);

describe('DriveRow', () => {
  it('shows the key facts and an Apply button', () => {
    const html = render();
    expect(html).toContain('Stripe India');
    expect(html).toContain('28 LPA');
    expect(html).toContain('92% match');
    expect(html).toContain('2d left');
    expect(html).toContain('Apply now');
    expect(html).toContain('CGPA 7.5+ · no backlogs · CSE');
    expect(html).toContain('Strong React and Node.js fit.');
    expect(html).toContain('Redis');
  });
  it('shows Applied instead of the button', () => {
    const html = render({}, { applied: true });
    expect(html).toContain('Applied');
    expect(html).not.toContain('Apply now');
  });
  it('shows Closed and hides the deadline tag when applications are closed', () => {
    const html = render({ applicationsClosed: true });
    expect(html).toContain('Closed');
    expect(html).not.toContain('d left');
    expect(html).not.toContain('Apply now');
  });
  it('copes with a drive that has no match data', () => {
    const html = render({ match: undefined, whyRecommended: undefined });
    expect(html).not.toContain('% match');
    expect(html).toContain('Apply now');
  });

  it('tags open (all-colleges) drives and leaves campus drives untagged', () => {
    expect(render({ audience: 'all_students' })).toContain('Open to all colleges');
    expect(render({ audience: 'colleges' })).not.toContain('Open to all colleges');
    expect(render()).not.toContain('Open to all colleges');
  });

  it('offers Report only on open drives and only when a handler is given', () => {
    const open = { audience: 'all_students' };
    expect(render(open, { onReport: () => {} })).toContain('Report this drive');
    expect(render({ audience: 'colleges' }, { onReport: () => {} })).not.toContain('Report this drive');
    expect(render(open)).not.toContain('Report this drive');
  });
});
