const mongoose = require("mongoose");

// Money on a blackjack round: a seat's bet, a double, a split hand's bet or
// insurance. Taken from the wallet when placed, paid when the round settles.
const BjBetSchema = new mongoose.Schema(
  {
    table: { type: mongoose.Schema.Types.ObjectId, ref: "BjTable", required: true },
    table_name: { type: String, default: "" },
    round_no: { type: Number, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    seat: { type: Number, required: true },
    // main | split | double | insurance
    kind: { type: String, required: true },
    amount: { type: Number, required: true },
    // active | won | lost | push | refunded
    status: { type: String, default: "active" },
    result: { type: String, default: null },
    payout: { type: Number, default: 0 },
    settled_at: { type: Date, default: null },
  },
  { timestamps: true }
);
BjBetSchema.index({ table: 1, round_no: 1 });
BjBetSchema.index({ user: 1, createdAt: -1 });
BjBetSchema.index({ status: 1 });

module.exports = mongoose.model("BjBet", BjBetSchema);
