const mongoose = require("mongoose");
const validator = require("validator");

const numberControlSchema = mongoose.Schema(
  {
    numberSlug: {
      type: String,
      required: true,
    },
    number_series: {
      type: [Number],
      default: Array.from({ length: 100 }, (_, i) => i + 1),
    },
    is_active: {
      type: Boolean,
      default: true,
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("numberControl", numberControlSchema);
