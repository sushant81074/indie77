const mongoose = require("mongoose");

const commissionLevelSchema = new mongoose.Schema(
  {
    level_name: {
      type: String,
      default: "commission",
    },
    level: {
      type: Number,
      require: [true, "Level is required."],
    },
    commission: {
      type: Number,
      require: [true, "Commission percentage is not define."],
    },
    status: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("CommissionLevel", commissionLevelSchema);
