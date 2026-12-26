/**
 * Splits placed students into "campus" and "off-campus" (open drive) groups.
 * A student placed through both kinds is counted once in each. No database access here.
 *
 * @param {Array<{student: any, drive: any}>} records  accepted offers or placement records
 * @param {Set<string>} openDriveIds                   ids of drives whose audience is 'all_students'
 * @returns {{ campus: number, offCampus: number, total: number }}
 */
const idOf = (v) => (v && (v._id || v) ? String(v._id || v) : null);

function splitPlacedBySource(records = [], openDriveIds = new Set()) {
  const campus = new Set();
  const offCampus = new Set();
  const all = new Set();
  for (const r of records) {
    const student = idOf(r.student);
    if (!student) continue;
    all.add(student);
    (openDriveIds.has(idOf(r.drive)) ? offCampus : campus).add(student);
  }
  return { campus: campus.size, offCampus: offCampus.size, total: all.size };
}

module.exports = { splitPlacedBySource };
