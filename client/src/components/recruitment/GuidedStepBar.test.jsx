import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import GuidedStepBar from './GuidedStepBar';
import { getDriveStage } from '../../utils/driveStages';

const open = { audience: 'all_students', applicationsClosed: false };

describe('GuidedStepBar', () => {
  it('renders nothing without a stage', () => {
    expect(renderToString(<GuidedStepBar stage={null} />)).toBe('');
  });
  it('shows steps and the close button for an open drive with applicants', () => {
    const html = renderToString(<GuidedStepBar stage={getDriveStage({ drive: open, metrics: { totalApplied: 1, validApplicants: 1 } })} />);
    expect(html).toContain('Applications');
    expect(html).toContain('Rounds');
    expect(html).toContain('Offers');
    expect(html).toContain('Close applications and start Round 1');
    expect(html).toContain('aria-current="step"');
  });
  it('has no button when there is nothing to do yet', () => {
    const html = renderToString(<GuidedStepBar stage={getDriveStage({ drive: open, metrics: {} })} />);
    expect(html).not.toContain('<button');
    expect(html).toContain('Waiting for the first applicant');
  });
  it('tells campus recruiters the TPO closes applications', () => {
    const html = renderToString(<GuidedStepBar stage={getDriveStage({ drive: { audience: 'colleges' }, metrics: { totalApplied: 3 } })} />);
    expect(html).toContain('College TPO');
    expect(html).not.toContain('<button');
  });
});
