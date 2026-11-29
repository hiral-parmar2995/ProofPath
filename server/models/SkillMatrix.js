const { Schema, model } = require('mongoose');

const historyEntry = new Schema(
  {
    level: { type: Number, min: 0, max: 3, required: true },
    source: { type: String, enum: ['diagnostic', 'proof'], required: true },
    evidence: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const skillMatrixSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    skillId: { type: String, required: true },
    claimedLevel: { type: Number, min: 0, max: 3, default: 0 },
    currentLevel: { type: Number, min: 0, max: 3, default: null }, // null = not assessed
    targetLevel: { type: Number, min: 0, max: 3, required: true },
    evidenceNote: { type: String, default: '' },
    history: { type: [historyEntry], default: [] },
  },
  { timestamps: true }
);

skillMatrixSchema.index({ userId: 1, skillId: 1 }, { unique: true });

module.exports = model('SkillMatrix', skillMatrixSchema);