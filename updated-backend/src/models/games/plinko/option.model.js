const mongoose = require("mongoose");

const options = mongoose.Schema(
  {
    total_set_number: {
      type: Number,
      default: 0,
    },
    option_type: {
      type: String,
      enum: ["green", "yellow", "red"],
    },
    option_list: {
      type: Array,
      default: ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"],
    },
    option_percentage: {
      type: Array,
      default: [
        "0.0",
        "0.1",
        "0.3",
        "0.5",
        "0.6",
        "0.7",
        "1.0",
        "1.3",
        "1.5",
        "2.0",
      ],
    },
  },
  { timestamps: true }
);
module.exports = mongoose.model("options", options);
