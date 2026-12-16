const mongoose = require("mongoose");

const K3lotreBettingSchema = new mongoose.Schema(
  {
    room_id: {
      type: mongoose.Types.ObjectId,
      ref: "K3lotreRoom",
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
    select_format: {
      type: Array,
      default: [null],
    },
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

// Refunded because the game was switched off before the round settled.
K3lotreBettingSchema.add({ refunded: { type: Boolean, default: false } });
module.exports = mongoose.model("k3lotreBetting", K3lotreBettingSchema);
