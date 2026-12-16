const mongoose = require("mongoose");

// A shoe of cards for a table dealt from a real shoe (Baccarat Live): the
// shuffled cards, how far it has been dealt, the cut card, and every coup's
// result (the scoreboard roads are drawn from it). One shoe per game is
// "active"; when the cut card comes out, that coup is the shoe's last.
const shoeSchema = new mongoose.Schema(
  {
    game: { type: String, required: true },
    shoe_no: { type: Number, required: true },
    status: { type: String, enum: ["active", "done"], default: "active" },
    cards: { type: [String], required: true },
    pos: { type: Number, required: true },
    cut: { type: Number, required: true },
    burned: { type: [String], default: [] },
    // w: winner (p | b | t), pp / bp: pairs, p / b: totals, n: natural.
    road: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

shoeSchema.index({ game: 1, shoe_no: 1 }, { unique: true });
shoeSchema.index({ game: 1, status: 1 });

module.exports = mongoose.model("TableShoe", shoeSchema);
