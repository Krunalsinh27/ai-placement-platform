import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ProgressDots from './ProgressDots';
import ApplicationRow from './ApplicationRow';
import ApplicationPanel from './ApplicationPanel';

const row = {
  _id: 'a1',
  status: 'interview',
  appliedOn: '2026-12-14T05:00:00Z',
  drive: { role: 'Full-Stack Engineer', location: 'Bengaluru', packageLpa: 28, company: { name: 'Stripe India' } },
  roundSummary: {
    total: 3, cleared: 1, state: 'in_progress', steps: ['done', 'current', 'todo'],
    current: { order: 2, name: 'Technical Interview' }, failedAt: null,
  },
};

describe('tracker components', () => {
  it('renders progress dots with an accessible label', () => {
    const html = renderToString(<ProgressDots steps={['done', 'fail', 'todo']} />);
    expect(html).toContain('1 of 3 rounds cleared');
  });

  it('collapses very long pipelines into a bar', () => {
    const html = renderToString(<ProgressDots steps={Array(10).fill('done')} />);
    expect(html).toContain('10 of 10 rounds cleared');
    expect(html).not.toContain('border-slate-300');
  });

  it('renders nothing for a drive with no rounds', () => {
    expect(renderToString(<ProgressDots steps={[]} />)).toBe('');
  });

  it('renders a row with company, status, package and progress note', () => {
    const html = renderToString(<ApplicationRow app={row} selected onSelect={() => {}} />);
    expect(html).toContain('Stripe India');
    expect(html).toContain('Interview round');
    expect(html).toContain('28 LPA');
    expect(html).toContain('Round 2 of 3 · Technical Interview');
    expect(html).toContain('aria-pressed="true"');
  });

  it('renders the panel with next step, timeline and offer actions', () => {
    const timelineData = {
      application: { appliedOn: row.appliedOn },
      rounds: [
        { roundId: 'r1', order: 1, name: 'Resume Screening', type: 'resume_screening', result: 'cleared', isEnrolled: true },
        { roundId: 'r2', order: 2, name: 'Technical Interview', type: 'technical_interview', result: 'pending', isEnrolled: true },
        { roundId: 'r3', order: 3, name: 'HR Round', type: 'hr_interview', result: 'pending', isEnrolled: false },
      ],
      offer: null,
    };
    const html = renderToString(
      <MemoryRouter>
        <ApplicationPanel app={row} timelineData={timelineData} loading={false} slots={[]} onOfferResponse={() => {}} />
      </MemoryRouter>
    );
    expect(html).toContain('Next step');
    expect(html).toContain('Technical Interview');
    expect(html).toContain('Application submitted');
    expect(html).toContain('HR Round');
    expect(html).not.toContain('Accept offer');

    const withOffer = renderToString(
      <MemoryRouter>
        <ApplicationPanel
          app={row}
          timelineData={{ ...timelineData, offer: { _id: 'o1', status: 'offered', role: 'SDE', packageLpa: 28, expiryDate: '2026-12-31T00:00:00Z' } }}
          loading={false}
          slots={[]}
          onOfferResponse={() => {}}
        />
      </MemoryRouter>
    );
    expect(withOffer).toContain('Accept offer');
    expect(withOffer).toContain('Decline');
  });

  it('shows a spinner while the timeline loads', () => {
    const html = renderToString(
      <MemoryRouter>
        <ApplicationPanel app={row} timelineData={null} loading slots={[]} onOfferResponse={() => {}} />
      </MemoryRouter>
    );
    expect(html).toContain('Loading your progress');
  });
});
