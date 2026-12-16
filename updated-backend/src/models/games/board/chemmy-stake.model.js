const mongoose = require("mongoose");

// Money on one Chemin de fer coup: the banker's bank or a punter's stake.
// Taken from the wallet when it is put up, paid back when the coup settles
// (or refunded if the coup doesn't happen). `covered` is how much of a bank
// the punters matched (the rest goes straight back).
const ChemmyStakeSchema = new mongoose.Schema(
  {
    table: { type: mongoose.Schema.Types.ObjectId, ref: "ChemmyTable", required: true },
    table_name: { type: String, default: "" },
    coup_no: { type: Number, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    seat: { type: Number, required: true },
    role: { type: String, enum: ["banker", "punter"], required: true },
    amount: { type: Number, required: true },
    covered: { type: Number, default: null },
    banco: { type: Boolean, default: false },
    // active (on the table) | won | lost | push | refunded
    status: { type: String, default: "active" },
    payout: { type: Number, default: 0 },
    commission: { type: Number, default: 0 },
    settled_at: { type: Date, default: null },
  },
  { timestamps: true }
);

ChemmyStakeSchema.index({ table: 1, coup_no: 1 });
ChemmyStakeSchema.index({ user: 1, createdAt: -1 });
ChemmyStakeSchema.index({ status: 1 });

module.exports = mongoose.model("ChemmyStake", ChemmyStakeSchema);
