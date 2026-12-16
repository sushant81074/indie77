const mongoose = require("mongoose");

// A Chemin de fer table (player-banked baccarat): its settings and, live,
// the seats, who holds the bank, the coup being played and the shoe
// (chemmy.engine.js). Amounts in rupees. Every change is a conditional
// update on `version`.
const ChemmyTableSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // A new bank is set between these; each punter stakes at least min_stake.
    min_bank: { type: Number, required: true },
    max_bank: { type: Number, required: true },
    min_stake: { type: Number, required: true },
    seat_count: { type: Number, required: true, enum: [2, 3, 4, 5, 6, 7] },
    // The platform's commission on what the banker wins from the punters.
    commission_pct: { type: Number, default: 5, min: 0, max: 10 },
    turn_seconds: { type: Number, default: 15 },
    enabled: { type: Boolean, default: true },
    sort: { type: Number, default: 0 },
    // Live. A seat: { user, name, state: playing | leaving, missed, joined_at } or null.
    seats: { type: [mongoose.Schema.Types.Mixed], default: undefined },
    // idle (fewer than two seated) | bank (the banker sets or passes the bank) |
    // offers (punters banco, stake or pass in turn) | play (a draw-or-stand
    // decision) | result (the coup's result on show).
    phase: { type: String, default: "idle" },
    banker: { type: Number, default: 0 },
    // A banker who won (or tied) may continue with this whole bank.
    carry: { type: Number, default: null },
    // The seat with "banco suivi" (lost a banco last coup: first call on the next).
    suivi: { type: Number, default: null },
    coup: { type: mongoose.Schema.Types.Mixed, default: null },
    coup_no: { type: Number, default: 0 },
    shoe: { type: mongoose.Schema.Types.Mixed, default: null },
    turn_ends_at: { type: Date, default: null },
    next_at: { type: Date, default: null },
    last: { type: mongoose.Schema.Types.Mixed, default: null },
    log: { type: [mongoose.Schema.Types.Mixed], default: [] },
    commission_total: { type: Number, default: 0 },
    coups_played: { type: Number, default: 0 },
    version: { type: Number, default: 0 },
  },
  { timestamps: true }
);

ChemmyTableSchema.index({ "seats.user": 1 });

module.exports = mongoose.model("ChemmyTable", ChemmyTableSchema);
