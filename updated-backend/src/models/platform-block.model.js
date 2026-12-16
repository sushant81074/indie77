const mongoose = require("mongoose");

// The provider's blocklist: phone numbers and emails that may not use this
// panel (pushed whole by the control panel; core/blocklist.js).
const platformBlockSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["mobile", "email"], required: true },
    value: { type: String, required: true },
    reason: { type: String, default: null },
  },
  { timestamps: true }
);

platformBlockSchema.index({ kind: 1, value: 1 }, { unique: true });

module.exports = mongoose.model("PlatformBlock", platformBlockSchema);
