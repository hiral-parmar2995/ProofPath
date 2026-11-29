const { catalog, isSkill } = require('../services/catalog');
const questions = require('../data/questionsCatalog.json');
const resources = require('../data/resourcesCatalog.json');
const projects = require('../data/projectsCatalog.json');
const interview = require('../data/interviewCatalog.json');

const errors = [];
const err = (m) => errors.push(m);
const dupes = (arr, name) => {
  const seen = new Set();
  arr.forEach((x) => (seen.has(x.id) ? err(`${name}: duplicate id ${x.id}`) : seen.add(x.id)));
};
dupes(questions, 'questions'); dupes(resources, 'resources'); dupes(projects, 'projects');

for (const q of questions) {
  if (!isSkill(q.skillId)) err(`question ${q.id}: unknown skill ${q.skillId}`);
  if (q.type === 'mcq') {
    if (!Array.isArray(q.options) || q.options.length < 2) err(`question ${q.id}: needs options`);
    else if (!Number.isInteger(q.answerKey) || q.answerKey < 0 || q.answerKey >= q.options.length) err(`question ${q.id}: bad answerKey`);
  } else if (q.type === 'short') {
    if (!q.rubric) err(`question ${q.id}: short question needs a rubric`);
    if (!q.keywords?.length) err(`question ${q.id}: short question needs fallback keywords`);
  } else err(`question ${q.id}: unknown type ${q.type}`);
}
for (const r of resources) {
  if (!isSkill(r.skillId)) err(`resource ${r.id}: unknown skill`);
  if (!/^https:\/\//.test(r.url)) err(`resource ${r.id}: url must be https`);
}
for (const p of projects) {
  if (!isSkill(p.skillId)) err(`project ${p.id}: unknown skill`);
  if (!p.proofTask || !p.proofRubric) err(`project ${p.id}: missing proofTask or proofRubric`);
}
for (const [roleId, items] of Object.entries(interview)) {
  if (!catalog.roles.some((r) => r.id === roleId)) err(`interview: unknown role ${roleId}`);
  items.forEach((i) => i.skillIds.forEach((s) => !isSkill(s) && err(`interview ${i.id}: unknown skill ${s}`)));
}

// Coverage: every skill a role needs must have a question, resources and a project deep enough.
for (const role of catalog.roles) {
  for (const req of role.requirements) {
    const s = req.skillId;
    if (!questions.some((q) => q.skillId === s)) err(`${role.id}/${s}: no diagnostic question`);
    if (resources.filter((r) => r.skillId === s).length < 2) err(`${role.id}/${s}: fewer than 2 resources`);
    const maxProj = Math.max(0, ...projects.filter((p) => p.skillId === s).map((p) => p.level));
    if (maxProj < Math.min(3, req.targetLevel)) err(`${role.id}/${s}: needs a level ${req.targetLevel} project (best is ${maxProj})`);
  }
}

if (errors.length) { console.error(errors.map((e) => 'x ' + e).join('\n')); process.exit(1); }
console.log(`OK: ${questions.length} questions, ${resources.length} resources, ${projects.length} projects`);