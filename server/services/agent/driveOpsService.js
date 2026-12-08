/**
 * Drive Operations Agent - service layer.
 * Builds a snapshot from MongoDB, runs the pure rules, stores suggestions, and executes
 * approved ones. Every query is scoped to a single college.
 */
const Drive = require('../../models/Drive');
const Round = require('../../models/Round');
const Student = require('../../models/Student');
const User = require('../../models/User');
const Application = require('../../models/Application');
const AgentSuggestion = require('../../models/AgentSuggestion');
const { runRules } = require('./driveOpsRules');
const { templateDraft, aiDraft, MAX_MESSAGE_LENGTH } = require('./driveOpsDrafts');

const HOUR = 60 * 60 * 1000;

async function buildSnapshot(collegeId, now = new Date()) {
  const horizonStart = new Date(now.getTime() - 14 * 24 * HOUR);
  const drives = await Drive.find({
    college: collegeId, status: 'open', lastDateToApply: { $gte: horizonStart },
  }).populate('company', 'name').limit(200).lean();

  const snapshotDrives = [];
  for (const d of drives) {
    const deadlineSoon = d.lastDateToApply > now && d.lastDateToApply - now <= 48 * HOUR;
    const base = {
      id: String(d._id),
      label: `${d.company?.name || 'Company'} - ${d.role}`,
      lastDateToApply: d.lastDateToApply,
      status: d.status,
      applicationsClosed: d.applicationsClosed,
      listFrozenAt: d.listFrozenAt,
      eligibleCount: 0,
      appliedCount: await Application.countDocuments({ drive: d._id }),
      notAppliedUserIds: [],
    };
    if (deadlineSoon && !d.applicationsClosed) {
      const q = { college: collegeId, cgpa: { $gte: d.minCgpa || 0 }, backlogs: { $lte: d.maxBacklogs || 0 } };
      if (d.allowedBranches?.length && !d.allowedBranches.includes('ALL')) q.branch = { $in: d.allowedBranches };
      if (d.excludedStudents?.length) q._id = { $nin: d.excludedStudents };
      const eligible = await Student.find(q).select('user').lean();
      const appliedIds = new Set((await Application.find({ drive: d._id }).select('student').lean()).map((a) => String(a.student)));
      const notApplied = eligible.filter((s) => !appliedIds.has(String(s._id)) && s.user);
      base.eligibleCount = eligible.length;
      base.notAppliedUserIds = notApplied.map((s) => String(s.user));
    }
    snapshotDrives.push(base);
  }

  const driveIds = drives.map((d) => d._id);
  const labelById = Object.fromEntries(snapshotDrives.map((d) => [d.id, d.label]));
  const rounds = await Round.find({
    drive: { $in: driveIds }, deliveryMode: 'platform_test', status: 'scheduled',
    testWindowStart: { $gte: now, $lte: new Date(now.getTime() + 48 * HOUR) },
  }).lean();

  const pendingFilter = { college: collegeId, role: 'student', isApproved: false };
  const pendingCount = await User.countDocuments(pendingFilter);
  const oldest = pendingCount ? await User.findOne(pendingFilter).sort({ createdAt: 1 }).select('createdAt').lean() : null;

  return {
    now,
    drives: snapshotDrives,
    rounds: rounds.map((r) => ({
      id: String(r._id), driveId: String(r.drive), driveLabel: labelById[String(r.drive)] || 'a drive',
      name: r.name, deliveryMode: r.deliveryMode, status: r.status, testWindowStart: r.testWindowStart,
      questionCount: r.questionCount, isAssessmentPublished: r.isAssessmentPublished,
    })),
    pendingStudents: { count: pendingCount, oldestCreatedAt: oldest?.createdAt || null },
  };
}

/** Run the rules for one college: insert new suggestions, expire ones whose condition cleared. */
async function runForCollege(collegeId, now = new Date()) {
  const snapshot = await buildSnapshot(collegeId, now);
  const suggestions = runRules(snapshot);
  const labelById = Object.fromEntries(snapshot.drives.map((d) => [d.id, d.label]));

  let created = 0;
  for (const s of suggestions) {
    const draft = templateDraft({ ...s, driveLabel: labelById[s.driveId] });
    const res = await AgentSuggestion.updateOne(
      { college: collegeId, dedupeKey: s.dedupeKey },
      {
        $setOnInsert: {
          college: collegeId, type: s.type, severity: s.severity, dedupeKey: s.dedupeKey,
          drive: s.driveId || null, round: s.roundId || null, title: s.title, reason: s.reason,
          evidence: s.evidence, link: s.link, action: s.action,
          draft: { message: draft, source: 'template' }, status: 'pending',
        },
      },
      { upsert: true }
    );
    if (res.upsertedCount) {
      created += 1;
      if (s.action.kind === 'notify_students') {
        // Best effort: swap in an AI-written draft; the template stays if AI is off or its output is rejected.
        const better = await aiDraft({ ...s, driveLabel: labelById[s.driveId] });
        if (better) {
          await AgentSuggestion.updateOne(
            { college: collegeId, dedupeKey: s.dedupeKey, status: 'pending' },
            { $set: { draft: { message: better, source: 'ai' } } }
          );
        }
      }
    }
  }

  const activeKeys = suggestions.map((s) => s.dedupeKey);
  const expired = await AgentSuggestion.updateMany(
    { college: collegeId, status: 'pending', dedupeKey: { $nin: activeKeys } },
    { $set: { status: 'expired' } }
  );
  return { created, expired: expired.modifiedCount || 0, active: suggestions.length };
}

async function runForAllColleges(now = new Date()) {
  const College = require('../../models/College');
  const colleges = await College.find({}).select('_id').lean();
  const totals = { colleges: colleges.length, created: 0, expired: 0 };
  for (const c of colleges) {
    try {
      const r = await runForCollege(c._id, now);
      totals.created += r.created;
      totals.expired += r.expired;
    } catch (err) {
      console.error('[DriveOpsAgent] run failed for college', String(c._id), err.message);
    }
  }
  return totals;
}

const listPending = (collegeId) =>
  AgentSuggestion.find({ college: collegeId, status: 'pending' })
    .sort({ createdAt: -1 }).limit(50).lean()
    .then((rows) => {
      const rank = { high: 0, medium: 1, low: 2 };
      return rows.sort((a, b) => rank[a.severity] - rank[b.severity]);
    });

/** Approve and execute. The status flip is atomic so a double click cannot send twice. */
async function approve(collegeId, suggestionId, user, editedMessage) {
  const claimed = await AgentSuggestion.findOneAndUpdate(
    { _id: suggestionId, college: collegeId, status: 'pending' },
    { $set: { status: 'approved', decidedBy: user._id, decidedAt: new Date() } },
    { new: true }
  );
  if (!claimed) return null;

  try {
    let result = { acknowledged: true };
    if (claimed.action.kind === 'notify_students') {
      const message = String(editedMessage || claimed.draft.message || '').trim().slice(0, MAX_MESSAGE_LENGTH);
      if (!message) throw new Error('Message is empty');
      const { notifyUser } = require('../../utils/notificationService');
      // Re-check recipients belong to this college at execution time.
      const users = await User.find({
        _id: { $in: claimed.action.payload.userIds || [] }, college: collegeId, role: 'student',
      }).select('_id').lean();
      const settled = await Promise.allSettled(
        users.map((u) => notifyUser(u._id, 'announcement', { message, link: '/student/drives', driveId: claimed.drive }))
      );
      result = { recipients: users.length, failed: settled.filter((r) => r.status === 'rejected').length };
      if (editedMessage && editedMessage !== claimed.draft.message) {
        claimed.draft = { message, source: 'edited' };
      }
    }
    claimed.status = 'executed';
    claimed.result = result;
  } catch (err) {
    claimed.status = 'failed';
    claimed.result = { error: err.message };
  }
  await claimed.save();
  return claimed;
}

async function dismiss(collegeId, suggestionId, user) {
  return AgentSuggestion.findOneAndUpdate(
    { _id: suggestionId, college: collegeId, status: 'pending' },
    { $set: { status: 'dismissed', decidedBy: user._id, decidedAt: new Date() } },
    { new: true }
  );
}

module.exports = { buildSnapshot, runForCollege, runForAllColleges, listPending, approve, dismiss };
