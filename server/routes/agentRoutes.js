const express = require('express');
const router = express.Router();
const { list, refresh, approve, dismiss } = require('../controllers/agentController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);
router.use(authorize('tpo', 'admin'));

router.get('/suggestions', list);
router.post('/suggestions/refresh', refresh);
router.post('/suggestions/:id/approve', approve);
router.post('/suggestions/:id/dismiss', dismiss);

module.exports = router;
