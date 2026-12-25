/**
 * Closing out a drive whose date has passed. One code path for the TPO's choice and for the
 * automatic close after the grace period, so both do the same thing and send the same notices.
 *
 * completed: the drive happened. Recruiters are told; students are not (nothing changes for them).
 * cancelled: the drive did not happen. Recruiters and every student who applied are told.
 */
const { DriveRequest, Drive, Application, Student, User } = require('../../models');

const OUTCOMES = ['completed', 'cancelled'];

async function applicantUserIds(driveId) {
  if (!driveId) return [];
  const apps = await Application.find({ drive: driveId }).select('student').lean();
  if (apps.length === 0) return [];
  const students = await Student.find({ _id: { $in: apps.map((a) => a.student) } }).select('user').lean();
  return students.map((s) => String(s.user)).filter(Boolean);
}

async function recruiterUserIds(companyId) {
  if (!companyId) return [];
  const users = await User.find({ company: companyId, role: 'recruiter' }).select('_id').lean();
  return users.map((u) => String(u._id));
}

/**
 * @returns {Promise<{ok: boolean, reason?: string, request?: object, notified?: object}>}
 */
async function resolveDriveRequest({ requestId, collegeId, outcome, actor = null, note = '' }) {
  if (!OUTCOMES.includes(outcome)) return { ok: false, reason: 'invalid_outcome' };

  const byName = actor?.name || 'System (automatic)';
  const text = note || (outcome === 'completed' ? 'Marked completed after the drive date passed' : 'Cancelled: the drive date passed without the drive being held');

  // Atomic: only a request that is still "scheduled" can be closed, so two clicks cannot both win.
  const request = await DriveRequest.findOneAndUpdate(
    { _id: requestId, college: collegeId, status: 'scheduled' },
    {
      $set: { status: outcome, ...(outcome === 'cancelled' ? { cancelledReason: text } : {}) },
      $push: { timeline: { status: outcome, updatedBy: actor?._id, updatedByRole: actor ? 'tpo' : 'system', updatedByName: byName, note: text, date: new Date() } },
    },
    { new: true }
  ).populate('company', 'name').populate('jobRequirement', 'title');
  if (!request) return { ok: false, reason: 'not_scheduled' };

  if (request.drive) {
    await Drive.updateOne({ _id: request.drive }, { $set: { status: 'closed', applicationsClosed: true } });
  }

  const { notifyUser } = require('../../utils/notificationService');
  const label = `${request.company?.name || 'the company'}${request.jobRequirement?.title ? ` - ${request.jobRequirement.title}` : ''}`;
  const recruiters = await recruiterUserIds(request.company?._id || request.company);
  const students = outcome === 'cancelled' ? await applicantUserIds(request.drive) : [];

  const recruiterMsg = outcome === 'completed'
    ? `The ${label} campus drive has been marked completed.`
    : `The ${label} campus drive has been cancelled because its date passed without the drive being held.`;
  const studentMsg = `The ${label} drive you applied to has been cancelled because it was not held on its scheduled date. Watch for new drives on your dashboard.`;

  const results = await Promise.allSettled([
    ...recruiters.map((id) => notifyUser(id, 'announcement', { message: recruiterMsg, link: '/recruiter/drive-requests' })),
    ...students.map((id) => notifyUser(id, 'announcement', { message: studentMsg, link: '/student/applications' })),
  ]);

  return {
    ok: true,
    request,
    notified: { recruiters: recruiters.length, students: students.length, failed: results.filter((r) => r.status === 'rejected').length },
  };
}

module.exports = { resolveDriveRequest, OUTCOMES };
