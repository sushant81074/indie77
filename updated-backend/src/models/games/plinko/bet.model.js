const mongoose = require("mongoose");

const betDetails = mongoose.Schema(
  {
    userId: {
      type: mongoose.Types.ObjectId,
      ref: "User",
      required: true,
    },
    betType: {
      type: String,
      required: true,
    },
    bet_amount: {
      type: Number,
      required: true,
    },
    multiple_percentage: {
      type: Number,
      default: 0,
    },
    is_win: {
      type: Boolean,
      default: false,
    },
    // The drop itself: board, bounces (0 left / 1 right), landing slot and payout.
    rows: { type: Number },
    risk: { type: String, enum: ["low", "medium", "high"] },
    path: { type: [Number], default: undefined },
    slot: { type: Number },
    payout: { type: Number, default: 0 },
  },
  { timestamps: true }
);
betDetails.index({ userId: 1, createdAt: -1 });
betDetails.index({ createdAt: -1 });
module.exports = mongoose.model("betDetails", betDetails);
