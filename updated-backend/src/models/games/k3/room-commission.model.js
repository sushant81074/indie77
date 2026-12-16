const mongoose = require("mongoose");

const K3lotreRoomCommissionSchema = new mongoose.Schema(
  {
    room_id: {
      type: mongoose.Types.ObjectId,
      ref: "K3lotreRoom",
      require: [true, "Room is required."],
    },
    user_id: {
      type: mongoose.Types.ObjectId,
      ref: "User",
      require: [true, "User is required."],
    },
    level: {
      type: Number,
      require: [true, "Level is required."],
    },
    commission_amount: {
      type: Number,
      require: [true, "Commission amount is required."],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "K3lotreRoomCommission",
  K3lotreRoomCommissionSchema
);
