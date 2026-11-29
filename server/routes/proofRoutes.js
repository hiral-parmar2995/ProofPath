const { requireAuth, ownsUser } = require('../middleware/auth');
const router = require('express').Router();
const { z } = require('zod');
const { validate, validateObjectId } = require('../middleware/validate');
const ctrl = require('../controllers/proofController');

const proofSchema = z.object({
  phaseId: z.string().min(1).max(40),
  submission: z.string().trim().min(20, 'Submit at least a few lines of work').max(4000),
});
router.post('/:userId', requireAuth, validateObjectId('userId'), ownsUser('userId'), validate(proofSchema), ctrl.submitProof);
module.exports = router;