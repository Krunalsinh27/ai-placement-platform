/**
 * Round plans: the list of rounds a recruiter picks when posting a drive.
 * Pure functions, no database access.
 */
const ROUND_TYPES = ['aptitude', 'coding', 'technical', 'hr', 'group_discussion', 'pre_placement_talk'];
const DELIVERY_MODES = ['platform_test', 'online_external', 'offline_campus'];
const TEST_TYPES = ['aptitude', 'coding']; // only these can run as an in-platform test
const MAX_ROUNDS = 6;
const MAX_NAME = 60;

const PRESETS = {
  standard: {
    label: 'Test, then interviews',
    rounds: [
      { name: 'Online Assessment', type: 'aptitude', deliveryMode: 'platform_test' },
      { name: 'Technical Interview', type: 'technical', deliveryMode: 'online_external' },
      { name: 'HR Interview', type: 'hr', deliveryMode: 'online_external' },
    ],
  },
  quick: {
    label: 'Quick hire',
    rounds: [
      { name: 'Technical Interview', type: 'technical', deliveryMode: 'online_external' },
      { name: 'HR Interview', type: 'hr', deliveryMode: 'online_external' },
    ],
  },
  interview: {
    label: 'One interview',
    rounds: [{ name: 'Interview', type: 'technical', deliveryMode: 'online_external' }],
  },
  walkin: {
    label: 'Walk-in event',
    rounds: [{ name: 'Walk-in Interview', type: 'technical', deliveryMode: 'offline_campus' }],
  },
};

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);

/**
 * Checks a plan from the client. Returns { plan } when valid or { error } with a plain message.
 * An empty or missing plan is allowed and means "use the platform default rounds".
 */
function sanitizeRoundPlan(input) {
  if (input === undefined || input === null) return { plan: [] };
  if (!Array.isArray(input)) return { error: 'Rounds must be a list' };
  if (input.length === 0) return { plan: [] };
  if (input.length > MAX_ROUNDS) return { error: `A drive can have at most ${MAX_ROUNDS} rounds` };

  const plan = [];
  for (let i = 0; i < input.length; i += 1) {
    const r = input[i] || {};
    const name = clean(r.name);
    if (!name) return { error: `Round ${i + 1} needs a name` };
    if (!ROUND_TYPES.includes(r.type)) return { error: `Round ${i + 1} has an unknown type` };
    if (!DELIVERY_MODES.includes(r.deliveryMode)) return { error: `Round ${i + 1} needs a mode (online, test or on campus)` };
    if (r.deliveryMode === 'platform_test' && !TEST_TYPES.includes(r.type)) {
      return { error: `Round ${i + 1}: only aptitude or coding rounds can be run as a platform test` };
    }
    plan.push({ name, type: r.type, deliveryMode: r.deliveryMode });
  }
  return { plan };
}

/** Round documents to create when applications close. */
function roundDocsFromPlan(plan, { driveId, date }) {
  return plan.map((r, idx) => ({
    drive: driveId,
    name: `Round ${idx + 1}: ${r.name}`,
    order: idx + 1,
    type: r.type,
    deliveryMode: r.deliveryMode,
    mode: r.deliveryMode === 'offline_campus' ? 'offline' : 'online',
    date,
    status: 'scheduled',
    instructions: 'Please arrive on time. Ensure you carry your institutional ID and necessary materials.',
  }));
}

module.exports = { PRESETS, ROUND_TYPES, DELIVERY_MODES, MAX_ROUNDS, sanitizeRoundPlan, roundDocsFromPlan };
