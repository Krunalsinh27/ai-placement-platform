const express = require('express');
const router = express.Router();
const {
  createDrive,
  createOpenDrive,
  getOpenDriveStatus,
  reportDrive,
  getModerationQueue,
  reviewOpenDrive,
  getDrives,
  getEligibleDrives,
  getDriveById,
  updateDrive,
  deleteDrive,
  reopenDrive,
  getDriveApplicantAnalytics,
} = require('../controllers/driveController');
const {
  freezeDriveAndInitializePipeline,
  removeApplicantBeforeFreeze,
  getDriveProgress,
  getDailyClashes,
  extendBulkOffers,
} = require('../controllers/recruitmentPipelineController');
const {
  getRankedApplicants,
  getApplicantExplanationHandler,
  updateDriveSkills,
} = require('../controllers/aiResumeController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { aiLimiter } = require('../middleware/rateLimitMiddleware');

// General drives list & creation
router
  .route('/')
  .post(protect, authorize('admin', 'tpo', 'superadmin'), createDrive)
  .get(protect, authorize('admin', 'tpo', 'superadmin', 'recruiter', 'student'), getDrives);

// Recruiter open (all-students) drive; disabled unless ENABLE_OPEN_DRIVES=true
router.post('/open', protect, authorize('recruiter'), createOpenDrive);
router.get('/open/status', protect, authorize('recruiter', 'tpo', 'admin'), getOpenDriveStatus);

// Open drive safety: admin review queue (before /:id), student reports
router.get('/moderation/queue', protect, authorize('superadmin'), getModerationQueue);
router.put('/:id/moderation', protect, authorize('superadmin'), reviewOpenDrive);
router.post('/:id/report', protect, authorize('student'), reportDrive);

// Student eligible drives (must come before /:id)
router.get('/eligible', protect, authorize('student'), getEligibleDrives);
router.get('/recommended', protect, authorize('student'), (req, res, next) => {
  req.query.sort = 'recommended';
  return getEligibleDrives(req, res, next);
});

// TPO Daily clash detection report (must come before /:id)
router.get('/clashes', protect, authorize('tpo', 'admin', 'superadmin'), getDailyClashes);

// Pipeline management routes
router.put('/:id/freeze', protect, authorize('tpo', 'admin', 'superadmin', 'recruiter'), freezeDriveAndInitializePipeline);
router.put('/:id/reopen', protect, authorize('tpo', 'admin', 'superadmin'), reopenDrive);
router.put('/:id/remove-applicant/:studentId', protect, authorize('tpo', 'admin', 'superadmin'), removeApplicantBeforeFreeze);
router.get('/:id/progress', protect, authorize('recruiter', 'tpo', 'admin', 'superadmin'), getDriveProgress);
router.get('/:id/applicant-analytics', protect, authorize('recruiter', 'tpo', 'admin', 'superadmin'), getDriveApplicantAnalytics);
router.post('/:id/offers', protect, authorize('recruiter', 'superadmin'), extendBulkOffers);

// AI Ranking & Explanation routes
router.get('/:id/ranked-applicants', protect, authorize('recruiter', 'tpo', 'admin', 'superadmin'), aiLimiter, getRankedApplicants);
router.get('/:id/applicants/:applicationId/explanation', protect, authorize('recruiter', 'tpo', 'admin', 'superadmin'), aiLimiter, getApplicantExplanationHandler);
router.put('/:id/skills', protect, authorize('recruiter', 'tpo', 'admin', 'superadmin'), updateDriveSkills);

// Drive by ID routes
router
  .route('/:id')
  .get(protect, authorize('admin', 'tpo', 'superadmin', 'recruiter', 'student'), getDriveById)
  .put(protect, authorize('admin', 'tpo', 'superadmin'), updateDrive)
  .delete(protect, authorize('admin', 'tpo', 'superadmin'), deleteDrive);

module.exports = router;

