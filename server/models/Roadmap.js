const { Schema, model } = require('mongoose');

const phaseSchema = new Schema(
  {
    phaseId: { type: String, required: true },
    weeks: { type: String, required: true }, // e.g. "1-3"
    focusSkillIds: { type: [String], default: [] },
    why: { type: String, default: '' },
    estimatedHours: { type: Number, default: 0 },
    resourceIds: { type: [String], default: [] }, // joined to real links by the server
    projectId: { type: String, default: null },
    proofTask: { type: String, default: '' },
    proofSkillId: { type: String, default: null },
    status: { type: String, enum: ['pending', 'proof_submitted', 'done'], default: 'pending' },
    completedAt: { type: Date, default: null },
  },
  { _id: false }
);

const roadmapSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    summary: { type: String, default: '' },
    phases: { type: [phaseSchema], default: [] },
    source: { type: String, enum: ['ai', 'fallback'], default: 'ai' },
    version: { type: Number, default: 1 }, // bumped on each regeneration
  },
  { timestamps: true }
);

module.exports = model('Roadmap', roadmapSchema);