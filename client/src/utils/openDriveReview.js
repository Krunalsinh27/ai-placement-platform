const LABELS = {
  first_open_drive: "Company's first open drive",
  fee_wording: 'Mentions a fee or deposit',
  high_volume: 'Many open drives in one day',
  package_out_of_range: 'Package looks unusually high',
  reported: 'Reported by students',
  company_unverified: 'Company was unverified',
};

/** Plain-language reasons for why a drive is waiting for review. */
export function reasonLabels(reasons = []) {
  return (reasons || []).map((r) => LABELS[r] || r);
}

/** Reasons that deserve a closer look (everything except the routine first-post check). */
export function isRoutineOnly(reasons = []) {
  return (reasons || []).length > 0 && reasons.every((r) => r === 'first_open_drive');
}
