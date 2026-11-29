const User = require('../models/User');
const SkillMatrix = require('../models/SkillMatrix');
const Roadmap = require('../models/Roadmap');
const Proof = require('../models/Proof');
const { skillsById } = require('../services/catalog');
const { projectsById } = require('../services/dataCatalogs');
const { callJSON, AiUnavailableError } = require('../services/llmService');
const { proofSchema } = require('../services/aiSchemas');
const { proofFallback } = require('../services/proofFallback');
const { adaptRoadmap, genericRubric } = require('../services/roadmapService');
const prompts = require('../services/prompts');

exports.submitProof = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const roadmap = await Roadmap.findOne({ userId: user._id });
    if (!roadmap) return res.status(400).json({ error: 'Generate your roadmap first' });
    const phase = roadmap.phases.find((p) => p.phaseId === req.body.phaseId);
    if (!phase) return res.status(404).json({ error: 'Phase not found' });

    const skillId = phase.proofSkillId;
    const skill = skillsById.get(skillId);
    const row = await SkillMatrix.findOne({ userId: user._id, skillId });
    const before = row?.currentLevel ?? 0;
    const project = phase.projectId ? projectsById.get(phase.projectId) : null;
    const rubric = project?.proofRubric || genericRubric(skill.name);

    // AI grades first. If it is down, a rule-based check covers the demo tasks only.
    const { data, source } = await callJSON({
      name: 'grade-proof',
      ...prompts.proof({ skillName: skill.name, task: phase.proofTask, rubric, submission: req.body.submission }),
      schema: proofSchema,
      fallback: () => {
        const r = proofFallback(phase.projectId, req.body.submission);
        if (!r) throw new AiUnavailableError('Grading for this task needs the AI, which is unavailable right now. Try again later.');
        return r;
      },
    });

    // The grader scores the work. The server decides what that does to the level.
    // Score 2 = meets the rubric for this project's level; 1 = one level below; 0 = nothing shown.
    const projLevel = project ? project.level : 2;
    const earned = data.score >= 2 ? projLevel : data.score === 1 ? Math.max(0, projLevel - 1) : 0;
    const firstMeasure = row?.currentLevel == null; // first real measurement can jump; later ones rise +1 at most
    let after = before;
    if (phase.status !== 'done' && earned > before) {
      after = firstMeasure ? earned : Math.min(before + 1, earned);
    }

    await Proof.create({
      userId: user._id,
      phaseId: phase.phaseId,
      skillId,
      submission: req.body.submission,
      score: data.score,
      evidence: data.evidence,
      feedback: data.feedback,
      nextSuggestion: data.nextSuggestion,
      levelBefore: before,
      levelAfter: after,
      gradedBy: source,
    });

    await SkillMatrix.updateOne(
      { userId: user._id, skillId },
      {
        $set: { currentLevel: after, evidenceNote: data.evidence },
        $push: { history: { level: after, source: 'proof', evidence: data.evidence, at: new Date() } },
      }
    );

    if (phase.status !== 'done') {
      phase.status = data.score >= 2 ? 'done' : 'proof_submitted';
      if (phase.status === 'done') phase.completedAt = new Date();
      await roadmap.save();
    }
    await adaptRoadmap(user);

    res.json({
      proof: {
        skillId,
        skillName: skill.name,
        score: data.score,
        evidence: data.evidence,
        feedback: data.feedback,
        nextSuggestion: data.nextSuggestion,
        levelBefore: before,
        levelAfter: after,
        levelChanged: after > before,
        phaseStatus: phase.status,
        gradedBy: source,
      },
      note: 'Evidence-based estimate from your submitted work. Not independently verified.',
    });
  } catch (e) {
    next(e);
  }
};