const mongoose = require("mongoose");

const betDetails = mongoose.Schema(
  {
    userId: {
      type: mongoose.Types.ObjectId,
      ref: "User",
      required: true,
    },
    game_option: {
      type: Number,
      required: true,
    },
    bet_amount: {
      type: Number,
      required: true,
    },
    multiple_percentage_sequence: {
      type: Array,
      default: 0,
    },
    is_win: {
      type: Boolean,
      default: false,
    },
    // What the cash-out paid (stake included); 0 until cashed out.
    payout: { type: Number, default: 0 },
    is_cashout: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);
module.exports = mongoose.model("minesBetDetails", betDetails);
