const mongoose = require('mongoose');
const svc = require('../services/agent/driveOpsService');

const collegeOf = (req) => (req.user.college?._id || req.user.college)?.toString();

const withCollege = (handler) => async (req, res, next) => {
  try {
    const collegeId = collegeOf(req);
    if (!collegeId) {
      return res.status(400).json({ success: false, message: 'No college profile associated with your account' });
    }
    return await handler(req, res, collegeId);
  } catch (err) {
    return next(err);
  }
};

const validId = (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ success: false, message: 'Invalid suggestion id' });
    return false;
  }
  return true;
};

const list = withCollege(async (req, res, collegeId) => {
  const suggestions = await svc.listPending(collegeId);
  res.json({ success: true, data: suggestions });
});

const refresh = withCollege(async (req, res, collegeId) => {
  const summary = await svc.runForCollege(collegeId);
  const suggestions = await svc.listPending(collegeId);
  res.json({ success: true, data: suggestions, summary });
});

const approve = withCollege(async (req, res, collegeId) => {
  if (!validId(req, res)) return;
  const message = typeof req.body?.message === 'string' ? req.body.message : undefined;
  const outcome = typeof req.body?.outcome === 'string' ? req.body.outcome : undefined;
  const done = await svc.approve(collegeId, req.params.id, req.user, message, outcome);
  if (done?.validationError) return res.status(400).json({ success: false, message: done.validationError });
  if (!done) return res.status(404).json({ success: false, message: 'Suggestion not found or already handled' });
  res.json({ success: true, data: done });
});

const dismiss = withCollege(async (req, res, collegeId) => {
  if (!validId(req, res)) return;
  const done = await svc.dismiss(collegeId, req.params.id, req.user);
  if (!done) return res.status(404).json({ success: false, message: 'Suggestion not found or already handled' });
  res.json({ success: true, data: done });
});

module.exports = { list, refresh, approve, dismiss };
