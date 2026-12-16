const mongoose = require("mongoose");

// A signed-in session's channel key (see core/secure-channel.js). One per
// login; a player's older ones are removed when they sign in elsewhere.
const secureSessionSchema = new mongoose.Schema(
  {
    sid: { type: String, required: true, unique: true },
    account: { type: mongoose.Types.ObjectId, required: true },
    kind: { type: String, enum: ["user", "admin"], required: true },
    // The AES-256-GCM key both sides derived (base64).
    key: { type: String, required: true },
    ip: { type: String },
    user_agent: { type: String },
    // Dropped 30 days after the last login with it (the refresh token's life).
    expires_at: { type: Date, required: true },
  },
  { timestamps: true }
);

secureSessionSchema.index({ account: 1, kind: 1 });
secureSessionSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("SecureSession", secureSessionSchema);
