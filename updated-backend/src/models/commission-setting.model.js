const mongoose = require("mongoose");

const commissionSettingSchema = new mongoose.Schema(
  {
    commissionProcess: {
      type: String,
      enum: ["deposit", "winning"],
      required: true,
    },
    commissionSetting: [
      {
        commissionLevel: { type: Number, required: true },
        commissionType: {
          type: String,
          enum: ["percentage", "rs"],
          required: true,
        },
        commissionAmount: { type: Number, required: true },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("CommissionSetting", commissionSettingSchema);
