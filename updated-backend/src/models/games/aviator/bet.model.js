const mongoose = require("mongoose");
const validator = require("validator");

const aviatorBettingDetails = new mongoose.Schema(
  {
    userId: {
        type: mongoose.Types.ObjectId,
        ref: 'User',
        default: null
    },
    bettingAmount: {
      type: Number,
      default: 0,
    },
    gameId: {
        type: Number,
        allowNull: false
    },
    cahsoutBeforeFlewAway: {
      type: Boolean,
      default: false,
    },
    winingAmount: {
      type: Number,
      default: 0,
    },
    lossAmount: {
      type: Number,
      default: 0,
    },
    multiplyNumber: {
      type: Number,
      default: 1.0,
    }
  },
  { timestamps: true }
);

// Refunded because the game was switched off mid-flight.
aviatorBettingDetails.add({ refunded: { type: Boolean, default: false } });
// Cash out automatically when the plane reaches this multiplier (null: by hand).
aviatorBettingDetails.add({ autoCashout: { type: Number, default: null } });
module.exports = mongoose.model(
  "aviatorBettingDetails",
  aviatorBettingDetails
);
