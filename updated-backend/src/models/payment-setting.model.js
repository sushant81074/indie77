const mongoose = require("mongoose");
const validator = require("validator");

const paymentSettingSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: [true, "Payment Type is required."],
    },
    commission: {
      type: Number,
      default: 0,
    },
    min_withdrawal_amount: {
      type: Number,
      default: 0,
    },
    max_withdrawal_amount: {
      type: Number,
      default: 0,
    },
    min_fund_amount: {
      type: Number,
      default: 0,
    },
    max_fund_amount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PaymentSetting", paymentSettingSchema);
