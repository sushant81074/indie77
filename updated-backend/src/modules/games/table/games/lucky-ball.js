const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Lucky Ball: each round the machine draws one ball, 0 to 9. Bet on a
// number (1 in 10), on 0/5 (2 in 10), or on 1-4 or 6-9 (4 in 10). Each bet
// pays rtp / its chance: x9.30, x4.65 and x2.325 at 93%.
const bets = [
  { key: "low", label: "1 - 4", group: "range" },
  { key: "five", label: "0 / 5", group: "range" },
  { key: "high", label: "6 - 9", group: "range" },
  ...Array.from({ length: 10 }, (_, n) => ({ key: `n${n}`, label: String(n), group: "number" })),
];
const hit = (key, n) =>
  key === "low" ? n >= 1 && n <= 4 : key === "high" ? n >= 6 : key === "five" ? n === 0 || n === 5 : Number(key.slice(1)) === n;

module.exports = {
  key: "luckyball",
  name: "Lucky Ball",
  group: "instant",
  defaults: { betting_seconds: 15 },
  bets,
  deal: () => {
    const number = random.integer(0, 9);
    return { number, winner: `n${number}` };
  },
  settle: (key, r) => (hit(key, r.number) ? "win" : "lose"),
  probabilities: () => tally(bets, (k, r) => (hit(k, r.number) ? "win" : "lose"), Array.from({ length: 10 }, (_, n) => ({ result: { number: n } }))),
  outcomes: Array.from({ length: 10 }, (_, n) => ({ key: `n${n}`, label: `Ball ${n}`, test: (r) => r.number === n })),
  revealMs: () => 6500,
};
