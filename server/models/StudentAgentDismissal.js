const mongoose = require('mongoose');

/** A student dismissed a Career Agent suggestion. Expires on its own so a changed situation can resurface. */
const schema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
  dedupeKey: { type: String, required: true },
  expiresAt: { type: Date, required: true },
});
schema.index({ student: 1, dedupeKey: 1 }, { unique: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('StudentAgentDismissal', schema);
