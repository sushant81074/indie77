const mongoose = require("mongoose");

const transactionsSchema = mongoose.Schema({
  user_id: {
    type: mongoose.Types.ObjectId,
    ref: "User",
    required: [true, "User is required."],
  },
  transaction_id:{
    type:String,
    required:true
  },
  amount: {
    type: Number,
    required: [true, "Amount is required."],
    default: 0,
  },
  status: {
    type: String,
    enum: ["pending", "failed", "completed"],
    default: "pending",
  },
  is_wallet_updated: {
    type: Boolean,
    default: false,
  },
});

module.exports = mongoose.model("Transactions", transactionsSchema);
