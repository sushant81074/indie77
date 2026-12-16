const mongoose = require("mongoose");

const k3lotreCustomWinnerSchema = new mongoose.Schema(
  {
    room_id: {
      type: mongoose.Types.ObjectId,
      ref: "K3lotreRoom",
      require: [true, "Room is required."],
    },
    option: {
      type: Number,
      enum: [
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
        21, 22, 23, 24, 25, 26, 27,
      ],
      require: [true, "Option is required."],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "k3lotreCustomWinner",
  k3lotreCustomWinnerSchema
);
