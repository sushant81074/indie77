const mongoose = require("mongoose");

// A casino table played against the dealer (Three Card Poker, Ultimate Texas
// Hold'em, ...; dealer.engine.js): its settings and, live, the seats, the
// bets placed, the round being played. Every change is a conditional update
// on `version`.
const DealerTableSchema = new mongoose.Schema(
  {
    game: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    min_bet: { type: Number, required: true },
    max_bet: { type: Number, required: true },
    seat_count: { type: Number, required: true, min: 1, max: 7 },
    bet_seconds: { type: Number, default: 15 },
    decide_seconds: { type: Number, default: 15 },
    enabled: { type: Boolean, default: true },
    sort: { type: Number, default: 0 },
    // A seat: { user, name, state: playing | leaving, idle } or null.
    seats: { type: [mongoose.Schema.Types.Mixed], default: undefined },
    // betting | decide | result
    phase: { type: String, default: "betting" },
    round_no: { type: Number, default: 0 },
    // This round's bets while betting: [{ seat, spots: { ante: 10 }, ids: { ante: id, blind: id } }].
    bets: { type: [mongoose.Schema.Types.Mixed], default: [] },
    round: { type: mongoose.Schema.Types.Mixed, default: null },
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
DealerTableSchema.index({ game: 1, sort: 1 });
DealerTableSchema.index({ "seats.user": 1 });

module.exports = mongoose.model("DealerTable", DealerTableSchema);
