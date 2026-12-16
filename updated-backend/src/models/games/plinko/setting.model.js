const mongoose = require("mongoose");

const GameSetting = mongoose.Schema(
  {
    set_commision: {
      type: Number,
      required: [true, "Game name is required."],
    },
    calculationDuarationInSeconds: {
      type: String,
      required: [true, "Please Enter calculation Duaration in seconds."],
    },
    game_status: {
      type: Boolean,
      required: [true, "Game status is required."],
    },
    reserveFund: {
      type: Number,
      required: [true, "Reserve fund is required"],
    },
    // Limits per drop, in rupees.
    min_bet: { type: Number, default: 10 },
    max_bet: { type: Number, default: 10000 },
    max_payout: { type: Number, default: 1000000 },
  },
  { timestamps: true }
);
module.exports = mongoose.model("GameSetting", GameSetting);
