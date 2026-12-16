const mongoose = require("mongoose");
const { addRoundIndexes } = require("../round-indexes");

const RoomSchema = new mongoose.Schema(
  {
    room_id: {
      type: Number,
      required: [true, "Room id not valid."],
      minlength: 6,
      maxlength: 12,
    },
    room_start_time: {
      type: Number,
      required: [true, "Room start timing is required."],
    },
    room_close_time: {
      type: Number,
      required: [true, "Room close timing is required."],
    },
    room_bet_close_time: {
      type: Number,
      required: [true, "Room bet close timing is required."],
    },
    room_status: {
      type: Boolean,
      default: false,
    },
    winner_option: {
      type: Number,
      enum: [0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
      default: 0,
    },
    room_type: {
      type: String,
      required: true,
    },
    room_period: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

RoomSchema.index({ room_type: 1, room_id: 1 }, { unique: true });

// Set when the game is switched off mid-round: the round is never settled and its bets are refunded.
RoomSchema.add({ voided: { type: Boolean, default: false } });
addRoundIndexes(RoomSchema, { typed: true });
module.exports = mongoose.model("ColorRoom", RoomSchema);
