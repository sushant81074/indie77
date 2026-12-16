const mongoose = require("mongoose");

// A voided bet: the admin cancelled it. "refund" put the player's wallet back
// to as if it was never placed; "forfeit" took back everything the bet paid
// (stake and winnings) and returned nothing. One per bet (the unique index makes a second
// void of the same bet impossible, whichever server handles it).
const betVoidSchema = new mongoose.Schema(
  {
    bet: { type: String, required: true, unique: true },
    user: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    game: { type: String, default: "" },
    reason: { type: String, required: true },
    mode: { type: String, enum: ["refund", "forfeit"], default: "refund" },
    // What the bet had moved before the void: stake taken, paid back.
    staked: { type: Number, default: 0 },
    returned: { type: Number, default: 0 },
    // The void's own entries: + credited back to the player, - taken back.
    adjustment: { main: { type: Number, default: 0 }, bonus: { type: Number, default: 0 } },
    // Whether the bet was still open (it was stopped from settling).
    was_open: { type: Boolean, default: false },
    admin: { type: mongoose.Types.ObjectId, ref: "Admin", default: null },
    ip: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

betVoidSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("BetVoid", betVoidSchema);
