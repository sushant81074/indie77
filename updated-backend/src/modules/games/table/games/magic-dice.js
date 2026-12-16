const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Magic Dice: five dice come out of the chest each round; their total runs
// from 5 to 30. Bet on a range (5-9, 10-14, 15-20, 21-25, 26-30) or on a set
// of totals of your choice (one or several, e.g. 6, 9, 15, 20). A bet wins
// when the total is in it and pays rtp / its exact chance.
const RANGES = { r5: [5, 9], r10: [10, 14], r15: [15, 20], r21: [21, 25], r26: [26, 30] };

// Exact chance of each total of five dice (out of 6^5).
const WAYS = (() => {
  let ways = { 0: 1 };
  for (let d = 0; d < 5; d += 1) {
    const next = {};
    for (const [s, w] of Object.entries(ways)) for (let f = 1; f <= 6; f += 1) next[Number(s) + f] = (next[Number(s) + f] ?? 0) + w;
    ways = next;
  }
  return ways;
})();
const TOTAL = 6 ** 5;

/** The totals a bet covers: a range key or "s-6.9.15.20". */
const totalsOf = (key) => {
  if (RANGES[key]) {
    const [a, b] = RANGES[key];
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  }
  const m = /^s-((?:\d{1,2}\.)*\d{1,2})$/.exec(String(key));
  if (!m) return null;
  const list = m[1].split(".").map(Number);
  if (list.some((n) => n < 5 || n > 30) || new Set(list).size !== list.length || list.length > 25) return null;
  // One canonical spelling per set: ascending.
  if (list.some((n, i) => i > 0 && n <= list[i - 1])) return null;
  return list;
};
const chanceOf = (key) => totalsOf(key).reduce((s, n) => s + WAYS[n], 0) / TOTAL;

const bets = [
  { key: "r5", label: "5 - 9", group: "range" },
  { key: "r10", label: "10 - 14", group: "range" },
  { key: "r15", label: "15 - 20", group: "range" },
  { key: "r21", label: "21 - 25", group: "range" },
  { key: "r26", label: "26 - 30", group: "range" },
];

module.exports = {
  key: "magicdice",
  name: "Magic Dice",
  group: "lottery",
  defaults: { betting_seconds: 15 },
  bets,
  validBet: (key) => Boolean(totalsOf(key)),
  chanceOf,
  deal: () => {
    const dice = Array.from({ length: 5 }, () => random.integer(1, 6));
    const total = dice.reduce((s, d) => s + d, 0);
    return { dice, total, winner: String(total) };
  },
  settle: (key, result) => (totalsOf(key).includes(result.total) ? "win" : "lose"),
  probabilities: () => {
    const results = Object.entries(WAYS).map(([s, w]) => ({ result: { total: Number(s) }, w }));
    return tally(bets, (k, r) => (totalsOf(k).includes(r.total) ? "win" : "lose"), results);
  },
  outcomes: bets.map((b) => ({ key: b.key, label: `Total ${b.label}`, test: (r) => totalsOf(b.key).includes(r.total) })),
  revealMs: () => 6000,
  WAYS,
  totalsOf,
};
