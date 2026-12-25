/**
 * Round progress summary for a student's application.
 *
 * Pure function (no database access) so the list endpoint can compute it from
 * two batched queries and tests can run without MongoDB.
 *
 * Each step is one of:
 *   done    - the student cleared this round
 *   fail    - the student was eliminated in this round
 *   current - the student is enrolled in this round and no result is out yet
 *   todo    - not reached (not enrolled yet, or after an elimination)
 */

/**
 * @param {Array<{_id: any, order: number, name: string}>} rounds  rounds of the drive
 * @param {Map<string,string>|Object} resultByRound  roundId -> 'pending'|'cleared'|'rejected'
 *        (a round with no entry means the student is not enrolled in it)
 */
const summarizeRounds = (rounds, resultByRound) => {
  const list = [...(rounds || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
  const lookup = (id) => {
    const key = String(id);
    if (resultByRound instanceof Map) return resultByRound.get(key);
    return resultByRound ? resultByRound[key] : undefined;
  };

  const steps = [];
  let eliminated = false;
  let currentIndex = -1;
  let failIndex = -1;
  let cleared = 0;

  list.forEach((round, i) => {
    const result = lookup(round._id);
    if (eliminated) {
      steps.push('todo');
      return;
    }
    if (result === 'cleared') {
      steps.push('done');
      cleared += 1;
    } else if (result === 'rejected') {
      steps.push('fail');
      eliminated = true;
      failIndex = i;
    } else if (result === 'pending' && currentIndex === -1) {
      steps.push('current');
      currentIndex = i;
    } else {
      steps.push('todo');
    }
  });

  const total = list.length;
  let state = 'not_started';
  if (eliminated) state = 'eliminated';
  else if (total > 0 && cleared === total) state = 'completed';
  else if (currentIndex !== -1) state = 'in_progress';
  else if (cleared > 0) state = 'waiting';

  const named = (i) => (i >= 0 && list[i] ? { order: list[i].order, name: list[i].name } : null);

  return {
    total,
    cleared,
    state,
    steps,
    current: named(currentIndex),
    failedAt: named(failIndex),
  };
};

module.exports = { summarizeRounds };
