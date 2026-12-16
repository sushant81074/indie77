const random = require("../../../../core/random");

// Striker: a single-click game. Choose a range on the 1-100 scale with the
// two sliders (the same number at both ends for a single number), then
// strike: the puck rises to a number from 0.1 to 100.0 (1,000 equally
// likely tenths). Range a-b wins when the puck lands above a - 1 and at or
// below b, so it covers (b - a + 1) % of outcomes; it pays rtp / chance
// (x4.43 for 40-60 at 93%, x93 for a single number). A range may cover at
// most 95 of the 100 numbers.
const TENTHS = 1000;
const MAX_WIDTH = 95;

module.exports = {
  key: "striker",
  name: "Striker",
  kind: "single",
  info: () => ({ min: 1, max: 100, max_width: MAX_WIDTH }),
  validate: (body) => {
    const from = Number(body.from);
    const to = Number(body.to);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > 100 || from > to) return { error: "Choose a range from 1 to 100." };
    if (to - from + 1 > MAX_WIDTH) return { error: `A range can cover at most ${MAX_WIDTH} numbers.` };
    return { params: { from, to } };
  },
  maxMultiplier: (p, rtp) => (rtp * 100) / (p.to - p.from + 1),
  // The puck in tenths: 1 means 0.1, 1000 means 100.0.
  draw: () => {
    const tenths = random.integer(1, TENTHS);
    return { tenths, number: tenths / 10 };
  },
  settle: (p, r, rtp) => {
    const won = r.tenths > (p.from - 1) * 10 && r.tenths <= p.to * 10;
    return { won, multiplier: won ? (rtp * 100) / (p.to - p.from + 1) : 0 };
  },
  MAX_WIDTH,
};
