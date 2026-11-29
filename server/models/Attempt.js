const { Schema, model } = require('mongoose');

const attemptSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    kind: { type: String, enum: ['diagnostic'], default: 'diagnostic' },
    answers: [
      new Schema(
        { questionId: { type: String, required: true }, answer: { type: String, default: '' } },
        { _id: false }
      ),
    ],
    grades: [
      new Schema(
        {
          questionId: String,
          skillId: String,
          score: Number,
          maxScore: Number,
          evidence: String,
          misconception: { type: String, default: null },
          gradedBy: { type: String, enum: ['code', 'ai', 'fallback'], default: 'code' },
        },
        { _id: false }
      ),
    ],
  },
  { timestamps: true }
);

module.exports = model('Attempt', attemptSchema);