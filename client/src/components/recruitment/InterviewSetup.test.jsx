import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import InterviewSetup from './InterviewSetup';

const base = { candidateCount: 12, defaultStart: '2026-12-30T10:00', onClose: () => {}, onSubmit: () => {} };

describe('InterviewSetup', () => {
  it('asks the three plain questions', () => {
    const html = renderToString(<InterviewSetup {...base} />).replace(/<!-- -->/g, '');
    expect(html).toContain('1. Who will interview?');
    expect(html).toContain('2. Where?');
    expect(html).toContain('3. When?');
    expect(html).toContain('12 candidates');
    expect(html).toContain('Create interview schedule');
  });
  it('hides the break option until asked for', () => {
    const html = renderToString(<InterviewSetup {...base} />);
    expect(html).toContain('Need a break between interviews?');
    expect(html).not.toContain('Break (minutes)');
  });
  it('lists panels that already exist', () => {
    const html = renderToString(
      <InterviewSetup {...base} existingPanels={[{ name: 'Panel 1', interviewers: [{ name: 'Asha' }] }]} />
    );
    expect(html).toContain('Already added');
    expect(html).toContain('Asha');
  });
});
