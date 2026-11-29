const { requireAuth, ownsUser } = require('../middleware/auth');
const router = require('express').Router();
const { validateObjectId } = require('../middleware/validate');
const { getDashboard } = require('../controllers/dashboardController');

router.get('/:userId', requireAuth, validateObjectId('userId'), ownsUser('userId'), getDashboard);

module.exports = router;