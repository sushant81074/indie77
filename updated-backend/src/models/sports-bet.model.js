const mongoose = require("mongoose");

// A sports bet as this API knows it. The bet itself (market, price, result)
// lives in the sportsbook service; this is the record its wallet entries hang
// on, so statements and the admin's bet list can show it like any other bet.
const SportsBetSchema = new mongoose.Schema(
  {
    // The sportsbook's id for the bet.
    ref: { type: String, required: true, unique: true },
    user: { type: mongoose.Types.ObjectId, ref: "User", required: true, index: true },
    // "Match · Market · Selection", as the player saw it.
    description: { type: String, default: "" },
    // Taken from the wallet for the bet, and returned to it (wins and refunds).
    amount: { type: Number, default: 0 },
    payout: { type: Number, default: 0 },
    status: { type: String, enum: ["active", "won", "lost", "refunded", "cancelled"], default: "active" },
  },
  { timestamps: true },
);

module.exports = mongoose.model("SportsBet", SportsBetSchema);
