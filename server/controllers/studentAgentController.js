const svc = require('../services/agent/studentCareerService');

const list = async (req, res, next) => {
  try {
    const data = await svc.getSuggestions(req.user._id);
    if (data === null) return res.status(404).json({ success: false, message: 'Student profile not found' });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const dismiss = async (req, res, next) => {
  try {
    const key = req.body?.dedupeKey;
    if (typeof key !== 'string' || !key || key.length > 100) {
      return res.status(400).json({ success: false, message: 'dedupeKey is required' });
    }
    const ok = await svc.dismiss(req.user._id, key);
    if (!ok) return res.status(404).json({ success: false, message: 'Student profile not found' });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};

module.exports = { list, dismiss };
