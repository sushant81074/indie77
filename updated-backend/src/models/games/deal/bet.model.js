const mongoose = require("mongoose");

// A player's stake on a Banker's Deal round: either dealt (took an offer,
// paid at once) or kept to the end (paid the featured case's value).
const dealBetSchema = new mongoose.Schema(
  {
    round_no: { type: Number, required: true },
    user: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true },
    rtp: { type: Number, required: true },
    status: { type: String, enum: ["active", "dealt", "settled", "cancelled", "refunded"], default: "active" },
    // The offer taken (times the stake) and the stage it came at.
    deal_offer: { type: Number, default: null },
    deal_stage: { type: Number, default: null },
    payout: { type: Number, default: 0 },
  },
  { timestamps: true }
);

dealBetSchema.index({ round_no: 1, user: 1, status: 1 });
dealBetSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("DealBet", dealBetSchema);
