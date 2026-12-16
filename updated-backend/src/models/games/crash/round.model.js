const mongoose = require("mongoose");

// One flight of a crash game. `crash_point` is decided when the round is
// created and only sent to players once the flight has crashed. Two-line
// games (Market Rush) have a second line with its own `crash_point_b`; each
// line crashes on its own and the round ends once both have.
const crashRoundSchema = new mongoose.Schema(
  {
    game: { type: String, required: true },
    round_no: { type: Number, required: true },
    status: { type: String, enum: ["betting", "flying", "crashed", "void"], default: "betting" },
    crash_point: { type: Number, required: true },
    crash_point_b: { type: Number, default: undefined },
    a_crashed: { type: Boolean, default: false },
    b_crashed: { type: Boolean, default: false },
    a_crashed_at: { type: Date },
    b_crashed_at: { type: Date },
    set_by_admin: { type: Boolean, default: false },
    betting_ends_at: { type: Date, required: true },
    started_at: { type: Date },
    crashed_at: { type: Date },
    // Totals, filled in when the round settles.
    bets: { type: Number, default: 0 },
    staked: { type: Number, default: 0 },
    paid: { type: Number, default: 0 },
  },
  { timestamps: true }
);

crashRoundSchema.index({ game: 1, round_no: 1 }, { unique: true });
crashRoundSchema.index({ game: 1, createdAt: -1 });

module.exports = mongoose.model("CrashRound", crashRoundSchema);
