const mongoose = require("mongoose");

// One player's stake in a multiplayer match: the bet their wallet entries
// point to ("BoardEntry:<id>"). active until the match is settled or refunded.
const BoardEntrySchema = new mongoose.Schema(
  {
    game: { type: String, required: true },
    match: { type: mongoose.Schema.Types.ObjectId, ref: "BoardMatch", required: true },
    table: { type: mongoose.Schema.Types.ObjectId, ref: "BoardTable", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true },
    status: { type: String, enum: ["active", "won", "lost", "refunded"], default: "active" },
    rank: { type: Number, default: null },
    payout: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "board_entries" }
);
BoardEntrySchema.index({ user: 1, createdAt: -1 });
BoardEntrySchema.index({ match: 1 });

module.exports = mongoose.model("BoardEntry", BoardEntrySchema);
