const mongoose = require('mongoose');

// Add global isDemo and demoSet fields across all models for safe demo seeding & isolation
mongoose.plugin((schema) => {
  if (!schema.path('isDemo')) {
    schema.add({
      isDemo: {
        type: Boolean,
        default: false,
        index: true,
      },
    });
  }
  if (!schema.path('demoSet')) {
    schema.add({
      demoSet: {
        type: String,
        default: null,
        index: true,
      },
    });
  }
});

const User = require('./User');
const Student = require('./Student');
const Company = require('./Company');
const Drive = require('./Drive');
const Application = require('./Application');
const Placement = require('./Placement');
const College = require('./College');
const JobRequirement = require('./JobRequirement');
const DriveRequest = require('./DriveRequest');
const Notification = require('./Notification');
const Round = require('./Round');
const RoundBatch = require('./RoundBatch');
const RoundParticipant = require('./RoundParticipant');
const Offer = require('./Offer');
const InterviewPanel = require('./InterviewPanel');
const InterviewSlot = require('./InterviewSlot');
const Evaluation = require('./Evaluation');
const EmailLog = require('./EmailLog');
const Question = require('./Question');
const TestAttempt = require('./TestAttempt');
const Aspirant = require('./Aspirant');
const AiUsage = require('./AiUsage');
const ChatLog = require('./ChatLog');
const SkillEmbedding = require('./SkillEmbedding');
const KnowledgeDocument = require('./KnowledgeDocument');
const MockInterviewSession = require('./MockInterviewSession');
const ResumeVersion = require('./ResumeVersion');
const Resume = require('./Resume');
const ResumeReview = require('./ResumeReview');
const AiCallLog = require('./AiCallLog');
const ConversationMeta = require('./ConversationMeta');
const JdAnalysisCache = require('./JdAnalysisCache');
const TailorSession = require('./TailorSession');
const CoverLetter = require('./CoverLetter');

module.exports = {
  User,
  Student,
  Company,
  Drive,
  Application,
  Placement,
  College,
  JobRequirement,
  DriveRequest,
  Notification,
  Round,
  RoundBatch,
  RoundParticipant,
  Offer,
  InterviewPanel,
  InterviewSlot,
  Evaluation,
  EmailLog,
  Question,
  TestAttempt,
  Aspirant,
  AiUsage,
  ChatLog,
  SkillEmbedding,
  KnowledgeDocument,
  MockInterviewSession,
  ResumeVersion,
  Resume,
  ResumeReview,
  AiCallLog,
  ConversationMeta,
  JdAnalysisCache,
  TailorSession,
  CoverLetter,
};
