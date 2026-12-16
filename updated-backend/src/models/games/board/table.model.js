const mongoose = require("mongoose");

// A multiplayer table (a lobby tier): what it costs to sit, how many play,
// the platform's fee from the pool and how the prize is split by rank.
const BoardTableSchema = new mongoose.Schema(
  {
    game: { type: String, required: true, default: "snakes" },
    name: { type: String, required: true, trim: true },
    entry: { type: Number, required: true, min: 1 },
    seats: { type: Number, required: true, enum: [2, 3, 4, 5, 6] },
    fee_pct: { type: Number, required: true, min: 0, max: 50, default: 10 },
    // Shares of the prize (pool less the fee) by finishing place; they add up to 1.
    prizes: { type: [Number], default: [1] },
    turn_seconds: { type: Number, default: 12, min: 5, max: 60 },
    max_missed: { type: Number, default: 3, min: 1, max: 10 },
    match_minutes: { type: Number, default: 8, min: 2, max: 180 },
    // Ludo: tokens each player brings home.
    tokens: { type: Number, default: 4, min: 1, max: 4 },
    // Rummy: what a point is worth (the entry is the 80 points a hand can lose at most).
    point_value: { type: Number, default: undefined },
    // Teen Patti: the entry is the boot; the most a blind stake can reach, and
    // the pot at which every hand still in is shown.
    chaal_limit: { type: Number, default: undefined },
    // Colour Clash: the rule set, "pool" or "points" money, and the most points a hand can cost.
    variant: { type: String, default: undefined },
    money: { type: String, enum: ["pool", "points"], default: undefined },
    max_points: { type: Number, default: undefined },
    // Poker Sit & Go: starting chips and minutes per blind level.
    chips: { type: Number, default: undefined },
    level_minutes: { type: Number, default: undefined },
    // Chess: each side's minutes on the clock and the seconds added after each move.
    clock_minutes: { type: Number, default: undefined },
    clock_increment: { type: Number, default: undefined },
    pot_limit: { type: Number, default: undefined },
    wait_seconds: { type: Number, default: 60, min: 15, max: 600 },
    enabled: { type: Boolean, default: true },
    sort: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "board_tables" }
);

module.exports = mongoose.model("BoardTable", BoardTableSchema);
