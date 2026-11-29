const SkillMatrix = require('../models/SkillMatrix');
const { rolesById } = require('./catalog');

// Creates (or refreshes) one SkillMatrix row per skill the target role needs.
// Never overwrites an existing currentLevel or history.
async function initMatrix(user) {
  const role = rolesById.get(user.targetRoleId);
  if (!role) return;
  const claimed = new Map(user.selfReportedSkills.map((s) => [s.skillId, s.claimedLevel]));

  const ops = role.requirements.map((req) => ({
    updateOne: {
      filter: { userId: user._id, skillId: req.skillId },
      update: {
        $set: { targetLevel: req.targetLevel, claimedLevel: claimed.get(req.skillId) || 0 },
        $setOnInsert: { currentLevel: null, evidenceNote: '', history: [] },
      },
      upsert: true,
    },
  }));
  if (ops.length) await SkillMatrix.bulkWrite(ops);
}

module.exports = { initMatrix };