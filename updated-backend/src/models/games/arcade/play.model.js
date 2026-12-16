const mongoose = require("mongoose");

// One play of an arcade game: a slip settled at once (Color Prediction,
// Quick 3D, Thimbles, Four Aces), a single bet settled at once (Instant
// Lottery, Bingo Star), or a game played in steps until it ends (Coin Flip,
// Red Queen, the mines games, Twenty-One).
const arcadePlaySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    game: { type: String, required: true },
    // The original stake, and everything staked (Twenty-One doubles add to it).
    base: { type: Number, required: true },
    amount: { type: Number, required: true },
    rtp: { type: Number, required: true },
    status: { type: String, enum: ["active", "settled", "lost", "collected", "refunded"], default: "active" },
    // What the player chose (bets, picks, card, mines...).
    params: { type: mongoose.Schema.Types.Mixed, default: null },
    // Step games' full state (hidden parts such as mine positions included).
    state: { type: mongoose.Schema.Types.Mixed, default: null },
    // The draw (one-shot games) or the public view at the end.
    result: { type: mongoose.Schema.Types.Mixed, default: null },
    steps: { type: Number, default: 0 },
    // Payout as a multiple of the original stake.
    multiplier: { type: Number, default: 0 },
    payout: { type: Number, default: 0 },
  },
  { timestamps: true }
);

arcadePlaySchema.index({ user: 1, game: 1, status: 1 });
arcadePlaySchema.index({ game: 1, createdAt: -1 });

module.exports = mongoose.model("ArcadePlay", arcadePlaySchema);
