const isHidden = (v) => v === 'lt5';
const num = (v) => (typeof v === 'number' ? v : 0);

/** True when any placement came through open (off-campus) drives; hides the card until then. */
export function hasOffCampus(split) {
  return Boolean(split) && (isHidden(split.offCampus) || num(split.offCampus) > 0);
}

/**
 * Rows for the campus vs off-campus card. `value` may be 'lt5' (hidden small group);
 * `share` is the percentage of total, or null when it cannot be worked out.
 */
export function sourceRows(split) {
  if (!split) return [];
  const total = typeof split.total === 'number' ? split.total : null;
  const row = (key, label, value) => ({
    key,
    label,
    value,
    hidden: isHidden(value),
    share: total && typeof value === 'number' ? Math.min(100, Math.round((value / total) * 100)) : null,
  });
  return [row('campus', 'Campus drives', split.campus ?? 0), row('offCampus', 'Off-campus (open drives)', split.offCampus ?? 0)];
}
