const { Schema, model } = require('mongoose');

const claimedSkill = new Schema(
  {
    skillId: { type: String, required: true },
    claimedLevel: { type: Number, min: 1, max: 3, required: true }, // self-reported
  },
  { _id: false }
);

const recommendedPath = new Schema(
  {
    roleId: { type: String, required: true },
    fitReason: { type: String, default: '' },
    firstStep: { type: String, default: '' },
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    education: { type: String, trim: true, maxlength: 120, default: '' },
    interests: { type: [String], default: [] },
    selfReportedSkills: { type: [claimedSkill], default: [] },
    goalStatus: { type: String, enum: ['chosen', 'unsure'], default: 'unsure' },
    targetRoleId: { type: String, default: null },
    recommendedPaths: { type: [recommendedPath], default: [] },
    hoursPerWeek: { type: Number, min: 1, max: 60, default: 8 },
    targetWeeks: { type: Number, min: 2, max: 26, default: 8 },
    diagnosticCompletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = model('User', userSchema);