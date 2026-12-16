const mongoose = require("mongoose");

const ColorBettingSchema = new mongoose.Schema(
  {
    room_id: {
      type: mongoose.Types.ObjectId,
      ref: "ColorRoom",
      require: [true, "Room is not valid."],
    },
    user_id: {
      type: mongoose.Types.ObjectId,
      ref: "User",
      require: [true, "User is not valid."],
    },
    choose_option_id: {
      type: Number,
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
  },
  { timestamps: true }
);

// Set when the bet is refunded or voided (never paid after that).
ColorBettingSchema.add({ refunded: { type: Boolean, default: false } });

module.exports = mongoose.model("NumberBetting", ColorBettingSchema);
