const questions = require('../data/questionsCatalog.json');
const resources = require('../data/resourcesCatalog.json');
const projects = require('../data/projectsCatalog.json');

const byId = (arr) => new Map(arr.map((x) => [x.id, x]));
const groupBy = (arr, key) => {
  const m = new Map();
  for (const x of arr) {
    if (!m.has(x[key])) m.set(x[key], []);
    m.get(x[key]).push(x);
  }
  return m;
};

module.exports = {
  questions,
  questionsById: byId(questions),
  resourcesById: byId(resources),
  projectsById: byId(projects),
  resourcesBySkill: groupBy(resources, 'skillId'),
  projectsBySkill: groupBy(
    [...projects].sort((a, b) => a.level - b.level),
    'skillId'
  ),
};