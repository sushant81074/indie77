const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Battle Cricket: every round one ball is bowled. Bet on its result: 1, 2,
// 3, 4 or 6 runs, or a wicket. The chances follow the original's table
// (1 run most often, a wicket least): weights 1/3.15, 1/3.75, 1/4.46,
// 1/5.94, 1/9.45 and 1/18.9, normalised. Each bet pays rtp / its chance.
const RESULTS = [
  ["r1", "1", 1 / 3.15],
  ["r2", "2", 1 / 3.75],
  ["r3", "3", 1 / 4.46],
  ["r4", "4", 1 / 5.94],
  ["r6", "6", 1 / 9.45],
  ["w", "W", 1 / 18.9],
];
const TOTAL = RESULTS.reduce((s, r) => s + r[2], 0);
const CHANCE = Object.fromEntries(RESULTS.map(([k, , w]) => [k, w / TOTAL]));
const bets = RESULTS.map(([key, label]) => ({ key, label, group: "main" }));

const draw = () => {
  let u = random.uniform();
  for (const [key] of RESULTS) {
    if (u < CHANCE[key]) return key;
    u -= CHANCE[key];
  }
  return "w";
};

module.exports = {
  key: "battlecricket",
  name: "Battle Cricket",
  group: "instant",
  defaults: { betting_seconds: 12 },
  bets,
  deal: () => {
    const outcome = draw();
    return { outcome, winner: outcome, label: RESULTS.find((r) => r[0] === outcome)[1] };
  },
  settle: (key, result) => (key === result.outcome ? "win" : "lose"),
  probabilities: () => tally(bets, (key, r) => (key === r.outcome ? "win" : "lose"), RESULTS.map(([key]) => ({ result: { outcome: key }, w: CHANCE[key] }))),
  outcomes: bets.map((b) => ({ key: b.key, label: b.label === "W" ? "Wicket" : `${b.label} run${b.label === "1" ? "" : "s"}`, test: (r) => r.outcome === b.key })),
  revealMs: () => 4500,
  CHANCE,
};
