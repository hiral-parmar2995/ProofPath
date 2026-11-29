const SkillMatrix = require('../models/SkillMatrix');
const Roadmap = require('../models/Roadmap');
const { rolesById, skillsById } = require('./catalog');
const { buildSkillView, rankPriorities } = require('./gapService');
const { resourcesBySkill, projectsBySkill, projectsById } = require('./dataCatalogs');
const { callJSON } = require('./llmService');
const { roadmapSchema } = require('./aiSchemas');
const prompts = require('./prompts');

const MAX_FOCUS_SKILLS = 6;

const parseWeeks = (s) => {
  const [a, b] = String(s).split('-').map(Number);
  const end = b || a;
  return { start: a, end, len: end - a + 1 };
};
const weeksLabel = (start, len) => (len > 1 ? `${start}-${start + len - 1}` : `${start}`);

const genericProofTask = (skillName, roleName) =>
  `Pick a small realistic problem from the ${roleName} role and solve it using ${skillName}. Submit your solution (code or steps) and 2-3 sentences explaining your approach.`;
const genericRubric = (skillName) =>
  `Score 2 if the solution is correct, complete and uses ${skillName} appropriately for the problem it states. Score 3 if it also handles edge cases or explains trade-offs. Score 1 if the idea is right but there are major gaps or errors. Score 0 if it is missing, off-topic or does not use ${skillName}.`;

// Gaps first (biggest weighted gap first), then skills that haven't been assessed yet.
function focusSkills(view) {
  const unassessed = view
    .filter((s) => s.status === 'not_assessed')
    .sort((a, b) => b.weight * b.targetLevel - a.weight * a.targetLevel);
  return [...rankPriorities(view), ...unassessed].slice(0, MAX_FOCUS_SKILLS);
}

function pickProject(skillId, level) {
  const pool = projectsBySkill.get(skillId) || []; // sorted ascending by level
  if (!pool.length) return null;
  const want = Math.min(3, level + 1);
  return pool.find((p) => p.level === want) || pool.find((p) => p.level >= want) || pool[pool.length - 1];
}

function pickResources(skillId, level, n = 3) {
  const pool = [...(resourcesBySkill.get(skillId) || [])];
  const want = Math.min(3, level + 1);
  return pool.sort((a, b) => Math.abs(a.level - want) - Math.abs(b.level - want)).slice(0, n);
}

function ruleBasedRoadmap(focus, { role, hoursPerWeek, targetWeeks }) {
  const weightOf = (s) => (s.gap ?? s.targetLevel) * s.weight;
  const total = focus.reduce((sum, s) => sum + weightOf(s), 0) || 1;
  return {
    summary: `A ${targetWeeks}-week plan that works through your biggest gaps for ${role.name} first.`,
    phases: focus.map((s) => {
      const level = s.currentLevel ?? 0;
      const weeks = Math.max(1, Math.round((targetWeeks * weightOf(s)) / total));
      return {
        focusSkillIds: [s.skillId],
        durationWeeks: weeks,
        why:
          s.currentLevel == null
            ? `${s.name} has not been measured yet; learn it, then submit proof to find your level. ${role.name} needs level ${s.targetLevel}.`
            : `${s.name}: level ${s.currentLevel} now, level ${s.targetLevel} needed for ${role.name}.`,
        estimatedHours: Math.round(weeks * hoursPerWeek * 0.8),
        resourceIds: pickResources(s.skillId, level).map((r) => r.id),
        projectId: pickProject(s.skillId, level)?.id ?? null,
      };
    }),
  };
}

// The single place that enforces roadmap invariants, for AI output and fallback alike.
function normalizePhases(raw, ctx) {
  const out = [];
  let week = 1;
  for (const p of raw.phases) {
    const focus = [...new Set(p.focusSkillIds.filter((id) => ctx.focusIds.has(id)))].slice(0, 3);
    if (!focus.length) continue;
    const remaining = ctx.targetWeeks - week + 1;
    if (remaining < 1) break;
    const dur = Math.min(p.durationWeeks, remaining);

    const primary = focus[0];
    const allowed = new Set(focus.flatMap((id) => (resourcesBySkill.get(id) || []).map((r) => r.id)));
    let resourceIds = [...new Set((p.resourceIds || []).filter((id) => allowed.has(id)))].slice(0, 4);
    if (!resourceIds.length) resourceIds = pickResources(primary, ctx.levelOf(primary)).map((r) => r.id);

    let project = p.projectId ? projectsById.get(p.projectId) : null;
    if (!project || !focus.includes(project.skillId)) project = pickProject(primary, ctx.levelOf(primary));

    out.push({
      phaseId: `p${out.length + 1}`,
      weeks: weeksLabel(week, dur),
      focusSkillIds: focus,
      why: p.why,
      estimatedHours: Math.max(1, Math.min(Math.round(p.estimatedHours), dur * ctx.hoursPerWeek)),
      resourceIds,
      projectId: project ? project.id : null,
      proofTask: project ? project.proofTask : genericProofTask(skillsById.get(primary).name, ctx.role.name),
      proofSkillId: project ? project.skillId : primary,
      status: 'pending',
    });
    week += dur;
  }
  return out;
}

async function loadView(user) {
  const role = rolesById.get(user.targetRoleId);
  const rows = await SkillMatrix.find({ userId: user._id }).lean();
  return { role, view: buildSkillView(role, rows, user.selfReportedSkills) };
}

async function generateRoadmap(user) {
  const { role, view } = await loadView(user);
  const focus = focusSkills(view);

  if (!focus.length) {
    return Roadmap.findOneAndUpdate(
      { userId: user._id },
      { $set: { summary: `You meet the assessed targets for ${role.name}. Submit project proof to deepen them.`, phases: [], source: 'fallback' }, $inc: { version: 1 } },
      { upsert: true, new: true }
    );
  }

  const levelById = new Map(view.map((s) => [s.skillId, s.currentLevel ?? 0]));
  const ctx = {
    role,
    hoursPerWeek: user.hoursPerWeek,
    targetWeeks: user.targetWeeks,
    focusIds: new Set(focus.map((s) => s.skillId)),
    levelOf: (id) => levelById.get(id) ?? 0,
  };

  const candidates = focus.map((s) => ({
    skillId: s.skillId,
    name: s.name,
    currentLevel: s.currentLevel,
    targetLevel: s.targetLevel,
    weight: s.weight,
    resources: (resourcesBySkill.get(s.skillId) || []).map((r) => ({ id: r.id, title: r.title, type: r.type, level: r.level })),
    projects: (projectsBySkill.get(s.skillId) || []).map((p) => ({ id: p.id, title: p.title, level: p.level })),
  }));

  const { data, source } = await callJSON({
    name: 'roadmap',
    ...prompts.roadmap({ role: role.name, hoursPerWeek: user.hoursPerWeek, targetWeeks: user.targetWeeks, candidates }),
    schema: roadmapSchema,
    fallback: () => ruleBasedRoadmap(focus, ctx),
  });

  let phases = normalizePhases(data, ctx);
  let finalSource = source;
  let summary = data.summary;
  if (!phases.length) {
    const fb = ruleBasedRoadmap(focus, ctx);
    phases = normalizePhases(fb, ctx);
    finalSource = 'fallback';
    summary = fb.summary;
  }

  return Roadmap.findOneAndUpdate(
    { userId: user._id },
    { $set: { summary, phases, source: finalSource }, $inc: { version: 1 } },
    { upsert: true, new: true }
  );
}

// Deterministic adaptation after new evidence: drop met skills, re-pick projects, reorder by
// remaining gap, re-lay the weeks. No AI call, so the dashboard updates instantly.
async function adaptRoadmap(user) {
  const roadmap = await Roadmap.findOne({ userId: user._id });
  if (!roadmap) return null;
  const { role, view } = await loadView(user);
  const byId = new Map(view.map((s) => [s.skillId, s]));

  const phases = roadmap.toObject().phases;
  const done = phases.filter((p) => p.status === 'done');
  const open = [];

  for (const p of phases.filter((x) => x.status !== 'done')) {
    const focus = p.focusSkillIds.filter((id) => byId.get(id) && byId.get(id).status !== 'met');
    if (!focus.length) continue; // every skill in this phase is now met
    p.focusSkillIds = focus;
    if (!focus.includes(p.proofSkillId)) {
      const primary = focus[0];
      const project = pickProject(primary, byId.get(primary).currentLevel ?? 0);
      p.projectId = project ? project.id : null;
      p.proofSkillId = project ? project.skillId : primary;
      p.proofTask = project ? project.proofTask : genericProofTask(skillsById.get(primary).name, role.name);
    }
    open.push(p);
  }

  const urgency = (p) => Math.max(...p.focusSkillIds.map((id) => byId.get(id).priority));
  open.sort((a, b) => urgency(b) - urgency(a));

  let week = 1;
  const relaid = [...done, ...open].map((p) => {
    const len = parseWeeks(p.weeks).len;
    const next = { ...p, weeks: weeksLabel(week, len) };
    week += len;
    return next;
  });
  roadmap.phases = relaid;
  await roadmap.save();
  return roadmap;
}

module.exports = { generateRoadmap, adaptRoadmap, genericRubric };