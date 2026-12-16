const random = require("../../../../core/random");

// Heads & Tails XY: call heads or tails, the coin is flipped once. A right
// call pays rtp / ½ (x1.86 at 93%). One click per flip.
module.exports = {
  key: "headstails",
  name: "Heads & Tails XY",
  kind: "single",
  info: (rtp) => ({ pays: rtp * 2 }),
  validate: (body) => {
    const call = String(body.call ?? "");
    if (!["heads", "tails"].includes(call)) return { error: "Call heads or tails." };
    return { params: { call } };
  },
  maxMultiplier: (p, rtp) => rtp * 2,
  draw: () => ({ side: random.integer(0, 1) ? "heads" : "tails", spins: random.integer(5, 9) }),
  settle: (p, r, rtp) => {
    const won = p.call === r.side;
    return { won, multiplier: won ? rtp * 2 : 0 };
  },
};
