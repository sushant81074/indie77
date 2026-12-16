const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Bozó Brasileiro: the dealer shakes a cup of three dice, two white and one
// red, and rolls them. Bets:
//   White 1-6  wins when any die shows the number (the red die counts for
//              the white row too) and pays more the more dice match:
//              (matches + 1) x c for 1, 2 or 3 matches, with c set so the
//              bet returns exactly `rtp` (x2.02, x3.03, x4.04 at 93%).
//   Red 1-6    wins only on the red die (1 in 6).
//   Small 3-10, Big 11-18, Odd, Even on the total of the three dice.
// The white bet is held at its one-match odds (rtp / (199/432)); two and
// three matches pay 1.5 and 2 times that.
const WHITE_CHANCE = 199 / 432;
const bets = [
  ...Array.from({ length: 6 }, (_, i) => ({ key: `w${i + 1}`, label: `White ${i + 1}`, group: "white" })),
  ...Array.from({ length: 6 }, (_, i) => ({ key: `r${i + 1}`, label: `Red ${i + 1}`, group: "red" })),
  { key: "small", label: "Small 3-10", group: "total" },
  { key: "odd", label: "Odd", group: "total" },
  { key: "even", label: "Even", group: "total" },
  { key: "big", label: "Big 11-18", group: "total" },
];
const matchesOf = (key, dice) => dice.filter((d) => d === Number(key.slice(1))).length;
const hit = (key, r) => {
  if (key.startsWith("w")) return matchesOf(key, r.dice) > 0;
  if (key.startsWith("r")) return r.dice[2] === Number(key.slice(1));
  if (key === "small") return r.total <= 10;
  if (key === "big") return r.total >= 11;
  if (key === "odd") return r.total % 2 === 1;
  return r.total % 2 === 0;
};
const summary = (dice) => {
  const total = dice[0] + dice[1] + dice[2];
  return { dice, total, size: total <= 10 ? "small" : "big", parity: total % 2 ? "odd" : "even", winner: dice.join("-") };
};
const ALL = [];
for (let a = 1; a <= 6; a += 1) for (let b = 1; b <= 6; b += 1) for (let c = 1; c <= 6; c += 1) ALL.push({ result: summary([a, b, c]) });

module.exports = {
  key: "bozo",
  name: "Bozó Brasileiro",
  group: "lottery",
  defaults: { betting_seconds: 15 },
  bets,
  deal: () => summary([random.integer(1, 6), random.integer(1, 6), random.integer(1, 6)]),
  settle: (key, result) => (hit(key, result) ? "win" : "lose"),
  // A white bet's two- and three-match wins pay 1.5 and 2 times its odds.
  payFactor: (key, result) => (key.startsWith("w") ? (matchesOf(key, result.dice) + 1) / 2 : 1),
  maxFactor: (key) => (key.startsWith("w") ? 2 : 1),
  chanceOf: (key) => (key.startsWith("w") ? WHITE_CHANCE : key.startsWith("r") ? 1 / 6 : 1 / 2),
  probabilities: () => tally(bets, (k, r) => (hit(k, r) ? "win" : "lose"), ALL),
  outcomes: [
    { key: "small", label: "Small (3-10)", test: (r) => r.total <= 10 },
    { key: "big", label: "Big (11-18)", test: (r) => r.total >= 11 },
  ],
  revealMs: () => 6500,
  matchesOf,
};
