import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import RoundGuide from './RoundGuide';
import { getRoundGuide } from '../../utils/roundGuide';

const round = { type: 'technical', date: '2027-01-05', deliveryMode: 'online_external', venueOrLink: 'x' };

describe('RoundGuide', () => {
  it('renders nothing without a guide', () => expect(renderToString(<RoundGuide guide={null} />)).toBe(''));

  it('shows the three steps and one button on the current step', () => {
    const guide = getRoundGuide({ round, participants: [{ attendance: 'present', result: 'pending' }] });
    const html = renderToString(<RoundGuide guide={guide} />);
    ['Set up', 'Run', 'Publish'].forEach((l) => expect(html).toContain(l));
    expect(html).toContain('0 of 1 results recorded');
    expect(html).toContain('Record results');
    expect(html).toContain('aria-current="step"');
    expect(html).not.toContain('Publish results <'); // publish is not offered yet
  });

  it('offers Publish once every result is recorded', () => {
    const guide = getRoundGuide({ round, participants: [{ attendance: 'present', result: 'cleared' }] });
    expect(renderToString(<RoundGuide guide={guide} />)).toContain('Publish results');
  });

  it('shows no buttons once published', () => {
    const guide = getRoundGuide({ round: { ...round, resultsPublished: true }, participants: [{ result: 'cleared' }] });
    expect(renderToString(<RoundGuide guide={guide} />)).not.toContain('<button');
  });
});
