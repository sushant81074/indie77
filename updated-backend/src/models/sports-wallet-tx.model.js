const mongoose = require("mongoose");

// One wallet instruction received from the sportsbook. `tx_id` is unique, so
// an instruction that is sent again (a retry after a timeout) is answered from
// this record instead of moving money a second time.
const SportsWalletTxSchema = new mongoose.Schema(
  {
    tx_id: { type: String, required: true, unique: true },
    kind: { type: String, enum: ["debit", "credit", "cancel"], required: true },
    user: { type: mongoose.Types.ObjectId, ref: "User" },
    bet_ref: { type: String, default: "" },
    amount: { type: Number, default: 0 },
    // For a cancel: the debit it withdraws.
    target_tx_id: { type: String, default: null, index: true },
    // pending: being applied · applied · refused (see `code`).
    status: { type: String, enum: ["pending", "applied", "refused"], default: "pending" },
    code: { type: String, default: null },
    message: { type: String, default: null },
    // Set on a debit once a cancel has paid it back.
    refunded_by: { type: String, default: null },
  },
  { timestamps: true },
);

module.exports = mongoose.model("SportsWalletTx", SportsWalletTxSchema);
