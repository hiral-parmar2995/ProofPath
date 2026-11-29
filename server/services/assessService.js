const { questions } = require('./dataCatalogs');
const { skillsById } = require('./catalog');

// A diagnostic is a screening signal. Level 3 has to be shown through project proof.
const DIAGNOSTIC_MAX_LEVEL = 2;
const MAX_QUESTIONS = 8;

// Deterministic: one question per skill (closest to "working" difficulty), in role order.
function selectQuestions(role) {
  const picked = [];
  for (const req of role.requirements) {
    const pool = questions
      .filter((q) => q.skillId === req.skillId)
      .sort((a, b) => Math.abs(a.difficulty - 2) - Math.abs(b.difficulty - 2) || a.id.localeCompare(b.id));
    if (pool.length) picked.push(pool[0]);
  }
  return picked.slice(0, MAX_QUESTIONS);
}

// Never expose answerKey, rubric or keywords to the client.
function publicQuestion(q) {
  return {
    id: q.id,
    skillId: q.skillId,
    skillName: skillsById.get(q.skillId)?.name || q.skillId,
    type: q.type,
    prompt: q.prompt,
    options: q.type === 'mcq' ? q.options : undefined,
    difficulty: q.difficulty,
  };
}

function gradeMcq(q, answer) {
  const idx = Number(answer);
  const correct = Number.isInteger(idx) && idx === q.answerKey;
  return {
    questionId: q.id,
    skillId: q.skillId,
    score: correct ? q.difficulty : 0,
    maxScore: 3,
    evidence: correct ? 'Chose the correct option.' : 'Chose an incorrect option.',
    misconception: null,
    gradedBy: 'code',
  };
}

// Used only when the AI grader is unavailable. Returns null if the question has no keywords.
function keywordFallback(q, answer) {
  if (!q.keywords || !q.keywords.length) return null;
  const lower = answer.toLowerCase();
  const hits = q.keywords.filter((k) => lower.includes(k.toLowerCase())).length;
  const ratio = hits / q.keywords.length;
  return {
    questionId: q.id,
    skillId: q.skillId,
    score: ratio >= 0.8 ? 2 : ratio >= 0.5 ? 1 : 0, // a keyword match can't show depth, so it caps at 2
    maxScore: 3,
    evidence: `Keyword check only (AI grader unavailable): matched ${hits} of ${q.keywords.length} expected terms.`,
    misconception: null,
    gradedBy: 'fallback',
  };
}

// grades -> [{ skillId, level, evidence }]
function computeSkillLevels(grades) {
  const bySkill = new Map();
  for (const g of grades) {
    if (!bySkill.has(g.skillId)) bySkill.set(g.skillId, []);
    bySkill.get(g.skillId).push(g);
  }
  return [...bySkill.entries()].map(([skillId, gs]) => {
    const avg = gs.reduce((sum, g) => sum + g.score, 0) / gs.length;
    return {
      skillId,
      level: Math.min(Math.round(avg), DIAGNOSTIC_MAX_LEVEL),
      evidence: gs.map((g) => g.evidence).join(' ').slice(0, 300),
    };
  });
}

module.exports = {
  DIAGNOSTIC_MAX_LEVEL,
  selectQuestions,
  publicQuestion,
  gradeMcq,
  keywordFallback,
  computeSkillLevels,
};