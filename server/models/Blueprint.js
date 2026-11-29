const { Schema, model } = require('mongoose');

module.exports = model(
  'Blueprint',
  new Schema(
    {
      queryKey: { type: String, index: true },
      roleId: { type: String, unique: true },
      data: Schema.Types.Mixed,
    },
    { timestamps: true }
  )
);