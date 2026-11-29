const catalog = require('../data/skillsCatalog.json');

const skillsById = new Map(catalog.skills.map((s) => [s.id, s]));
const rolesById = new Map(catalog.roles.map((r) => [r.id, r]));

// Fail fast at boot if the catalog references a skill that does not exist.
for (const role of catalog.roles) {
  for (const req of role.requirements) {
    if (!skillsById.has(req.skillId)) {
      throw new Error(`skillsCatalog: role "${role.id}" requires unknown skill "${req.skillId}"`);
    }
  }
}

module.exports = {
  catalog,
  skillsById,
  rolesById,
  isSkill: (id) => skillsById.has(id),
  isRole: (id) => rolesById.has(id),
};