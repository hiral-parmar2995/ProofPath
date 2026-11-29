const { requireAuth, ownsUser } = require('../middleware/auth');
const router = require('express').Router();
const { catalog } = require('../services/catalog');

// Onboarding needs the role list, the skill list and the level definitions.
router.get('/', (req, res) => res.json(catalog));

module.exports = router;