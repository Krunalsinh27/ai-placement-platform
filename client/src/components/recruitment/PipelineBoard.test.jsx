import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import PipelineBoard from './PipelineBoard';

const data = {
  applications: [{ _id: 'a1', student: { user: { name: 'Asha' }, branch: 'CSE', cgpa: 8.2 } }],
  rounds: [
    {
      _id: 'r1', order: 1, name: 'Aptitude', type: 'aptitude',
      participants: [{ _id: 'p1', student: { user: { name: 'Meera' }, branch: 'IT', cgpa: 9 }, result: 'cleared', score: 88 }],
    },
  ],
  metrics: { totalOffers: 1, acceptedOffers: 0 },
};

describe('PipelineBoard', () => {
  it('renders every stage with candidates, results and jump buttons', () => {
    const html = renderToString(<PipelineBoard driveData={data} onOpenRound={() => {}} onOpenOffers={() => {}} />);
    expect(html).toContain('Applied');
    expect(html).toContain('Aptitude');
    expect(html).toContain('Offers');
    expect(html).toContain('Asha');
    expect(html).toContain('Meera');
    expect(html).toContain('IT · CGPA 9');
    expect(html).toContain('Cleared');
    expect(html).toContain('1 cleared');
    expect(html).toContain('Open round');
    expect(html).toContain('Open offers');
  });

  it('shows a friendly line for an empty round', () => {
    const empty = { ...data, rounds: [{ _id: 'r9', order: 2, name: 'HR', type: 'hr', participants: [] }] };
    const html = renderToString(<PipelineBoard driveData={empty} onOpenRound={() => {}} onOpenOffers={() => {}} />);
    expect(html).toContain('No candidates here yet.');
  });
});
