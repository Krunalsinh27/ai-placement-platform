/**
 * Safety rules for open (all-students) drives. Pure functions, no database.
 * A verified company publishes instantly unless a rule holds the drive for admin review.
 */
const MAX_OPEN_DRIVES_PER_DAY = 3;
const MAX_REASONABLE_LPA = 100;
const REPORTS_TO_HIDE = 3;

// Wording that usually means a scam: asking candidates to pay.
const FEE_PATTERN = /(registration|joining|training|security|processing|refundable|application)\s*(fee|fees|deposit|charges?)|pay\s+(a\s+)?(fee|deposit)|\bpay\s+to\s+(register|apply|join)|deposit\s+required|(₹|rs\.?|inr)\s*\d[\d,]*\s*(fee|deposit|registration)/i;

function findFeeWording(texts) {
  return texts.some((t) => typeof t === 'string' && FEE_PATTERN.test(t));
}

/**
 * @param {object} input
 * @param {object} input.drive          role, location, venueOrMeetingLink, requiredSkills, preferredSkills, packageLpa
 * @param {number} input.postedLast24h  open drives this company already posted in the last 24 hours
 * @param {boolean} input.hasApprovedOpenDrive  company already had an open drive approved or live before
 * @returns {{ status: 'live'|'held', reasons: string[] }}
 */
function evaluateOpenDrive({ drive = {}, postedLast24h = 0, hasApprovedOpenDrive = false }) {
  const reasons = [];

  if (!hasApprovedOpenDrive) reasons.push('first_open_drive');

  const texts = [drive.role, drive.location, drive.venueOrMeetingLink,
    ...(drive.requiredSkills || []), ...(drive.preferredSkills || [])];
  if (findFeeWording(texts)) reasons.push('fee_wording');

  if (postedLast24h >= MAX_OPEN_DRIVES_PER_DAY) reasons.push('high_volume');

  const lpa = Number(drive.packageLpa);
  if (Number.isFinite(lpa) && lpa > MAX_REASONABLE_LPA) reasons.push('package_out_of_range');

  return { status: reasons.length ? 'held' : 'live', reasons };
}

/** True once enough different students have reported a drive. */
function shouldAutoHide(reports = []) {
  const unique = new Set((reports || []).map((r) => String(r.student?._id || r.student)));
  return unique.size >= REPORTS_TO_HIDE;
}

const REASON_LABELS = {
  first_open_drive: "Company's first open drive",
  fee_wording: 'Mentions a fee or deposit',
  high_volume: 'Many open drives in one day',
  package_out_of_range: 'Package looks unusually high',
  reported: 'Reported by students',
  company_unverified: 'Company was unverified',
};
const reasonLabel = (key) => REASON_LABELS[key] || key;

module.exports = {
  evaluateOpenDrive, shouldAutoHide, findFeeWording, reasonLabel,
  MAX_OPEN_DRIVES_PER_DAY, MAX_REASONABLE_LPA, REPORTS_TO_HIDE,
};
