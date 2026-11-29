const User = require('../models/User');
const SkillMatrix = require('../models/SkillMatrix');
const Roadmap = require('../models/Roadmap');
const { rolesById } = require('../services/catalog');
const { buildSkillView, rankPriorities } = require('../services/gapService');
const { resourcesById, projectsById } = require('../services/dataCatalogs');

// Joins real links and project details by ID. The AI never produces URLs.
// proofRubric is deliberately not exposed to the client.
const enrichPhase = (p) => {
  const proj = p.projectId ? projectsById.get(p.projectId) : null;
  return {
    ...p,
    resources: (p.resourceIds || [])
      .map((id) => resourcesById.get(id))
      .filter(Boolean)
      .map(({ id, title, url, type, level, verifiedAt }) => ({ id, title, url, type, level, verifiedAt })),
    project: proj ? { id: proj.id, title: proj.title, level: proj.level, brief: proj.brief } : null,
  };
};

exports.getDashboard = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId).lean();
    if (!user) return res.status(404).json({ error: 'User not found' });

    const userInfo = {
      id: user._id,
      name: user.name,
      hoursPerWeek: user.hoursPerWeek,
      targetWeeks: user.targetWeeks,
      recommendedPaths: user.recommendedPaths,
    };

    const role = rolesById.get(user.targetRoleId);
    if (!role) return res.json({ stage: 'choose_role', user: userInfo });

    const [rows, roadmap] = await Promise.all([
      SkillMatrix.find({ userId: user._id }).lean(),
      Roadmap.findOne({ userId: user._id }).lean(),
    ]);

    const skills = buildSkillView(role, rows, user.selfReportedSkills);
    const priorities = rankPriorities(skills);
    const assessedCount = skills.filter((s) => s.status !== 'not_assessed').length;
    const phases = roadmap ? roadmap.phases.map(enrichPhase) : [];
    const doneCount = phases.filter((p) => p.status === 'done').length;

    res.json({
      stage: user.diagnosticCompletedAt ? 'dashboard' : 'assessment',
      user: { ...userInfo, targetRole: { id: role.id, name: role.name } },

      // Q1: Where do I stand?
      whereIStand: {
        skills,
        assessedCount,
        totalSkills: skills.length,
        disclaimer:
          'Levels are estimates from this assessment and the proof you submit. They are not independently verified and do not predict career outcomes.',
      },

      // Q2: What do I need?
      whatINeed: { priorities },

      // Q3: What do I do next?
      whatToDoNext: {
        roadmap: roadmap
          ? { summary: roadmap.summary, source: roadmap.source, version: roadmap.version, phases }
          : null,
      },

      progress: {
        phasesDone: doneCount,
        phasesTotal: phases.length,
        hoursPlanned: phases.reduce((sum, p) => sum + (p.estimatedHours || 0), 0),
        skillsMet: skills.filter((s) => s.status === 'met').length,
      },
    });
  } catch (e) {
    next(e);
  }
};