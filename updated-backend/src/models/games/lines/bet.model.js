const mongoose = require("mongoose");

// One Lines bet: the targets, the values drawn and the payout.
const linesBetSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true },
    targets: { type: [Number], required: true },
    values: { type: [Number], required: true },
    multiplier: { type: Number, required: true },
    won: { type: Boolean, required: true },
    payout: { type: Number, default: 0 },
  },
  { timestamps: true }
);

linesBetSchema.index({ user: 1, createdAt: -1 });
linesBetSchema.index({ createdAt: -1 });

module.exports = mongoose.model("LinesBet", linesBetSchema);
