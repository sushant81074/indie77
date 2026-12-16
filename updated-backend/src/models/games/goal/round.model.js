const mongoose = require("mongoose");

// One Goal game: the pitch's hidden defenders are fixed at the bet; the
// ball moves forward one column per kick until a defender stops it, the
// player collects, or it reaches the goal.
const goalRoundSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true },
    rtp: { type: Number, required: true },
    difficulty: { type: String, enum: ["easy", "medium", "hard"], required: true },
    status: { type: String, enum: ["active", "lost", "collected", "refunded"], default: "active" },
    // defenders[c] = the rows holding a defender in column c.
    defenders: { type: [[Number]], required: true },
    // The rows the ball went through, one per cleared column (and the losing kick).
    path: { type: [Number], default: [] },
    cleared: { type: Number, default: 0 },
    multiplier: { type: Number, default: 0 },
    payout: { type: Number, default: 0 },
  },
  { timestamps: true }
);

goalRoundSchema.index({ user: 1, status: 1 });
goalRoundSchema.index({ createdAt: -1 });

module.exports = mongoose.model("GoalRound", goalRoundSchema);
