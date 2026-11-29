const { Schema, model } = require('mongoose');

module.exports = model(
  'Account',
  new Schema(
    {
      email: { type: String, required: true, unique: true, lowercase: true, trim: true },
      passwordHash: { type: String, required: true },
      userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    },
    { timestamps: true }
  )
);