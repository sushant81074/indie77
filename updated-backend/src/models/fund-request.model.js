const mongoose = require("mongoose");
const validator = require("validator");

const fundRquestSchema = new mongoose.Schema(
  {
    user_id: {
      type: mongoose.Types.ObjectId,
      ref: "User",
      required: [true, "User is required."],
    },
    amount: {
      type: Number,
      required: [true, "Amount is required."],
      default: 0,
    },
    image: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["under_process", "approved", "rejected"],
      default: "under_process",
    },
    utr_no: {
      type: String,
      default: null,
    },
    remarks: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("FundRequest", fundRquestSchema);
