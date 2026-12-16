const mongoose = require("mongoose");

// One Hi-Lo game: from the bet until the player collects or guesses wrong.
const cardSchema = new mongoose.Schema({ rank: Number, suit: String }, { _id: false });
const hiloRoundSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true },
    status: { type: String, enum: ["active", "lost", "collected", "refunded"], default: "active" },
    card: { type: cardSchema, required: true },
    // The win so far as a multiple of the stake (0 before the first correct guess).
    multiplier: { type: Number, default: 0 },
    guesses: { type: Number, default: 0 },
    skips_left: { type: Number, default: 5 },
    steps: [
      {
        _id: false,
        choice: String,
        from: cardSchema,
        card: cardSchema,
        won: Boolean,
        multiplier: Number,
      },
    ],
    payout: { type: Number, default: 0 },
  },
  { timestamps: true }
);

hiloRoundSchema.index({ user: 1, status: 1 });
hiloRoundSchema.index({ createdAt: -1 });

module.exports = mongoose.model("HiloRound", hiloRoundSchema);
