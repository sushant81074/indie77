const random = require("../../../../core/random");

// Carrier Ace: a jet launches from the carrier with the bet as its haul
// (1.00x) and flies out over the sea. On the way it meets 8 to 14 things in
// its path. Each is a missile, which halves the haul, or a bonus drawn by
// weight: points add to the haul (+1, +2, +5, +10) and multipliers multiply
// it (x2 to x5). Missiles are rare at first and come thick towards the end.
// Amounts are kept to two decimals and capped at 250x. At the end the jet
// either lands on the second carrier and the haul is paid, or goes into
// the sea and the bet is lost.
//
// The landing is drawn on its own, whatever the haul is worth, with chance
// rtp / (the haul's expected value), so a flight returns exactly `rtp`. The
// expected value is exact: the haul's whole distribution is followed step
// by step for each length of flight.
const START = 1;
const CAP = 250;
const COUNTS = [
  { n: 8, w: 10 },
  { n: 9, w: 14 },
  { n: 10, w: 18 },
  { n: 11, w: 18 },
  { n: 12, w: 16 },
  { n: 13, w: 13 },
  { n: 14, w: 11 },
];
const BONUSES = [
  { key: "+1", add: 1, w: 48 },
  { key: "+2", add: 2, w: 24 },
  { key: "+5", add: 5, w: 10 },
  { key: "+10", add: 10, w: 4 },
  { key: "x2", times: 2, w: 12 },
  { key: "x3", times: 3, w: 5 },
  { key: "x4", times: 4, w: 2 },
  { key: "x5", times: 5, w: 1 },
];
const MISSILE = { key: "missile", times: 0.5 };
// The chance that step `i` of an `n`-step flight is a missile: from FIRST on
// the first step up to LAST on the last one.
const FIRST = 0.12;
const LAST = 0.9;
const CURVE = 1.1;
const missileChance = (i, n) => FIRST + (LAST - FIRST) * (i / (n - 1)) ** CURVE;
const MOST = Math.max(...COUNTS.map((c) => c.n));

const round2 = (value) => Math.round(value * 100) / 100;
const total = (items) => items.reduce((s, item) => s + item.w, 0);
const pick = (items) => {
  let r = random.uniform() * total(items);
  for (let i = 0; i < items.length; i += 1) {
    r -= items[i].w;
    if (r < 0) return i;
  }
  return items.length - 1;
};

/** The haul after meeting something. */
const after = (value, item) => Math.min(CAP, round2(item.add ? value + item.add : value * item.times));

// The haul's expected value on the approach: its distribution after each
// step (values are whole paise, so there are at most 25,000 of them), for
// each length of flight. Worked out on first use.
let mean = null;
const expectedHaul = () => {
  if (mean != null) return mean;
  const bonusTotal = total(BONUSES);
  mean = 0;
  for (const { n, w } of COUNTS) {
    let dist = new Map([[START, 1]]);
    for (let i = 0; i < n; i += 1) {
      const missile = missileChance(i, n);
      const next = new Map();
      const add = (value, p) => next.set(value, (next.get(value) ?? 0) + p);
      for (const [value, p] of dist) {
        add(after(value, MISSILE), p * missile);
        for (const bonus of BONUSES) add(after(value, bonus), (p * (1 - missile) * bonus.w) / bonusTotal);
      }
      dist = next;
    }
    let m = 0;
    for (const [value, p] of dist) m += value * p;
    mean += (w / total(COUNTS)) * m;
  }
  return mean;
};
const landChance = (rtp) => rtp / expectedHaul();

module.exports = {
  key: "carrierace",
  name: "Carrier Ace",
  kind: "single",
  info: (rtp) => ({
    start: START,
    cap: CAP,
    land_chance: landChance(rtp),
    bonuses: BONUSES.map((b) => ({ key: b.key, share: b.w / total(BONUSES) })),
    missiles: { first: FIRST, last: LAST },
    counts: COUNTS.map((c) => c.n),
  }),
  validate: () => ({ params: {} }),
  maxMultiplier: () => CAP,
  // The longest flight's worth is drawn; a flight uses its first `n` steps.
  draw: () => ({ n: COUNTS[pick(COUNTS)].n, steps: Array.from({ length: MOST }, () => ({ u: random.uniform(), bonus: pick(BONUSES) })), u: random.uniform() }),
  settle: (params, result, rtp) => {
    let value = START;
    const path = result.steps.slice(0, result.n).map((step, i) => {
      const item = step.u < missileChance(i, result.n) ? MISSILE : BONUSES[step.bonus];
      value = after(value, item);
      return { key: item.key, value };
    });
    const landed = result.u < landChance(rtp);
    return { path, haul: value, landed, multiplier: landed ? value : 0, won: landed };
  },
  expectedHaul,
  landChance,
  missileChance,
  after,
  BONUSES,
  MISSILE,
  COUNTS,
  CAP,
};
