const mongoose = require("mongoose");

// What the control panel did on this panel: state changes, admin accounts,
// and every change made through the admin tools on its behalf.
const PlatformLogSchema = new mongoose.Schema(
  {
    actor: { type: String, default: "" },
    action: { type: String, required: true },
    detail: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

PlatformLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model("PlatformLog", PlatformLogSchema);
