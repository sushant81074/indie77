const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Dream Wheel: a wheel of 30 sectors with four sweets and a Bonus symbol:
// Lollipop 8, Donut 8, Cupcake 8, Star Candy 4 and Bonus 2.
//
// Boost: when betting closes one of the four sweets is picked at random and
// its odds multiplied by k (x2 to x10, from BOOSTS). A sweet bet pays its
// odds, or k times them when the wheel stops on it while boosted. Its odds
// are rtp / (P(sweet) * (3 + E[k]) / 4), so it returns exactly `rtp`.
//
// Bonus: the first bonus wheel has 30 sectors, 27 odds (BONUS_ONE) and 3
// Bonus sectors leading to a second wheel of 30 odds (BONUS_TWO, x10 to
// x100). The Bonus bet pays its unit odds times the value / 10, the unit
// set so the whole bet returns exactly `rtp`; at 93% the wheels pay just
// what they show.
const COUNTS = { lolly: 8, donut: 8, cupcake: 8, star: 4, bonus: 2 };
const SWEETS = ["lolly", "donut", "cupcake", "star"];
const LABELS = { lolly: "Lollipop", donut: "Donut", cupcake: "Cupcake", star: "Star Candy", bonus: "Bonus" };
const N = 30;
const ORDER = ["bonus", "lolly", "donut", "cupcake", "lolly", "star", "donut", "cupcake", "lolly", "donut", "cupcake", "star", "lolly", "donut", "cupcake", "bonus", "lolly", "donut", "cupcake", "star", "lolly", "donut", "cupcake", "lolly", "donut", "star", "cupcake", "lolly", "donut", "cupcake"];
const BOOSTS = [
  [2, 30],
  [3, 25],
  [4, 15],
  [5, 12],
  [6, 8],
  [8, 6],
  [10, 4],
];
const BOOST_WEIGHT = BOOSTS.reduce((s, [, w]) => s + w, 0);
const MEAN_BOOST = BOOSTS.reduce((s, [k, w]) => s + k * w, 0) / BOOST_WEIGHT;
// 27 odds and 3 bonus sectors (null) on the first bonus wheel.
const BONUS_ONE = [5, 5, 5, 5, 6, 6, 6, 7, null, 8, 8, 10, 10, 10, null, 12, 12, 12, 15, 15, 15, 15, 18, 18, null, 20, 20, 25, 25, 20];
const BONUS_TWO = [10, 15, 20, 10, 25, 15, 30, 10, 20, 40, 15, 25, 50, 10, 20, 75, 15, 30, 10, 25, 100, 20, 15, 40, 10, 25, 50, 20, 30, 75];
const MEAN_TWO = BONUS_TWO.reduce((s, v) => s + v, 0) / BONUS_TWO.length;
const MEAN_BONUS = BONUS_ONE.reduce((s, v) => s + (v ?? MEAN_TWO), 0) / BONUS_ONE.length;
const BONUS_UNIT = 10;

const pick = (list) => {
  let r = random.integer(0, BOOST_WEIGHT - 1);
  for (const [k, w] of list) {
    if (r < w) return k;
    r -= w;
  }
  return list[0][0];
};
const bets = Object.keys(COUNTS).map((key) => ({ key, label: LABELS[key], group: key === "bonus" ? "bonus" : "main" }));
const settle = (key, r) => (r.symbol === key ? "win" : "lose");

/** A full result for the sector the wheel stops on (boost and bonus wheels drawn here too). */
const resultOf = (segment, boost, one, two) => {
  const symbol = ORDER[segment];
  const result = { segment, symbol, boost, winner: symbol };
  if (symbol === "bonus") {
    const first = BONUS_ONE[one];
    result.bonus = first == null ? { one, two, value: BONUS_TWO[two] } : { one, two: null, value: first };
  }
  return result;
};

module.exports = {
  key: "dreamwheel",
  name: "Dream Wheel",
  group: "lottery",
  defaults: { betting_seconds: 15 },
  bets,
  info: () => ({ order: ORDER, boosts: BOOSTS.map(([k]) => k), bonus_one: BONUS_ONE, bonus_two: BONUS_TWO, bonus_unit: BONUS_UNIT }),
  deal: () =>
    resultOf(random.integer(0, N - 1), { symbol: SWEETS[random.integer(0, 3)], k: pick(BOOSTS) }, random.integer(0, BONUS_ONE.length - 1), random.integer(0, BONUS_TWO.length - 1)),
  settle,
  chanceOf: (key) => (key === "bonus" ? ((COUNTS.bonus / N) * MEAN_BONUS) / BONUS_UNIT : ((COUNTS[key] / N) * (3 + MEAN_BOOST)) / 4),
  payFactor: (key, r) => (key === "bonus" ? r.bonus.value / BONUS_UNIT : r.boost?.symbol === key ? r.boost.k : 1),
  maxFactor: (key) => (key === "bonus" ? 100 / BONUS_UNIT : 10),
  probabilities: () => tally(bets, settle, ORDER.map((symbol) => ({ result: { symbol } }))),
  outcomes: bets.map((b) => ({ key: b.key, label: `${b.label} wins`, test: (r) => r.symbol === b.key })),
  revealMs: (r) => (r?.bonus ? (r.bonus.two != null ? 15000 : 11000) : 7000),
  ORDER,
  COUNTS,
  BOOSTS,
  MEAN_BOOST,
  BONUS_ONE,
  BONUS_TWO,
  MEAN_BONUS,
  BONUS_UNIT,
  resultOf,
};
