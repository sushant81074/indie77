const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// 7 Up 7 Down: two dice every round. 7 Down wins on a total of 2-6 (15 in
// 36), 7 Up on 8-12 (15 in 36), Seven on exactly 7 (6 in 36); a 7 loses
// both Up and Down. Each pays rtp / its chance: x2.23, x2.23, x5.58 at 93%.
const bets = [
  { key: "down", label: "7 Down", group: "main" },
  { key: "seven", label: "Seven", group: "main" },
  { key: "up", label: "7 Up", group: "main" },
];
const summary = (dice) => {
  const total = dice[0] + dice[1];
  return { dice, total, winner: total < 7 ? "down" : total > 7 ? "up" : "seven" };
};
const ALL = [];
for (let a = 1; a <= 6; a += 1) for (let b = 1; b <= 6; b += 1) ALL.push({ result: summary([a, b]) });
const settle = (key, r) => (r.winner === key ? "win" : "lose");

module.exports = {
  key: "sevenupdown",
  name: "7 Up 7 Down",
  group: "lottery",
  defaults: { betting_seconds: 15 },
  bets,
  deal: () => summary([random.integer(1, 6), random.integer(1, 6)]),
  settle,
  probabilities: () => tally(bets, settle, ALL),
  outcomes: [
    { key: "down", label: "7 Down (2-6)", test: (r) => r.winner === "down" },
    { key: "seven", label: "Seven", test: (r) => r.winner === "seven" },
    { key: "up", label: "7 Up (8-12)", test: (r) => r.winner === "up" },
  ],
  revealMs: () => 5200,
};
