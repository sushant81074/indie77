const mongoose = require("mongoose");

// A player's time at a poker cash table: what they bought in for (each top-up
// adds) and what they left with. Wallet entries point to it
// ("PokerCashSession:<id>"). open until they stand up.
const PokerCashSessionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    table: { type: mongoose.Schema.Types.ObjectId, ref: "PokerCashTable", required: true },
    table_name: { type: String, default: "" },
    buyin: { type: Number, default: 0 },
    cashout: { type: Number, default: 0 },
    hands: { type: Number, default: 0 },
    status: { type: String, enum: ["open", "closed"], default: "open" },
    closed_at: { type: Date, default: null },
  },
  { timestamps: true, collection: "poker_cash_sessions" }
);
PokerCashSessionSchema.index({ user: 1, status: 1 });

module.exports = mongoose.model("PokerCashSession", PokerCashSessionSchema);
