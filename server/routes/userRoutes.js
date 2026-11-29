const { requireAuth, ownsUser } = require('../middleware/auth');
const router = require('express').Router();
const { z } = require('zod');
const { validate, validateObjectId } = require('../middleware/validate');
const { isSkill, isRole } = require('../services/catalog');
const ctrl = require('../controllers/userController');

const dedupeBySkill = (arr) => [...new Map(arr.map((s) => [s.skillId, s])).values()];

const createUserSchema = z.object({
  name: z.string().trim().min(1).max(80),
  education: z.string().trim().max(120).default(''),
  interests: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  selfReportedSkills: z
    .array(
      z.object({
        skillId: z.string().refine(isSkill, { message: 'Unknown skillId' }),
        claimedLevel: z.number().int().min(1).max(3),
      })
    )
    .max(20)
    .default([])
    .transform(dedupeBySkill),
  hoursPerWeek: z.number().min(1).max(60).default(8),
  targetWeeks: z.number().int().min(2).max(26).default(8),
  targetRoleId: z.string().refine(isRole, { message: 'Unknown roleId' }).nullable().optional(),
});

const roleSchema = z.object({
  roleId: z.string().refine(isRole, { message: 'Unknown roleId' }),
});

router.post('/', requireAuth, validate(createUserSchema), ctrl.createUser);
router.get('/:id', requireAuth, validateObjectId('id'), ownsUser('id'), ctrl.getUser);
router.patch('/:id/role', requireAuth, validateObjectId('id'), ownsUser('id'), validate(roleSchema), ctrl.setRole);
router.post('/:id/recommend', requireAuth, validateObjectId('id'), ownsUser('id'), ctrl.recommend);

module.exports = router;