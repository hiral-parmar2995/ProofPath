const { requireAuth, ownsUser } = require('../middleware/auth');
const router = require('express').Router();
const { isRole } = require('../services/catalog');
const interview = require('../data/interviewCatalog.json');

router.get('/:roleId', (req, res) => {
  if (!isRole(req.params.roleId)) return res.status(404).json({ error: 'Unknown role' });
  res.json({
    questions: interview[req.params.roleId] || [],
    note: 'Practice prompts with the reason each is asked. These are curated, not AI-generated.',
  });
});

module.exports = router;