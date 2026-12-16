const mongoose = require("mongoose");

// Settings of the games run by the platform's own engines (crash games,
// card tables, Lines, Hi-Lo): one document per game `key`, created with defaults.
const gameConfigSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    enabled: { type: Boolean, default: true },
    // The admin's on/off switch (shared/game-switch.js): when and why it last changed.
    switched_at: { type: Date, default: null },
    switch_reason: { type: String, default: "" },
    switched_by: { type: String, default: null },
    // Return to player, e.g. 0.93.
    rtp: { type: Number, default: 0.93, min: 0.5, max: 0.99 },
    min_bet: { type: Number, default: 10 },
    max_bet: { type: Number, default: 10000 },
    // Largest single payout (rupees).
    max_win: { type: Number, default: 500000 },
    // Crash games and card tables: seconds to place bets before the round starts.
    betting_seconds: { type: Number, default: 7 },
    // Crash games: the admin's crash point for the next flight (null: random).
    next_crash: { type: Number, default: null },
    // Two-line crash games (Market Rush): the queued crash point of the second line.
    next_crash_b: { type: Number, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("GameConfig", gameConfigSchema);
