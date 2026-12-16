const mongoose = require("mongoose");

// A bet on a crash game's flight. Classic games cash out (by hand or at
// `auto_cashout`); 5X Aviator bets carry a `prediction` instead.
const crashBetSchema = new mongoose.Schema(
  {
    game: { type: String, required: true },
    round_no: { type: Number, required: true },
    user: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    // Which of the player's two bet panels placed it.
    slot: { type: Number, enum: [1, 2], default: 1 },
    // Two-line games: the line backed ("a" Back, "b" Lay).
    line: { type: String, enum: ["a", "b"], default: undefined },
    amount: { type: Number, required: true },
    auto_cashout: { type: Number, default: null },
    prediction: {
      side: { type: String, enum: ["over", "under"] },
      target: { type: Number },
      odds: { type: Number },
    },
    status: { type: String, enum: ["active", "won", "lost", "cancelled", "refunded"], default: "active" },
    cashout_at: { type: Number, default: null },
    payout: { type: Number, default: 0 },
  },
  { timestamps: true }
);

crashBetSchema.index({ game: 1, round_no: 1, status: 1 });
crashBetSchema.index({ user: 1, game: 1, createdAt: -1 });

module.exports = mongoose.model("CrashBet", crashBetSchema);
