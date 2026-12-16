const mongoose = require("mongoose");
const { addRoundIndexes } = require("../round-indexes");
const card = mongoose.Schema({
  sno: {
    type: Number,
    required: [true, "not valid card."],
  },
  rank: {
    type: Number,
    default: null,
  },
  value_text: {
    type: String,
    required: [true, "not valid text"],
  },
  value_symbol: {
    type: String,
    required: [true, "not valid"],
  },
  suit_color: {
    type: String,
    required: [true, "not valid"],
  },
  unicode_char: {
    type: String,
    required: [true, "not valid"],
  },
  suit_text: {
    type: String,
    default: null,
  },
  suit_symbol: {
    type: String,
    default: null,
  },
});

const winnerDetailSchema = mongoose.Schema({
  andar_open_cards: {
    type: [card],
    default: [],
  },
  bahar_open_cards: {
    type: [card],
    default: [],
  },
  close_cards: {
    type: [card],
    default: [],
  },
  match_card: {
    type: card,
    default: null,
  },
});
const AndarBaharRoomSchema = new mongoose.Schema(
  {
    room_id: {
      type: Number,
      unique: true,
      required: [true, "Room id not valid."],
      minlength: 6,
      maxlength: 12,
    },
    open_card: {
      type: card,
      required: [true, "open card is required."],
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
      enum: [0, 1, 2],
      default: 0,
    },
    winner_detail: {
      type: winnerDetailSchema,
      default: {
        andar_open_cards: [],
        bahar_open_cards: [],
        close_cards: [],
        match_card: null,
      },
    },
  },
  { timestamps: true }
);

// Set when the game is switched off mid-round: the round is never settled and its bets are refunded.
AndarBaharRoomSchema.add({ voided: { type: Boolean, default: false } });
addRoundIndexes(AndarBaharRoomSchema);
module.exports = mongoose.model("AndarBaharRoom", AndarBaharRoomSchema);
