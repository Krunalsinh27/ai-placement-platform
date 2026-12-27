/** Round presets and editing helpers for the post-a-drive wizard. Mirrors server/services/roundPlan.js. */
export const MAX_ROUNDS = 6;

export const PRESETS = [
  {
    key: 'standard',
    label: 'Test, then interviews',
    hint: 'Online test, technical interview, HR interview',
    rounds: [
      { name: 'Online Assessment', type: 'aptitude', deliveryMode: 'platform_test' },
      { name: 'Technical Interview', type: 'technical', deliveryMode: 'online_external' },
      { name: 'HR Interview', type: 'hr', deliveryMode: 'online_external' },
    ],
  },
  {
    key: 'quick',
    label: 'Quick hire',
    hint: 'Technical and HR interview only',
    rounds: [
      { name: 'Technical Interview', type: 'technical', deliveryMode: 'online_external' },
      { name: 'HR Interview', type: 'hr', deliveryMode: 'online_external' },
    ],
  },
  {
    key: 'interview',
    label: 'One interview',
    hint: 'A single interview round',
    rounds: [{ name: 'Interview', type: 'technical', deliveryMode: 'online_external' }],
  },
  {
    key: 'walkin',
    label: 'Walk-in event',
    hint: 'One in-person round on campus',
    rounds: [{ name: 'Walk-in Interview', type: 'technical', deliveryMode: 'offline_campus' }],
  },
];

/** Kinds of round a recruiter can add. */
export const ROUND_KINDS = [
  { key: 'test', label: 'Online test (MCQ)', round: { name: 'Online Assessment', type: 'aptitude', deliveryMode: 'platform_test' } },
  { key: 'coding', label: 'Coding test', round: { name: 'Coding Test', type: 'coding', deliveryMode: 'platform_test' } },
  { key: 'tech', label: 'Technical interview', round: { name: 'Technical Interview', type: 'technical', deliveryMode: 'online_external' } },
  { key: 'hr', label: 'HR interview', round: { name: 'HR Interview', type: 'hr', deliveryMode: 'online_external' } },
  { key: 'gd', label: 'Group discussion', round: { name: 'Group Discussion', type: 'group_discussion', deliveryMode: 'online_external' } },
  { key: 'onsite', label: 'In-person round', round: { name: 'In-person Interview', type: 'technical', deliveryMode: 'offline_campus' } },
];

const copy = (rounds) => rounds.map((r) => ({ ...r }));

export function presetRounds(key) {
  const p = PRESETS.find((x) => x.key === key);
  return p ? copy(p.rounds) : [];
}

/** Which preset the plan matches exactly, or null once the recruiter has edited it. */
export function matchingPreset(plan) {
  const same = (a, b) => a.length === b.length && a.every((r, i) => r.name === b[i].name && r.type === b[i].type && r.deliveryMode === b[i].deliveryMode);
  return PRESETS.find((p) => same(plan, p.rounds))?.key ?? null;
}

export function addRound(plan, kindKey) {
  const kind = ROUND_KINDS.find((k) => k.key === kindKey);
  if (!kind || plan.length >= MAX_ROUNDS) return plan;
  return [...copy(plan), { ...kind.round }];
}

export function removeRound(plan, index) {
  return plan.filter((_, i) => i !== index);
}

export function moveRound(plan, index, delta) {
  const to = index + delta;
  if (to < 0 || to >= plan.length) return plan;
  const next = copy(plan);
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

export function renameRound(plan, index, name) {
  return plan.map((r, i) => (i === index ? { ...r, name } : r));
}

export function validateRoundPlan(plan) {
  if (!plan.length) return 'Add at least one round';
  if (plan.some((r) => !r.name.trim())) return 'Every round needs a name';
  return '';
}

export const DELIVERY_LABEL = {
  platform_test: 'Test on the platform',
  online_external: 'Online (Meet, Zoom, Teams)',
  offline_campus: 'In person',
};
