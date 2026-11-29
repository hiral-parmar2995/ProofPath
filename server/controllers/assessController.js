const User = require('../models/User');
const SkillMatrix = require('../models/SkillMatrix');
const Attempt = require('../models/Attempt');
const { rolesById } = require('../services/catalog');
const { callJSON } = require('../services/llmService');
const { makeGradeSchema } = require('../services/aiSchemas');
const { initMatrix } = require('../services/matrixService');
const { generateRoadmap } = require('../services/roadmapService');
const assess = require('../services/assessService');
const prompts = require('../services/prompts');

async function loadUserAndRole(req, res) {
  const user = await User.findById(req.params.userId);
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return {};
  }
  const role = rolesById.get(user.targetRoleId);
  if (!role) {
    res.status(400).json({ error: 'Choose a target role first' });
    return {};
  }
  return { user, role };
}

exports.getQuestions = async (req, res, next) => {
  try {
    const { user, role } = await loadUserAndRole(req, res);
    if (!user) return;
    const picked = assess.selectQuestions(role);
    const covered = new Set(picked.map((q) => q.skillId));
    res.json({
      questions: picked.map(assess.publicQuestion),
      notAssessed: role.requirements.filter((r) => !covered.has(r.skillId)).map((r) => r.skillId),
      note: 'One question per skill is a screening estimate. Project proof builds confidence.',
    });
  } catch (e) {
    next(e);
  }
};

exports.submitDiagnostic = async (req, res, next) => {
  try {
    const { user, role } = await loadUserAndRole(req, res);
    if (!user) return;

    const byId = new Map(assess.selectQuestions(role).map((q) => [q.id, q]));
    const answers = new Map();
    for (const a of req.body.answers) {
      if (byId.has(a.questionId) && a.answer.trim()) answers.set(a.questionId, a.answer.trim());
    }
    if (!answers.size) return res.status(400).json({ error: 'Answer at least one question' });

    // Blank answers stay "not assessed" instead of counting as zero.
    const grades = [];
    const shortQs = [];
    for (const [id, answer] of answers) {
      const q = byId.get(id);
      if (q.type === 'mcq') grades.push(assess.gradeMcq(q, answer));
      else shortQs.push({ q, answer });
    }

    if (shortQs.length) {
      const { data, source } = await callJSON({
        name: 'grade-short',
        ...prompts.gradeShort(shortQs),
        schema: makeGradeSchema(shortQs.map((x) => x.q)),
        fallback: () => ({
          grades: shortQs.map(({ q, answer }) => assess.keywordFallback(q, answer)).filter(Boolean),
        }),
      });
      for (const g of data.grades) {
        grades.push({
          questionId: g.questionId,
          skillId: g.skillId,
          score: g.score,
          maxScore: 3,
          evidence: g.evidence,
          misconception: g.misconception || null,
          gradedBy: g.gradedBy || (source === 'ai' ? 'ai' : 'fallback'),
        });
      }
    }

    await initMatrix(user);
    const existing = new Map((await SkillMatrix.find({ userId: user._id }).lean()).map((r) => [r.skillId, r]));
    const levels = assess.computeSkillLevels(grades);

    // Keep the best demonstrated level, so a bad retake can't erase level earned through proof.
    const ops = levels.map(({ skillId, level, evidence }) => {
      const prev = existing.get(skillId)?.currentLevel;
      const next = prev == null ? level : Math.max(prev, level);
      return {
        updateOne: {
          filter: { userId: user._id, skillId },
          update: {
            $set: { currentLevel: next, evidenceNote: evidence },
            $push: { history: { level: next, source: 'diagnostic', evidence, at: new Date() } },
          },
        },
      };
    });
    if (ops.length) await SkillMatrix.bulkWrite(ops);

    await Attempt.create({
      userId: user._id,
      answers: [...answers].map(([questionId, answer]) => ({ questionId, answer })),
      grades,
    });

    user.diagnosticCompletedAt = new Date();
    await user.save();

    const roadmap = await generateRoadmap(user);
    res.json({
      answered: answers.size,
      levels,
      roadmapSource: roadmap.source,
      note: 'The diagnostic can show up to level 2. Level 3 has to be demonstrated through project proof.',
    });
  } catch (e) {
    next(e);
  }
};