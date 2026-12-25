const mongoose = require('mongoose');

/**
 * A suggestion produced by the Drive Operations Agent. Nothing happens until a TPO approves it.
 * `dedupeKey` is unique per college so the same condition is never suggested twice.
 */
const agentSuggestionSchema = new mongoose.Schema(
  {
    college: { type: mongoose.Schema.Types.ObjectId, ref: 'College', required: true, index: true },
    type: { type: String, required: true },
    severity: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
    dedupeKey: { type: String, required: true },
    drive: { type: mongoose.Schema.Types.ObjectId, ref: 'Drive', default: null },
    round: { type: mongoose.Schema.Types.ObjectId, ref: 'Round', default: null },
    title: { type: String, required: true },
    reason: { type: String, required: true },
    evidence: { type: mongoose.Schema.Types.Mixed, default: {} },
    link: { type: String, default: '' },
    action: {
      kind: { type: String, enum: ['notify_students', 'acknowledge', 'resolve_drive'], required: true },
      payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    draft: {
      message: { type: String, default: '' },
      source: { type: String, enum: ['template', 'ai', 'edited'], default: 'template' },
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'executed', 'failed', 'dismissed', 'expired'],
      default: 'pending',
      index: true,
    },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    decidedAt: { type: Date, default: null },
    result: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

agentSuggestionSchema.index({ college: 1, dedupeKey: 1 }, { unique: true });
agentSuggestionSchema.index({ college: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('AgentSuggestion', agentSuggestionSchema);
