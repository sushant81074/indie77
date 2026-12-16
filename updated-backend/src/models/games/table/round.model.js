const mongoose = require("mongoose");

// One round of a card table: bets until `betting_ends_at`, then the deal
// (`result`), which players watch revealed until `next_at`.
const tableRoundSchema = new mongoose.Schema(
  {
    game: { type: String, required: true },
    round_no: { type: Number, required: true },
    // "closed": the game was switched off while it took bets (bets refunded, nothing dealt).
    status: { type: String, enum: ["betting", "settled", "closed"], default: "betting" },
    betting_ends_at: { type: Date, required: true },
    // The admin's chosen main result for this round (null: random).
    forced_outcome: { type: String, default: null },
    result: { type: mongoose.Schema.Types.Mixed, default: null },
    settled_at: { type: Date },
    reveal_ms: { type: Number, default: 0 },
    next_at: { type: Date },
    bets: { type: Number, default: 0 },
    staked: { type: Number, default: 0 },
    paid: { type: Number, default: 0 },
  },
  { timestamps: true }
);

tableRoundSchema.index({ game: 1, round_no: 1 }, { unique: true });
tableRoundSchema.index({ game: 1, createdAt: -1 });

module.exports = mongoose.model("TableRound", tableRoundSchema);
