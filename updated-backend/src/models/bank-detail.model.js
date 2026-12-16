const mongoose = require("mongoose");
const validator = require("validator");

const BankSchema = new mongoose.Schema(
  {
    bank: {
      type: String,
      default: null,
    },
    ifsc_code: {
      type: String,
      default: null,
    },
    ac_no: {
      type: String,
      default: null,
    },
    ac_holder_name: {
      type: String,
      default: null,
    },
    is_default: {
      type: Boolean,
      default: 0,
    },
    is_deleted: {
      type: Boolean,
      default: 0,
    },
    is_active: {
      type: Boolean,
      default: 1,
    },
    qr_image: {
      type: String,
      default: null,
    },
    upi_id: {
      type: String,
      default: null,
    },
    wallet_type: {
      type: String,
      enum: ["usdt_bep", "bank_account", "usdt_trc"],
      default: "bank_account",
    },
    usdt_bep_address: {
      walletAddress: {
        type: String,
        default: null,
        validate: {
          validator: function (value) {
            return value === null || validator.isEthereumAddress(value);
          },
          message: (props) => {
            return props.value === null
              ? "usdt_bep20.walletAddress: Expected a string but received null"
              : "Invalid USDT BEP20 address";
          },
        },
      },
      image_path: { type: String, default: null },
    },
    usdt_trc_address: {
      walletAddress: {
        type: String,
        default: null,
        validate: {
          validator: function (value) {
            const trc20Regex = /^[T][A-Za-z1-9]{33}$/;
            return value === null || trc20Regex.test(value);
          },
          message: (props) => {
            return props.value === null
              ? "usdt_trc20.walletAddress: Expected a string but received null"
              : "Invalid USDT TRC20 address";
          },
        },
      },
      image_path: { type: String, default: null },
    },
    image_path: {
      type: String,
      default: null,
    },
    user_id: { type: mongoose.Types.ObjectId, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("BankDetail", BankSchema);
