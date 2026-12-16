const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Speed Loto: 37 balls, 0 blue and 1-36 in yellow, green and red (12
// each); six are drawn every round. Bet on their sum: Low 15-106, Middle
// 107-109 or High 110-201. Each pays rtp / its exact chance, counted over
// all C(37, 6) = 2,324,784 draws.
const BALLS = 37;
const colourOf = (n) => (n === 0 ? "blue" : ["red", "yellow", "green"][n % 3]);
const bandOf = (sum) => (sum <= 106 ? "low" : sum <= 109 ? "mid" : "high");

// WAYS[s]: draws of six distinct balls summing to s.
const WAYS = (() => {
  // dp[k][s] over balls seen so far.
  let dp = Array.from({ length: 7 }, () => new Map());
  dp[0].set(0, 1);
  for (let ball = 0; ball < BALLS; ball += 1) {
    const next = dp.map((m) => new Map(m));
    for (let k = 0; k < 6; k += 1) for (const [s, w] of dp[k]) next[k + 1].set(s + ball, (next[k + 1].get(s + ball) ?? 0) + w);
    dp = next;
  }
  return dp[6];
})();
const TOTAL = [...WAYS.values()].reduce((s, w) => s + w, 0);
const bets = [
  { key: "low", label: "Low 15-106", group: "main" },
  { key: "mid", label: "Middle 107-109", group: "main" },
  { key: "high", label: "High 110-201", group: "main" },
];
const settle = (key, r) => (r.band === key ? "win" : "lose");

module.exports = {
  key: "speedloto",
  name: "Speed Loto",
  group: "lottery",
  defaults: { betting_seconds: 15 },
  bets,
  info: () => ({ balls: BALLS, colours: Array.from({ length: BALLS }, (_, n) => colourOf(n)) }),
  deal: () => {
    const pool = Array.from({ length: BALLS }, (_, i) => i);
    const balls = [];
    for (let i = 0; i < 6; i += 1) balls.push(pool.splice(random.integer(0, pool.length - 1), 1)[0]);
    const sum = balls.reduce((s, b) => s + b, 0);
    return { balls, colours: balls.map(colourOf), sum, band: bandOf(sum), winner: bandOf(sum) };
  },
  settle,
  probabilities: () => tally(bets, settle, [...WAYS.entries()].map(([sum, w]) => ({ result: { band: bandOf(sum) }, w }))),
  outcomes: bets.map((b) => ({ key: b.key, label: b.label, test: (r) => r.band === b.key })),
  // Six balls 1.25 s apart, then the total is called.
  revealMs: () => 10500,
  WAYS,
  TOTAL,
  colourOf,
  bandOf,
};
