const { requireAuth, ownsUser } = require('../middleware/auth');
const router = require('express').Router();
const { z } = require('zod');
const { validate, validateObjectId } = require('../middleware/validate');
const ctrl = require('../controllers/assessController');

const submitSchema = z.object({
  answers: z
    .array(z.object({ questionId: z.string().min(1), answer: z.string().max(2000) }))
    .min(1)
    .max(30),
});
router.get('/:userId/questions', requireAuth, validateObjectId('userId'), ownsUser('userId'), ctrl.getQuestions);
router.post('/:userId/submit', requireAuth, validateObjectId('userId'), ownsUser('userId'), validate(submitSchema), ctrl.submitDiagnostic);
module.exports = router;