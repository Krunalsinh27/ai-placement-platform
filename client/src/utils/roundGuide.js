/**
 * Turns a round into three plain steps: Set up -> Run -> Publish.
 * Uses saved server data only, so unsaved edits never count as "done".
 */
const INTERVIEW_TYPES = ['technical', 'hr', 'group_discussion'];

export function roundSetupGaps(round, questionCount = 0) {
  const gaps = [];
  if (!round.date) gaps.push('date');
  const delivery = round.deliveryMode || (round.mode === 'online' ? 'online_external' : round.mode === 'offline' ? 'offline_campus' : '');
  if (!delivery) gaps.push('how it is held (online or on campus)');
  if ((delivery === 'offline_campus' || delivery === 'online_external') && !round.venueOrLink) {
    gaps.push(delivery === 'offline_campus' ? 'venue' : 'meeting link');
  }
  if (delivery === 'platform_test') {
    if (!round.testWindowStart || !round.testWindowEnd) gaps.push('test time window');
    if (!(questionCount > 0)) gaps.push('questions');
    else if (!round.isAssessmentPublished) gaps.push('test published to students');
  }
  return gaps;
}

export function roundResultCounts(participants = []) {
  const total = participants.length;
  const count = (key, value) => participants.filter((p) => (p[key] || 'pending') === value).length;
  const cleared = count('result', 'cleared');
  const rejected = count('result', 'rejected');
  return {
    total,
    present: count('attendance', 'present'),
    cleared,
    rejected,
    recorded: cleared + rejected,
    pending: total - cleared - rejected,
  };
}

export function getRoundGuide({ round, participants, questionCount = 0, slotCount = null } = {}) {
  if (!round) return null;
  const published = Boolean(round.resultsPublished) || round.status === 'completed';
  const gaps = published ? [] : roundSetupGaps(round, questionCount);
  const c = roundResultCounts(participants || round.participants || []);
  const interview = INTERVIEW_TYPES.includes(round.type);

  // An interview round also needs interviewers and time slots (slotCount is null until loaded)
  const needsSchedule = !published && interview && slotCount === 0 && c.total > 0;
  const setupDone = published || (gaps.length === 0 && !needsSchedule);
  const runDone = published || (c.total > 0 && c.pending === 0);

  const steps = [
    {
      key: 'setup',
      label: 'Set up',
      done: setupDone,
      text: setupDone
        ? 'Date, mode and details are ready.'
        : gaps.length > 0
        ? `Still needed: ${gaps.join(', ')}.`
        : 'Choose who interviews and when. Each candidate then gets a time slot.',
      action: setupDone ? null : gaps.length > 0 ? 'settings' : 'interviews',
      actionLabel: gaps.length > 0 ? 'Edit round details' : 'Set up interviews',
    },
    {
      key: 'run',
      label: 'Run',
      done: runDone,
      text:
        c.total === 0
          ? 'No candidates in this round yet.'
          : runDone
          ? `All ${c.total} results are recorded (${c.cleared} cleared, ${c.rejected} not selected).`
          : `${c.recorded} of ${c.total} results recorded. ${c.pending} still pending.${
              round.deliveryMode === 'platform_test'
                ? ' Who came and who missed the test is filled in automatically.'
                : ''
            }`,
      action: runDone || c.total === 0 ? null : 'work',
      actionLabel: interview ? 'Record results' : 'Go to candidates',
      interview,
    },
    {
      key: 'publish',
      label: 'Publish',
      done: published,
      text: published
        ? 'Results are published. Cleared candidates moved on.'
        : runDone
        ? `${c.cleared} cleared candidate${c.cleared === 1 ? '' : 's'} will move to the next step. ${c.rejected} will be told they were not selected.`
        : c.total > 0
        ? `Record a result for every candidate first (${c.pending} left).`
        : 'Nothing to publish yet.',
      action: !published && runDone ? 'publish' : null,
      actionLabel: 'Publish results',
    },
  ];

  // the first step that is not done is the one to work on
  const currentIdx = steps.findIndex((s) => !s.done);
  steps.forEach((s, i) => {
    s.state = s.done ? 'done' : i === currentIdx ? 'current' : 'todo';
  });
  return { steps, currentKey: currentIdx === -1 ? null : steps[currentIdx].key, counts: c, published };
}
