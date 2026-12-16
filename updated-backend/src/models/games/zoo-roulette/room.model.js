const mongoose = require("mongoose");
const { addRoundIndexes } = require("../round-indexes");

const ZooRouletteRoomSchema = new mongoose.Schema(
  {
    room_id: {
      type: Number,
      unique: true,
      required: [true, "Room id not valid."],
      minlength: 6,
      maxlength: 12,
    },
    room_start_time: {
      type: Number,
      require: [true, "Room start timing is required."],
    },
    room_close_time: {
      type: Number,
      require: [true, "Room close timing is required."],
    },
    room_bet_close_time: {
      type: Number,
      require: [true, "Room bet close timing is required."],
    },
    result_display_time: {
      type: Number,
      require: [true, "Result display timing is required."],
    },
    room_status: {
      type: Boolean,
      default: false,
    },
    winner_option: {
      type: Number,
      enum: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
      default: 0,
    },
  },
  { timestamps: true }
);

// Set when the game is switched off mid-round: the round is never settled and its bets are refunded.
ZooRouletteRoomSchema.add({ voided: { type: Boolean, default: false } });
addRoundIndexes(ZooRouletteRoomSchema, { dueField: "result_display_time" });
module.exports = mongoose.model("ZooRouletteRoom", ZooRouletteRoomSchema);
