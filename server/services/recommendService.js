const { catalog, skillsById } = require('./catalog');

function recommendFallback(user) {
  const claimed = new Set(user.selfReportedSkills.map((s) => s.skillId));
  const words = user.interests
    .join(' ')
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((w) => w.length >= 2);

  const scored = catalog.roles
    .map((role) => {
      const skillNames = role.requirements.map((r) => skillsById.get(r.skillId).name);
      const haystack = `${role.name} ${role.description} ${skillNames.join(' ')}`.toLowerCase();
      const overlap = role.requirements.filter((r) => claimed.has(r.skillId)).length;
      const hits = words.filter((w) => haystack.includes(w)).length;
      return { role, overlap, score: overlap * 2 + hits };
    })
    .sort((a, b) => b.score - a.score);

  return {
    suggestions: scored.slice(0, 3).map(({ role, overlap }) => ({
      roleId: role.id,
      fitReason: overlap
        ? `You already list ${overlap} skill(s) this role uses, and it overlaps with your interests.`
        : 'It overlaps with the interests you listed.',
      firstStep: `Take the short diagnostic for ${role.name} to see where you stand.`,
    })),
  };
}

module.exports = { recommendFallback };