const random = require("../../../../core/random");

// Forest Arrow: pick a difficulty and 1 to 10 arrows; the stake is split
// evenly between the arrows. Each arrow hits a ring of the target (or
// misses it) and returns its share times that ring's multiplier, so the
// play returns the average of the arrows' multipliers. Each difficulty's
// ring chances are set so one arrow returns exactly `rtp` on average: the
// harder levels pay more for the inner rings and miss more often.
// RINGS: outer to bull, [multiplier, share of the return].
const LEVELS = {
  easy: [
    [0.2, 0.08],
    [2, 0.4],
    [5, 0.25],
    [10, 0.2],
  ],
  medium: [
    [0.5, 0.23],
    [3, 0.3],
    [10, 0.2],
    [25, 0.2],
  ],
  hard: [
    [1, 0.29],
    [8, 0.24],
    [25, 0.2],
    [100, 0.2],
  ],
};
const MAX_ARROWS = 10;
const SHARE = 0.93;

/** Chance of each ring at this RTP (outer to bull); a miss takes the rest. */
const chances = (level, rtp) => LEVELS[level].map(([m, share]) => ((share / SHARE) * rtp) / m);
const shoot = (level, rtp) => {
  const p = chances(level, rtp);
  let u = random.uniform();
  for (let ring = p.length - 1; ring >= 0; ring -= 1) {
    if (u < p[ring]) return ring;
    u -= p[ring];
  }
  return -1;
};

module.exports = {
  key: "forestarrow",
  name: "Forest Arrow",
  kind: "single",
  info: (rtp) => ({
    max_arrows: MAX_ARROWS,
    levels: Object.fromEntries(Object.keys(LEVELS).map((k) => [k, { rings: LEVELS[k].map(([m]) => m), chances: chances(k, rtp) }])),
  }),
  validate: (body) => {
    const level = String(body.level ?? "easy");
    const arrows = Number(body.arrows ?? 1);
    if (!LEVELS[level]) return { error: "Choose Easy, Medium or Hard." };
    if (!Number.isInteger(arrows) || arrows < 1 || arrows > MAX_ARROWS) return { error: `Shoot 1 to ${MAX_ARROWS} arrows.` };
    return { params: { level, arrows } };
  },
  maxMultiplier: (params) => LEVELS[params.level].at(-1)[0],
  // Ten arrows are drawn so any count settles from one draw (the first n fly).
  draw: () => ({ seed: Array.from({ length: MAX_ARROWS }, () => random.uniform()) }),
  settle: (params, result, rtp) => {
    const p = chances(params.level, rtp);
    const rings = result.seed.slice(0, params.arrows).map((u0) => {
      let u = u0;
      for (let ring = p.length - 1; ring >= 0; ring -= 1) {
        if (u < p[ring]) return ring;
        u -= p[ring];
      }
      return -1;
    });
    const each = rings.map((r) => (r < 0 ? 0 : LEVELS[params.level][r][0]));
    const multiplier = each.reduce((s, m) => s + m, 0) / params.arrows;
    return { won: multiplier > 0, rings, each, multiplier };
  },
  chances,
  shoot,
  LEVELS,
};
