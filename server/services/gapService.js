const { skillsById } = require('./catalog');

// Builds the per-skill view for a role, in the role's catalog order.
function buildSkillView(role, matrixRows, selfReported) {
  const rowBySkill = new Map(matrixRows.map((m) => [m.skillId, m]));
  const claimed = new Map((selfReported || []).map((s) => [s.skillId, s.claimedLevel]));

  return role.requirements.map((req) => {
    const row = rowBySkill.get(req.skillId);
    const skill = skillsById.get(req.skillId);
    const current = row && row.currentLevel != null ? row.currentLevel : null;
    const gap = current == null ? null : Math.max(0, req.targetLevel - current);
    const status = current == null ? 'not_assessed' : gap === 0 ? 'met' : 'gap';

    return {
      skillId: req.skillId,
      name: skill.name,
      category: skill.category,
      weight: req.weight,
      claimedLevel: claimed.get(req.skillId) ?? 0,
      currentLevel: current,
      targetLevel: req.targetLevel,
      gap,
      status,
      priority: gap == null ? 0 : gap * req.weight,
      evidenceNote: row ? row.evidenceNote : '',
      history: row ? row.history : [],
    };
  });
}

// Assessed gaps first, biggest weighted gap first. "Not assessed" skills come last.
function rankPriorities(view) {
  return view
    .filter((s) => s.status === 'gap')
    .sort((a, b) => b.priority - a.priority || b.targetLevel - a.targetLevel);
}

module.exports = { buildSkillView, rankPriorities };