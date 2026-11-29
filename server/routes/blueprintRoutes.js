const { requireAuth, ownsUser } = require('../middleware/auth');
const router = require('express').Router();
const { z } = require('zod');
const { validate } = require('../middleware/validate');
const { getOrCreate } = require('../services/blueprintService');

router.post('/', validate(z.object({ field: z.string().trim().min(2).max(60) })), async (req, res, next) => {
  try {
    res.status(201).json({
      role: await getOrCreate(req.body.field),
      note: 'AI-drafted role blueprint. It was not reviewed by a human.',
    });
  } catch (e) { next(e); }
});

module.exports = router;