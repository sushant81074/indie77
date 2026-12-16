const mongoose = require("mongoose");
const validator = require("validator");

const WalletSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Types.ObjectId,
      ref: "User",
      required: [true, "User is required."],
    },
    amount_type: {
      type: String,
      enum: ["cr", "dr"],
      default: "dr",
    },
    wallet_type: {
      type: String,
      enum: ["main", "bonus"],
      default: "main",
    },
    amount: {
      type: Number,
      required: [true, "Amount is required."],
      default: 0,
    },
    balance_before: {
      type: Number,
      required: true,
    },
    balance_after: {
      type: Number,
      required: true,
    },
    transaction_type: {
      type: String,
      enum: [
        "fund_request",
        "withdraw_request",
        "winning_amount",
        "referal",
        "fund_bonus",
        "bonus",
        "bet_amount",
        "withdraw_reject_refund",
        "bet_refund",
        "purchase_chip",
        "sell_chip",
        "bet_commission",
        "loss_amount",
        "fund_commission",
        "winning_commission",
        "direct_credit",
        "direct_debit",
        "upi_payment",
        "game_refund",
        "bet_void"
      ],
      default: "bet_amount",
    },
    // Shown on the player's statement (e.g. why a game refunded a stake).
    note: { type: String, default: "" },
    game: { type: String, default: "" },
    // The bet this entry belongs to ("<model>:<id>"), so a bet's stake, wins
    // and refunds can be found together (statements, voiding).
    bet: { type: String, default: null },
    // An outside service's id for the instruction that caused this entry
    // (the sportsbook's), so a repeated instruction can be recognised.
    ref: { type: String, default: null },
    is_withdrawable: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

WalletSchema.index({ user_id: 1, createdAt: -1 });
WalletSchema.index({ bet: 1 }, { sparse: true });
WalletSchema.index({ ref: 1 }, { sparse: true });
// The admin's all-bets list scans recent bet entries.
WalletSchema.index({ createdAt: -1 });

module.exports = mongoose.model("WalletTransaction", WalletSchema);
