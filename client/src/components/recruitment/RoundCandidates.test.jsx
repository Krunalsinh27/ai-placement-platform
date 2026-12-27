import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import RoundCandidates from './RoundCandidates';

const p = (over = {}) => ({
  _id: 'p1',
  attendance: 'pending',
  result: 'pending',
  score: '',
  feedback: '',
  student: { enrollmentNo: 'EN1', branch: 'CSE', cgpa: 8, user: { name: 'Asha' } },
  ...over,
});
const noop = () => {};
const props = { selectedIds: [], onToggleOne: noop, onToggleAll: noop, onAttendance: noop, onResult: noop, onField: noop, onMoveBatch: noop };

describe('RoundCandidates', () => {
  it('shows plain choices and no batch requirement', () => {
    const html = renderToString(<RoundCandidates {...props} participants={[p()]} />);
    expect(html).toContain('Came');
    expect(html).toContain("Didn&#x27;t come");
    expect(html).toContain('Pass');
    expect(html).toContain('Waiting');
    expect(html).not.toContain('Slot required');
  });
  it('fills attendance by itself for platform tests', () => {
    const html = renderToString(<RoundCandidates {...props} autoAttendance participants={[p({ attendance: 'present' })]} />);
    expect(html).toContain('Took the test');
    expect(html).not.toContain('Came<');
  });
  it('disables the result for a candidate who did not come', () => {
    const html = renderToString(<RoundCandidates {...props} participants={[p({ attendance: 'absent', result: 'rejected' })]} />);
    expect(html).toContain("Didn&#x27;t come");
    expect(html).toContain('disabled');
  });
  it('says so when nothing matches', () => {
    expect(renderToString(<RoundCandidates {...props} participants={[]} />)).toContain('No candidates match');
  });
});
