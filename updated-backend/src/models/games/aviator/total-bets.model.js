const mongoose = require("mongoose");
const validator = require("validator");

const aviatorTotalPlayHistory = new mongoose.Schema(
  {
    gameId: {
      type: Number,
      allowNull: false,
    },
    totalAmount: {
      type: Number,
      allowNull: false,
    },
    totalBets: {
      type: Number,
      default: 0,
    },
    cashoutWinnings: {
      type: Number,
      default: 0,
    },
    withoutWinnings: {
      type: Number,
      default: 0,
    },
    totalWinningsAmount: {
      type: Number,
      default: 0,
    },
    lossAmount: {
      type: Number,
      default: 0,
    },
    flyRange: {
      type: Number,
      default: 1.0,
    },
    betSequence: {
      type: [Number],
      default: [],
    },
    adminWinnings: {
      type: Number,
      default: 200
    }
  },
  { timestamps: true }
);

// Every flight tick updates the round by gameId, and the next round is
// numbered from findOne().sort({ gameId: -1 }).
aviatorTotalPlayHistory.index({ gameId: -1 });

module.exports = mongoose.model(
  "avitorTotalPlayHistory",
  aviatorTotalPlayHistory
);
