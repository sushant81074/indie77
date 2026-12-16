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
    room_status: {
      type: Boolean,
      default: false,
    },
    winner_option: {
      type: [Number],
      default: [],
    },
    outcome: {
      type: [Number],
      default: [],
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

// Set when the game is switched off mid-round: the round is never settled and its bets are refunded.
RoomSchema.add({ voided: { type: Boolean, default: false } });
// One round per number and room type: two instances opening the same round
// get a duplicate-key error (see shared/round-room.js), as in Win Go.
RoomSchema.index({ room_type: 1, room_id: 1 }, { unique: true });
addRoundIndexes(RoomSchema, { typed: true, winnerArray: true });
module.exports = mongoose.model("K3lotreRoom", RoomSchema);
