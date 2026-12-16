const mongoose = require("mongoose");

const GameSetting = mongoose.Schema(
  {
    bet_option: {
      type: Number,
      required: [true, "Game name is required."],
    },
    calculationDuarationInSeconds: {
      type: Number,
      required: [true, "Please Enter calculation Duaration in seconds."],
    },
    bet_option_status: {
      type: Boolean,
      required: [true, "Game status is required."],
    },
    multipication_sequense: {
      type: Array,
      default: [],
    },
    reserveFund: {
      type: Number,
      required: [true, "Reserve fund is required"],
    },
    referral_bet_commission_level: {
      type: Number,
      default: 0,
    },
    referral_bet_commission_status: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);
module.exports = mongoose.model("minesGameSetting", GameSetting);
