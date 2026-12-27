/**
 * Plain-language helpers for the simple candidate list on a round.
 * Each helper returns a new participant object and never touches the server.
 */

// "Came" / "Didn't come". Not coming means the candidate cannot go on, so they are marked not selected.
export function applyAttendance(p, value) {
  if (value === 'absent') return { ...p, attendance: 'absent', result: 'rejected' };
  if (value === 'present') {
    // Undo the automatic rejection that came from "didn't come".
    const wasAbsent = p.attendance === 'absent';
    return { ...p, attendance: 'present', result: wasAbsent ? 'pending' : p.result };
  }
  return { ...p, attendance: 'pending' };
}

// "Pass" / "Reject". Passing someone clearly means they came.
export function applyResult(p, value) {
  if (value === 'cleared') {
    return { ...p, result: 'cleared', attendance: 'present' };
  }
  if (value === 'rejected') return { ...p, result: 'rejected' };
  return { ...p, result: 'pending' };
}

// One short line telling the recruiter where this candidate stands.
export function candidateStatus(p) {
  if (p.attendance === 'absent') return { tone: 'rose', label: "Didn't come" };
  if (p.result === 'cleared') return { tone: 'emerald', label: 'Passed' };
  if (p.result === 'rejected') return { tone: 'slate', label: 'Not selected' };
  if (p.attendance === 'present') return { tone: 'sky', label: 'Came, result needed' };
  return { tone: 'amber', label: 'Waiting' };
}

export const RESULT_FILTERS = [
  { value: 'all', label: 'Everyone' },
  { value: 'pending', label: 'Needs a result' },
  { value: 'cleared', label: 'Passed' },
  { value: 'rejected', label: 'Not selected' },
];
