// Builds the columns of the recruiter "Board" overview from the
// /drives/:id/progress response. Pure, so it is easy to test.

const TYPE_LABELS = {
  aptitude: 'Aptitude test',
  technical: 'Technical',
  hr: 'HR interview',
  group_discussion: 'Group discussion',
  coding: 'Coding test',
};

const RESULT_ORDER = { pending: 0, cleared: 1, rejected: 2 };

export const typeLabel = (type) => TYPE_LABELS[type] || (type ? String(type).replace(/_/g, ' ') : 'Round');

const person = (student) => ({
  name: student?.user?.name || student?.name || 'Student',
  branch: student?.branch || '',
  cgpa: student?.cgpa ?? null,
});

const numericScore = (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));

function sortParticipants(a, b) {
  const ra = RESULT_ORDER[a.result || 'pending'] ?? 0;
  const rb = RESULT_ORDER[b.result || 'pending'] ?? 0;
  if (ra !== rb) return ra - rb;
  const sa = numericScore(a.score);
  const sb = numericScore(b.score);
  if (sa !== sb) {
    if (sa === null) return 1;
    if (sb === null) return -1;
    return sb - sa;
  }
  return person(a.student).name.localeCompare(person(b.student).name);
}

export function buildBoardColumns(driveData, limit = 5) {
  if (!driveData) return [];
  const columns = [];

  const valid = (driveData.applications || []).filter((a) => !a.isExcluded);
  const excluded = (driveData.applications || []).length - valid.length;
  columns.push({
    key: 'applied',
    kind: 'applied',
    title: 'Applied',
    subtitle: excluded > 0 ? `${excluded} excluded` : 'Verified candidates',
    count: valid.length,
    stats: null,
    cards: valid.slice(0, limit).map((a) => ({ id: a._id, ...person(a.student), result: null, score: null })),
    more: Math.max(0, valid.length - limit),
    roundIndex: null,
  });

  (driveData.rounds || []).forEach((round, index) => {
    const parts = round.participants || [];
    const cleared = parts.filter((p) => p.result === 'cleared').length;
    const rejected = parts.filter((p) => p.result === 'rejected').length;
    const sorted = [...parts].sort(sortParticipants);
    columns.push({
      key: round._id,
      kind: 'round',
      title: round.name,
      subtitle: `Round ${round.order} · ${typeLabel(round.type)}`,
      count: parts.length,
      stats: { pending: parts.length - cleared - rejected, cleared, rejected },
      cards: sorted.slice(0, limit).map((p) => ({
        id: p._id,
        ...person(p.student),
        result: p.result || 'pending',
        score: numericScore(p.score),
      })),
      more: Math.max(0, parts.length - limit),
      roundIndex: index,
    });
  });

  const total = driveData.metrics?.totalOffers || 0;
  columns.push({
    key: 'offers',
    kind: 'offers',
    title: 'Offers',
    subtitle: `${driveData.metrics?.acceptedOffers || 0} accepted`,
    count: total,
    stats: null,
    cards: [],
    more: 0,
    roundIndex: null,
  });

  return columns;
}
