const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Big Small: three dice each round. Small wins on a total of 3 to 10, Big
// on 11 to 18 (triples count like any other total). Each is exactly 1 in 2
// and pays rtp / (1/2): x1.86 at 93%.
const bets = [
  { key: "small", label: "Small 3-10", group: "main" },
  { key: "big", label: "Big 11-18", group: "main" },
];
const summary = (dice) => {
  const total = dice[0] + dice[1] + dice[2];
  return { dice, total, winner: total <= 10 ? "small" : "big" };
};
const ALL = [];
for (let a = 1; a <= 6; a += 1) for (let b = 1; b <= 6; b += 1) for (let c = 1; c <= 6; c += 1) ALL.push({ result: summary([a, b, c]) });
const settle = (key, r) => (r.winner === key ? "win" : "lose");

module.exports = {
  key: "bigsmall",
  name: "Big Small",
  group: "lottery",
  defaults: { betting_seconds: 10 },
  bets,
  deal: () => summary([random.integer(1, 6), random.integer(1, 6), random.integer(1, 6)]),
  settle,
  probabilities: () => tally(bets, settle, ALL),
  outcomes: [
    { key: "small", label: "Small (3-10)", test: (r) => r.winner === "small" },
    { key: "big", label: "Big (11-18)", test: (r) => r.winner === "big" },
  ],
  revealMs: () => 5000,
};
