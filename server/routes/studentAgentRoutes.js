const express = require('express');
const router = express.Router();
const { list, dismiss } = require('../controllers/studentAgentController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);
router.use(authorize('student'));

router.get('/suggestions', list);
router.post('/suggestions/dismiss', dismiss);

module.exports = router;
