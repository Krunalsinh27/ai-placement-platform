import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ActiveDrives from './ActiveDrives';
import { groupDrives } from '../../utils/recruiterDrives';

const now = new Date('2026-12-27T06:00:00Z').getTime();
const day = 86400000;
const render = (drives) => renderToString(<MemoryRouter><ActiveDrives groups={groupDrives(drives, now)} now={now} /></MemoryRouter>);

describe('ActiveDrives', () => {
  it('shows an empty state when only finished drives exist', () => {
    const html = render([{ _id: 'x', role: 'Old', status: 'closed', driveDate: new Date(now - 40 * day).toISOString() }]);
    expect(html).toContain('No active drives right now');
    expect(html).not.toContain('Old');
  });
  it('lists drives needing action with a pipeline link and the closing time', () => {
    const html = render([{ _id: 'd1', role: 'Backend developer', packageLpa: 3, audience: 'all_students', status: 'open', moderation: { status: 'live' }, lastDateToApply: new Date(now + 2 * day).toISOString() }]);
    expect(html).toContain('Backend developer');
    expect(html).toContain('Applications open');
    expect(html).toContain('Open to all colleges');
    expect(html).toContain('/recruiter/drives/d1/pipeline');
    expect(html).toContain('closes in 2 days');
  });
  it('drives in review have no pipeline link', () => {
    const html = render([{ _id: 'd2', role: 'Analyst', packageLpa: 6, audience: 'all_students', moderation: { status: 'held' } }]);
    expect(html).toContain('In review');
    expect(html).not.toContain('/recruiter/drives/d2/pipeline');
  });
});
