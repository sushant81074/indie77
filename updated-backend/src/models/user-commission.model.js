const mongoose = require("mongoose");

const userCommisionSchema = new mongoose.Schema(
  {
    gameName: {
      type: String,
      require: [true, "Game name is required."],
    },
    user_id: {
      type: mongoose.Types.ObjectId,
      ref: "User",
      require: [true, "User id is required."],
    },
    level: {
      type: Number,
      require: [true, "Level is required."],
    },
    commission_amount: {
      type: Number,
      require: [true, "Commission amount is required."],
    },
    commission_by: {
      type: mongoose.Types.ObjectId,
      ref: "User",
      require: [true, "Commission by is required."],
    },
    betAmount: {
      type: Number,
      require: true,
    },
    isSettled: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("userCommission", userCommisionSchema);
