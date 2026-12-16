const random = require("../../../../core/random");

// Lucky Spin: a prize wheel of eight segments paying 0.1, 0.5, 1, 5, 10,
// 20, 100 and 500 times the spin's cost. "Spin x30" is one spin at 30 times
// the stake, paying 30 times the prize. The big prizes have fixed chances;
// x1 and x0.1 share the rest so a spin returns exactly `rtp`.
const PRIZES = [0.1, 0.5, 1, 5, 10, 20, 100, 500];
const FIXED = { 0.5: 0.3, 5: 0.03, 10: 0.012, 20: 0.004, 100: 0.0008, 500: 0.0001 };
const TIMES = [1, 30];

/** Chance of each prize, in PRIZES order. */
const chances = (rtp) => {
  const fixedP = Object.values(FIXED).reduce((s, p) => s + p, 0);
  const fixedE = Object.entries(FIXED).reduce((s, [m, p]) => s + Number(m) * p, 0);
  // p1 + p01 = 1 - fixedP;  p1 + 0.1 p01 = rtp - fixedE
  const p1 = (rtp - fixedE - 0.1 * (1 - fixedP)) / 0.9;
  const p01 = 1 - fixedP - p1;
  return PRIZES.map((m) => (m === 1 ? p1 : m === 0.1 ? p01 : FIXED[m]));
};

module.exports = {
  key: "luckyspin",
  name: "Lucky Spin",
  kind: "single",
  info: (rtp) => ({ prizes: PRIZES, chances: chances(rtp), times: TIMES }),
  validate: (body) => {
    const times = Number(body.times ?? 1);
    if (!TIMES.includes(times)) return { error: "Spin x1 or x30." };
    return { params: { times } };
  },
  maxMultiplier: () => PRIZES.at(-1),
  draw: () => ({ u: random.uniform() }),
  settle: (params, result, rtp) => {
    const p = chances(rtp);
    let u = result.u;
    let index = 0;
    for (; index < p.length - 1; index += 1) {
      if (u < p[index]) break;
      u -= p[index];
    }
    return { won: true, prize: PRIZES[index], index, multiplier: PRIZES[index] };
  },
  chances,
  PRIZES,
};
