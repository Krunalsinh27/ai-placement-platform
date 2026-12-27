/**
 * Works out where a drive is in its life and what the recruiter should do next.
 * Pure functions: no API calls, easy to test.
 *
 * Steps: Applications -> Rounds -> Offers
 */
export const STAGE_STEPS = [
  { key: 'applications', label: 'Applications' },
  { key: 'rounds', label: 'Rounds' },
  { key: 'offers', label: 'Offers' },
];

const isOpenDrive = (drive) => drive?.audience === 'all_students';

export function currentRoundIndex(rounds = []) {
  const idx = rounds.findIndex((r) => r.status !== 'completed' && r.status !== 'cancelled');
  return idx === -1 ? null : idx;
}

export function getDriveStage({ drive, metrics = {}, rounds = [] } = {}) {
  if (!drive) return null;
  const applied = metrics.totalApplied || 0;
  const verified = metrics.validApplicants || 0;
  const offers = metrics.totalOffers || 0;
  const accepted = metrics.acceptedOffers || 0;
  const open = isOpenDrive(drive);

  let key;
  if (!drive.applicationsClosed) key = 'applications';
  else if (offers > 0) key = 'offers';
  else if (rounds.length > 0 && currentRoundIndex(rounds) === null) key = 'offers';
  else key = 'rounds';

  const at = STAGE_STEPS.findIndex((s) => s.key === key);
  const steps = STAGE_STEPS.map((s, i) => ({
    ...s,
    state: i < at ? 'done' : i === at ? 'current' : 'todo',
  }));

  let next;
  if (key === 'applications') {
    const plural = applied === 1 ? 'candidate has' : 'candidates have';
    next = open
      ? {
          actor: 'You',
          title: 'Collect applications',
          text: `${applied} ${plural} applied. Applications close on their own at the deadline, or you can close them now and start Round 1.`,
          action: verified > 0 ? 'close' : null,
          actionLabel: 'Close applications and start Round 1',
          hint: verified > 0 ? null : 'Waiting for the first applicant.',
        }
      : {
          actor: 'College TPO',
          title: 'Collect applications',
          text: `${applied} ${plural} applied. The college TPO closes applications, or they close on their own at the deadline. Round 1 then starts automatically.`,
          action: null,
        };
  } else if (key === 'rounds') {
    const idx = currentRoundIndex(rounds);
    const round = rounds[idx] ?? rounds[0];
    next = {
      actor: 'You',
      title: round ? `Run ${round.name}` : 'Set up your rounds',
      text: round
        ? 'Set the date, mark who attended, record results, then publish them. Selected candidates move on to the next round.'
        : 'Rounds appear here once applications are closed.',
      action: round ? 'openRound' : null,
      actionLabel: round ? 'Open this round' : '',
      roundIndex: round ? idx ?? 0 : null,
    };
  } else {
    next = {
      actor: 'You',
      title: offers > 0 ? 'Offers sent' : 'Extend offers',
      text:
        offers > 0
          ? `${offers} offer${offers === 1 ? '' : 's'} extended, ${accepted} accepted so far.`
          : 'All rounds are finished. Choose the selected candidates and send their offers.',
      action: 'offers',
      actionLabel: offers > 0 ? 'View offers' : 'Go to offers',
    };
  }

  return { key, steps, next, isOpenDrive: open };
}

/** Wording for the "College" line in the drive header. */
export function collegeLine(drive) {
  if (isOpenDrive(drive)) return 'Open to all colleges';
  return drive?.college?.name || 'Not set';
}
