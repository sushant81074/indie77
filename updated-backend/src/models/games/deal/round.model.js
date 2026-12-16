const mongoose = require("mongoose");

// One Banker's Deal round: bets until `betting_ends_at`, then the cases
// open on a fixed schedule from `started_at` (see deal.math.js) with the
// banker's offers in between, and the featured case is revealed at the end.
const dealRoundSchema = new mongoose.Schema(
  {
    round_no: { type: Number, required: true, unique: true },
    status: { type: String, enum: ["betting", "playing", "settled"], default: "betting" },
    betting_ends_at: { type: Date, required: true },
    started_at: { type: Date },
    // values[i] is case i+1's base value; `featured` the shared case's index;
    // `order` the other cases' indexes in opening order. Set at the start.
    values: { type: [Number], default: undefined },
    featured: { type: Number },
    order: { type: [Number], default: undefined },
    // The admin's chosen base value for the featured case (null: random).
    forced_value: { type: Number, default: null },
    settled_at: { type: Date },
    next_at: { type: Date },
    bets: { type: Number, default: 0 },
    staked: { type: Number, default: 0 },
    paid: { type: Number, default: 0 },
  },
  { timestamps: true }
);

dealRoundSchema.index({ createdAt: -1 });

module.exports = mongoose.model("DealRound", dealRoundSchema);
