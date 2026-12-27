/**
 * Pass mark helpers for "pass everyone above a score".
 * On-platform tests are marked out of a fixed total, so the pass mark is a percentage there.
 */
export function cutoffMode(round, questionStats = {}) {
  const total = Number(round?.totalMarks) || Number(questionStats?.totalMarks) || 0;
  const isPercent = round?.deliveryMode === 'platform_test' && total > 0;
  return { isPercent, total };
}

// Starting value for the input. A test's saved pass mark is already a percentage; default to 50 %.
export function initialCutoffInput(round, mode) {
  const saved = round?.cutoffScore;
  const has = saved !== null && saved !== undefined && saved !== '';
  if (mode.isPercent) return has && saved >= 0 && saved <= 100 ? String(saved) : '50';
  return has ? String(saved) : '';
}

export function cutoffMarks(input, mode) {
  const n = Number(input);
  if (input === '' || Number.isNaN(n) || n < 0) return null;
  if (mode.isPercent) return n > 100 ? null : Math.round(((mode.total * n) / 100) * 100) / 100;
  return n;
}

// How many would pass and fail, using the scores already on the page.
export function previewCutoff(participants, input, mode) {
  const marks = cutoffMarks(input, mode);
  if (marks === null) return null;
  let cleared = 0;
  let rejected = 0;
  participants.forEach((p) => {
    const hasScore = p.score !== null && p.score !== undefined && p.score !== '';
    if (p.attendance !== 'absent' && hasScore && Number(p.score) >= marks) cleared += 1;
    else rejected += 1;
  });
  return { cleared, rejected, marks };
}

export function cutoffPayload(input, mode) {
  return mode.isPercent ? { cutoffPercent: Number(input) } : { cutoffScore: Number(input) };
}
