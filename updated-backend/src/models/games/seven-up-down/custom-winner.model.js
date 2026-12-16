const mongoose = require("mongoose");

const sevenUpAndDownCustomWinnerSchema = new mongoose.Schema(
  {
    room_id: {
      type: mongoose.Types.ObjectId,
      ref: "7up&downRoom",
      require: [true, "Room is required."],
    },
    option: {
      type: Number,
      enum: [1, 2, 3],
      require: [true, "Option is required."],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "sevenUpAndDownCustomWinner",
  sevenUpAndDownCustomWinnerSchema
);
