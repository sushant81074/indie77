const mongoose = require("mongoose");

const aviatorFlyingTimeSchema = new mongoose.Schema(
  {
    timeRange: {
      startTime: { type: String, required: true },
      endTime: { type: String, required: true },
    },
    flyRange: {
      minMultiplier: { type: Number, required: true },
      maxMultiplier: { type: Number, required: true },
    },
    activeDays: {
      type: [String],
      enum: [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ],
      default: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    notes: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AviatorFlyingTime", aviatorFlyingTimeSchema);
