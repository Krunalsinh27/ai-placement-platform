/**
 * Student Career Agent - service layer. Suggestions are computed live for the signed-in student
 * (nothing is stored except dismissals), so they can never go stale or leak across students.
 */
const Student = require('../../models/Student');
const Drive = require('../../models/Drive');
const Application = require('../../models/Application');
const Round = require('../../models/Round');
const InterviewSlot = require('../../models/InterviewSlot');
const TestAttempt = require('../../models/TestAttempt');
const Offer = require('../../models/Offer');
const Resume = require('../../models/Resume');
const StudentAgentDismissal = require('../../models/StudentAgentDismissal');
const { getEndOfDayIST } = require('../../utils/pipelineService');
const { runStudentRules } = require('./studentCareerRules');
const { enrichWithTips } = require('./studentCareerExplain');

const HOUR = 60 * 60 * 1000;
const DISMISS_DAYS = 7;
const MAX_ITEMS = 8;

const norm = (s) => String(s || '').trim().toLowerCase();

async function buildSnapshot(student, now = new Date()) {
  const collegeId = student.college?._id || student.college;
  const myApps = await Application.find({ student: student._id }).select('drive').lean();
  const appliedDriveIds = new Set(myApps.map((a) => String(a.drive)));

  const drives = await Drive.find({
    status: 'open', applicationsClosed: { $ne: true }, isPublished: { $ne: false },
    minCgpa: { $lte: student.cgpa }, maxBacklogs: { $gte: student.backlogs },
    allowedBranches: { $in: [String(student.branch || '').toUpperCase(), 'ALL'] },
    excludedStudents: { $ne: student._id },
    $or: [{ college: collegeId }, { colleges: collegeId }],
  }).populate('company', 'name').sort({ lastDateToApply: 1 }).limit(50).lean();

  const mySkills = new Set([
    ...(student.skills || []).map(norm),
    ...(student.resumeProfile?.skills || []).map((s) => norm(s.name)),
  ].filter(Boolean));

  const openDrives = drives
    .filter((d) => (getEndOfDayIST(d.lastDateToApply) || 0) >= now)
    .map((d) => ({
      id: String(d._id),
      label: `${d.company?.name || 'Company'} - ${d.role}`,
      lastDateToApply: getEndOfDayIST(d.lastDateToApply),
      applied: appliedDriveIds.has(String(d._id)),
      requiredSkills: d.requiredSkills || [],
      missingSkills: (d.requiredSkills || []).filter((sk) => !mySkills.has(norm(sk))),
    }));

  // Tests / interviews / offers relate to drives the student already applied to.
  const appliedIds = [...appliedDriveIds];
  const appliedDrives = appliedIds.length
    ? await Drive.find({ _id: { $in: appliedIds } }).populate('company', 'name').select('company role').lean()
    : [];
  const labelOf = Object.fromEntries(appliedDrives.map((d) => [String(d._id), `${d.company?.name || 'Company'} - ${d.role}`]));

  const rounds = appliedIds.length
    ? await Round.find({
        drive: { $in: appliedIds }, deliveryMode: 'platform_test', isAssessmentPublished: true,
        status: { $in: ['scheduled', 'ongoing', 'live'] }, testWindowStart: { $ne: null },
        $or: [{ testWindowEnd: null }, { testWindowEnd: { $gte: now } }],
      }).select('drive name testWindowStart testWindowEnd').lean()
    : [];
  const attempts = rounds.length
    ? await TestAttempt.find({ student: student._id, round: { $in: rounds.map((r) => r._id) }, status: { $ne: 'in_progress' } })
        .select('round').lean()
    : [];
  const attempted = new Set(attempts.map((a) => String(a.round)));

  const slots = await InterviewSlot.find({
    student: student._id, status: 'scheduled', startTime: { $gte: now, $lte: new Date(now.getTime() + 48 * HOUR) },
  }).select('drive startTime meetingLink').lean();
  const slotDriveIds = slots.map((s) => s.drive).filter((id) => id && !labelOf[String(id)]);
  if (slotDriveIds.length) {
    const extra = await Drive.find({ _id: { $in: slotDriveIds } }).populate('company', 'name').select('company role').lean();
    extra.forEach((d) => { labelOf[String(d._id)] = `${d.company?.name || 'Company'} - ${d.role}`; });
  }

  const offers = await Offer.find({ student: student._id, status: 'offered', expiryDate: { $gte: now } })
    .populate('company', 'name').select('company role expiryDate').lean();

  const resumeCount = student.resumeUrl ? 1 : await Resume.countDocuments({ student: student._id, deleted: { $ne: true } });

  return {
    now,
    hasResume: resumeCount > 0,
    drives: openDrives,
    tests: rounds.map((r) => ({
      roundId: String(r._id), driveLabel: labelOf[String(r.drive)] || 'your drive', name: r.name,
      windowStart: r.testWindowStart, windowEnd: r.testWindowEnd, attempted: attempted.has(String(r._id)),
    })),
    interviews: slots.map((s) => ({
      slotId: String(s._id), driveLabel: labelOf[String(s.drive)] || 'your drive', startTime: s.startTime, meetingLink: s.meetingLink,
    })),
    offers: offers.map((o) => ({ id: String(o._id), label: o.company?.name || o.role || 'a company', expiryDate: o.expiryDate })),
  };
}

async function getSuggestions(userId, now = new Date()) {
  const student = await Student.findOne({ user: userId });
  if (!student) return null;
  const snapshot = await buildSnapshot(student, now);
  const all = runStudentRules(snapshot);
  const dismissed = new Set(
    (await StudentAgentDismissal.find({ student: student._id, dedupeKey: { $in: all.map((s) => s.dedupeKey) } })
      .select('dedupeKey').lean()).map((d) => d.dedupeKey)
  );
  return enrichWithTips(all.filter((s) => !dismissed.has(s.dedupeKey)).slice(0, MAX_ITEMS));
}

async function dismiss(userId, dedupeKey, now = new Date()) {
  const student = await Student.findOne({ user: userId }).select('_id');
  if (!student) return false;
  await StudentAgentDismissal.updateOne(
    { student: student._id, dedupeKey },
    { $set: { expiresAt: new Date(now.getTime() + DISMISS_DAYS * 24 * HOUR) } },
    { upsert: true }
  );
  return true;
}

module.exports = { buildSnapshot, getSuggestions, dismiss, MAX_ITEMS };
