const random = require("../../../../core/random");

// Robo Dice: the robot rolls a number from 000 to 999. Set the chance with
// the slider (2% to 95%, whole numbers of 10 out of 1000), then Roll Under
// (wins below the line) or Roll Over (wins above it). Pays rtp / chance:
// x1.86 at 50%.
const SPAN = 1000;
const MIN = 20;
const MAX = 950;

module.exports = {
  key: "robodice",
  name: "Robo Dice",
  kind: "single",
  info: () => ({ span: SPAN, min: MIN, max: MAX }),
  validate: (body) => {
    const side = String(body.side ?? "");
    const ways = Number(body.ways);
    if (!["under", "over"].includes(side)) return { error: "Choose Roll Under or Roll Over." };
    if (!Number.isInteger(ways) || ways < MIN || ways > MAX) return { error: "Set the chance from 2% to 95%." };
    return { params: { side, ways } };
  },
  maxMultiplier: (p, rtp) => (rtp * SPAN) / p.ways,
  draw: () => ({ number: random.integer(0, SPAN - 1) }),
  // Under wins on 0 .. ways-1; Over on SPAN-ways .. SPAN-1: both exactly `ways` numbers.
  settle: (p, r, rtp) => {
    const won = p.side === "under" ? r.number < p.ways : r.number >= SPAN - p.ways;
    return { won, multiplier: won ? (rtp * SPAN) / p.ways : 0 };
  },
  SPAN,
};
