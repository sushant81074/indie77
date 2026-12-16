const mongoose = require("mongoose");

// A multiplayer blackjack table (blackjack.engine.js): its settings and,
// live, the seats, the round being played, the shoe. Every change is a
// conditional update on `version`.
const BjTableSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    min_bet: { type: Number, required: true },
    max_bet: { type: Number, required: true },
    seat_count: { type: Number, required: true, enum: [1, 2, 3, 4, 5, 6] },
    bet_seconds: { type: Number, default: 15 },
    turn_seconds: { type: Number, default: 15 },
    enabled: { type: Boolean, default: true },
    sort: { type: Number, default: 0 },
    // Live. A seat: { user, name, state: playing | leaving, idle } or null.
    seats: { type: [mongoose.Schema.Types.Mixed], default: undefined },
    // betting | insurance | play | result
    phase: { type: String, default: "betting" },
    round_no: { type: Number, default: 0 },
    // This round's bets while betting: [{ seat, amount, id }].
    bets: { type: [mongoose.Schema.Types.Mixed], default: [] },
    round: { type: mongoose.Schema.Types.Mixed, default: null },
    shoe: { type: mongoose.Schema.Types.Mixed, default: null },
    // When the betting, insurance, the turn or the result on show ends (null: waiting for players).
    phase_ends_at: { type: Date, default: null },
    last: { type: mongoose.Schema.Types.Mixed, default: null },
    log: { type: [mongoose.Schema.Types.Mixed], default: [] },
    rounds_played: { type: Number, default: 0 },
    staked: { type: Number, default: 0 },
    paid: { type: Number, default: 0 },
    version: { type: Number, default: 0 },
  },
  { timestamps: true }
);
BjTableSchema.index({ "seats.user": 1 });

module.exports = mongoose.model("BjTable", BjTableSchema);
