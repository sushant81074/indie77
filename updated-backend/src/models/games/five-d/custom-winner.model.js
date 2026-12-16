const mongoose = require("mongoose");

const fiveDCustomWinnerSchema = new mongoose.Schema(
  {
    room_id: {
      type: mongoose.Types.ObjectId,
      ref: "K3lotreRoom",
      require: [true, "Room is required."],
    },
    option: {
      type: Number,
      enum: Array.from({ length: 74 }, (_, i) => i + 1),
      require: [true, "Option is required."],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "5dCustomWinner",
  fiveDCustomWinnerSchema
);
