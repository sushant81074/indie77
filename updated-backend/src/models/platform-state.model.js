const mongoose = require("mongoose");

// The provider's switch for this panel (one document, key "state"); see core/platform.js.
const PlatformStateSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    level: { type: String, enum: ["active", "admin_locked", "suspended"], default: "active" },
    // Why (for the provider and the logs) and what people are told.
    reason: { type: String, default: "" },
    message: { type: String, default: "" },
    since: { type: Date, default: null },
    by: { type: String, default: "" },
  },
  { timestamps: true },
);

module.exports = mongoose.model("PlatformState", PlatformStateSchema);
