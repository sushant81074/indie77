const random = require("../../../../core/random");

// Popcorn: 1 to 5 corns fall from the popper onto 1 to 5 cups (the player's
// choice) at Low, Medium or High risk. The stake is split between the
// corns; a corn that lands in a cup returns its share times that cup's
// multiplier, one that lands on the pile returns nothing. Each cup takes an
// equal share of the return, so a cup paying m is hit with chance
// rtp / (cups x m): every corn returns exactly `rtp` on average.
const CUPS = {
  1: { low: [1.5], medium: [3], high: [6] },
  2: { low: [1.4, 2], medium: [2, 4], high: [3, 8] },
  3: { low: [1.5, 1.2, 2], medium: [3, 2, 4], high: [5, 3, 10] },
  4: { low: [1.2, 1.5, 1.8, 2.5], medium: [2, 3, 4, 6], high: [3, 5, 10, 20] },
  5: { low: [1.1, 1.3, 1.5, 2, 3], medium: [1.5, 2.5, 4, 6, 10], high: [2, 5, 10, 25, 50] },
};
const RISKS = ["low", "medium", "high"];

const cupsOf = (cups, risk) => CUPS[cups][risk];
const chances = (cups, risk, rtp) => cupsOf(cups, risk).map((m) => rtp / (cups * m));

module.exports = {
  key: "popcorn",
  name: "Popcorn",
  kind: "single",
  info: (rtp) => ({ cups: CUPS, risks: RISKS, chances: Object.fromEntries(Object.keys(CUPS).map((n) => [n, Object.fromEntries(RISKS.map((r) => [r, chances(Number(n), r, rtp)]))])) }),
  validate: (body) => {
    const cups = Number(body.cups ?? 3);
    const corns = Number(body.corns ?? 3);
    const risk = String(body.risk ?? "medium");
    if (!CUPS[cups]) return { error: "Choose 1 to 5 cups." };
    if (!Number.isInteger(corns) || corns < 1 || corns > 5) return { error: "Choose 1 to 5 corns." };
    if (!RISKS.includes(risk)) return { error: "Choose Low, Medium or High risk." };
    return { params: { cups, corns, risk } };
  },
  maxMultiplier: (params) => Math.max(...cupsOf(params.cups, params.risk)),
  draw: () => ({ seed: Array.from({ length: 5 }, () => random.uniform()), wobble: Array.from({ length: 5 }, () => random.integer(0, 999)) }),
  settle: (params, result, rtp) => {
    const p = chances(params.cups, params.risk, rtp);
    const pays = cupsOf(params.cups, params.risk);
    const landed = result.seed.slice(0, params.corns).map((u0) => {
      let u = u0;
      for (let cup = 0; cup < p.length; cup += 1) {
        if (u < p[cup]) return cup;
        u -= p[cup];
      }
      return -1;
    });
    const multiplier = landed.reduce((s, cup) => s + (cup < 0 ? 0 : pays[cup]), 0) / params.corns;
    return { won: multiplier > 0, landed, pays, multiplier };
  },
  chances,
  CUPS,
};
