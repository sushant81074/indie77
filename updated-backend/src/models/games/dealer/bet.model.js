const mongoose = require("mongoose");

// Money on one spot of a dealer-table round (ante, blind, play, pair plus,
// war, ...): taken from the wallet when placed, paid when the round settles.
const DealerBetSchema = new mongoose.Schema(
  {
    table: { type: mongoose.Schema.Types.ObjectId, ref: "DealerTable", required: true },
    game: { type: String, required: true },
    table_name: { type: String, default: "" },
    round_no: { type: Number, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    seat: { type: Number, required: true },
    spot: { type: String, required: true },
    amount: { type: Number, required: true },
    // active | won | lost | push | refunded | merged
    status: { type: String, default: "active" },
    outcome: { type: String, default: null },
    payout: { type: Number, default: 0 },
    settled_at: { type: Date, default: null },
  },
  { timestamps: true }
);
DealerBetSchema.index({ table: 1, round_no: 1 });
DealerBetSchema.index({ user: 1, createdAt: -1 });
DealerBetSchema.index({ status: 1 });

module.exports = mongoose.model("DealerBet", DealerBetSchema);
