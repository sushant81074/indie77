const mongoose = require("mongoose");

// Every ban and unban of a player, kept for the audit trail (never edited).
const banLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    // "ban", "unban", or "expired" (a temporary ban that ran out).
    action: { type: String, enum: ["ban", "unban", "expired"], required: true },
    reason: { type: String, default: null },
    until: { type: Date, default: null },
    admin: { type: mongoose.Types.ObjectId, ref: "Admin", default: null },
    ip: { type: String, default: null },
    // Live connections dropped by this ban (on the instance that handled it).
    kicked: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

banLogSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("BanLog", banLogSchema);
