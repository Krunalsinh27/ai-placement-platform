/**
 * Works out the pass mark (in marks) for "pass everyone above a score".
 * An on-platform test is marked out of a fixed total, so recruiters can give
 * a percentage and we turn it into marks. A mark higher than the test total
 * is refused, because it would reject everybody.
 */
function resolveCutoff(body = {}, round = {}) {
  const total = Number(round.totalMarks) || 0;
  const { cutoffScore, cutoffPercent } = body;

  if (cutoffPercent !== undefined && cutoffPercent !== null && cutoffPercent !== '') {
    const pct = Number(cutoffPercent);
    if (Number.isNaN(pct) || pct < 0 || pct > 100) {
      return { error: 'Pass mark must be a percentage between 0 and 100.' };
    }
    if (total <= 0) {
      return { error: 'This round has no total marks yet, so a percentage cannot be used. Enter marks instead.' };
    }
    return { cutoff: Math.round(((total * pct) / 100) * 100) / 100, stored: pct };
  }

  const num = Number(cutoffScore);
  if (cutoffScore === undefined || cutoffScore === null || cutoffScore === '' || Number.isNaN(num) || num < 0) {
    return { error: 'A valid non-negative cutoff score is required' };
  }
  if (round.deliveryMode === 'platform_test' && total > 0 && num > total) {
    return { error: `Pass mark ${num} is higher than the test total of ${total} marks. Nobody could pass.` };
  }
  // A test's saved pass mark is a percentage (that is what Round Settings asks for).
  const stored = round.deliveryMode === 'platform_test' && total > 0 ? Math.round((num / total) * 10000) / 100 : num;
  return { cutoff: num, stored };
}

/**
 * Decides pass or fail for one scored candidate.
 * For on-platform tests the saved pass mark is a percentage of the total marks,
 * for every other round it is plain marks.
 */
function cutoffResult({ score, totalMarks, cutoffScore, deliveryMode }) {
  const got = Number(score) || 0;
  const total = Number(totalMarks) || 0;
  if (deliveryMode === 'platform_test' && total > 0) {
    return (got / total) * 100 >= cutoffScore ? 'cleared' : 'rejected';
  }
  return got >= cutoffScore ? 'cleared' : 'rejected';
}

module.exports = { resolveCutoff, cutoffResult };
