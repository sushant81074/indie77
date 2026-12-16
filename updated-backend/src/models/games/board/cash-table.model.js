const mongoose = require("mongoose");

// A poker cash table (no-limit Hold'em): its settings and, live, its seats
// and the hand being played (pokercash.engine.js). Chips are counted in
// paise. Every change is a conditional update on `version`.
// The shape of a taken seat (stored as plain data, null when the seat is empty).
const SeatSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, default: "" },
    session: { type: mongoose.Schema.Types.ObjectId, ref: "PokerCashSession", required: true },
    // Chips in paise (the hand being played holds those in front of the player).
    stack: { type: Number, default: 0 },
    // playing; sitting_out (skipped by the deal, after missed turns or with no chips); leaving (cashes out when the hand ends).
    state: { type: String, enum: ["playing", "sitting_out", "leaving"], default: "playing" },
    missed: { type: Number, default: 0 },
    sat_out_at: { type: Date, default: null },
    joined_at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const PokerCashTableSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // Blinds and buy-ins in rupees; the rake as a share of each pot that sees a flop, capped.
    small: { type: Number, required: true },
    big: { type: Number, required: true },
    min_buy: { type: Number, required: true },
    max_buy: { type: Number, required: true },
    seat_count: { type: Number, required: true, enum: [2, 3, 4, 5, 6] },
    // holdem (no limit) or omaha (pot limit, four hole cards).
    game: { type: String, enum: ["holdem", "omaha"], default: "holdem" },
    rake_pct: { type: Number, default: 5, min: 0, max: 10 },
    rake_cap: { type: Number, default: 0 },
    turn_seconds: { type: Number, default: 20 },
    enabled: { type: Boolean, default: true },
    sort: { type: Number, default: 0 },
    // Live.
    // One entry per seat: a seat (shaped like SeatSchema) or null when empty.
    seats: { type: [mongoose.Schema.Types.Mixed], default: undefined },
    hand: { type: mongoose.Schema.Types.Mixed, default: null },
    button: { type: Number, default: 0 },
    hand_no: { type: Number, default: 0 },
    // Between hands: when the next is dealt (null: waiting for players).
    next_at: { type: Date, default: null },
    turn_ends_at: { type: Date, default: null },
    last: { type: mongoose.Schema.Types.Mixed, default: null },
    log: { type: [mongoose.Schema.Types.Mixed], default: [] },
    rake_total: { type: Number, default: 0 },
    hands_played: { type: Number, default: 0 },
    version: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "poker_cash_tables" }
);

module.exports = mongoose.model("PokerCashTable", PokerCashTableSchema);
module.exports.SeatSchema = SeatSchema;
