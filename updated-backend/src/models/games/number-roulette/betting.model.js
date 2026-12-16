const mongoose = require("mongoose");

const RoulleteBettingSchema = new mongoose.Schema(
  {
    room_id: {
      type: mongoose.Types.ObjectId,
      ref: "rouletteRoom",
      require: [true, "Room is not valid."],
    },
    user_id: {
      type: mongoose.Types.ObjectId,
      ref: "User",
      require: [true, "User is not valid."],
    },
    choose_option_id: {
      type: Array,
      require: [true, "Choose option is not valid."],
    },
    game_slug: { type: String, require: [true, "Game slug is not valid."] },
    bet_amount: {
      type: Number,
      require: [true, "Bet amount is required."],
    },
    platform_service_amt: {
      type: Number,
      require: [true, "Service amount is required."],
    },
    winning_amt: {
      type: Number,
      default: 0,
    },
    bettype: {
      type: String,
      require: [true, "Bet type is required."],
    }
  },
  { timestamps: true }
);

// Refunded because the game was switched off before the round settled.
RoulleteBettingSchema.add({ refunded: { type: Boolean, default: false } });
module.exports = mongoose.model("rouletteBetting", RoulleteBettingSchema);
