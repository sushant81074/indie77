const mongoose = require("mongoose");

// A player's stake on one bet of a table round (chips on the same bet add up).
const tableBetSchema = new mongoose.Schema(
  {
    game: { type: String, required: true },
    round_no: { type: Number, required: true },
    user: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    key: { type: String, required: true },
    amount: { type: Number, required: true },
    // What a win pays (times the stake), fixed when the bet was first placed.
    odds: { type: Number, required: true },
    status: { type: String, enum: ["active", "won", "push", "half", "lost", "cancelled", "refunded"], default: "active" },
    payout: { type: Number, default: 0 },
  },
  { timestamps: true }
);

tableBetSchema.index({ game: 1, round_no: 1, user: 1, key: 1, status: 1 });
tableBetSchema.index({ user: 1, game: 1, createdAt: -1 });

module.exports = mongoose.model("TableBet", tableBetSchema);
