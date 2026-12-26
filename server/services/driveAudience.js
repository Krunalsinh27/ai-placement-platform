/**
 * Who may see and apply to a drive.
 *  - audience 'colleges' (default, also for old drives): only students of the listed colleges.
 *  - audience 'all_students': every student on the platform (open / off-campus drive).
 */
const idOf = (v) => (v && (v._id || v) ? String(v._id || v) : null);

const OPEN = 'all_students';

const isOpenDrive = (drive) => Boolean(drive && drive.audience === OPEN);

function driveCollegeIds(drive) {
  const ids = new Set();
  const main = idOf(drive?.college);
  if (main) ids.add(main);
  (drive?.colleges || []).forEach((c) => {
    const id = idOf(c);
    if (id) ids.add(id);
  });
  return [...ids];
}

/** True when this student's college is allowed, or the drive is open to everyone. */
function canStudentSeeDrive(drive, studentCollegeId) {
  if (isOpenDrive(drive)) {
    // An open drive that is held, rejected or reported is hidden from students
    const m = drive.moderation?.status;
    return !m || m === 'live';
  }
  const sid = idOf(studentCollegeId);
  return Boolean(sid && driveCollegeIds(drive).includes(sid));
}

/** Mongo conditions (for an $or) that match drives a student of this college may see. */
function studentVisibilityConditions(studentCollegeId) {
  const conditions = [{ audience: OPEN, 'moderation.status': { $in: ['live', null] } }];
  if (studentCollegeId) {
    conditions.push({ college: studentCollegeId }, { colleges: studentCollegeId });
  }
  return conditions;
}

/** Label stored on an application. */
const applicationSource = (drive) => (isOpenDrive(drive) ? 'off-campus' : 'campus');

module.exports = {
  isOpenDrive,
  driveCollegeIds,
  canStudentSeeDrive,
  studentVisibilityConditions,
  applicationSource,
};
