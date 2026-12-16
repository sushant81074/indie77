const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Cricket Wheel ("spin the wheel, hit a six"): a shared round on a wheel of
// 21 segments of runs, as on the original: 0 six times, 1 five times, 2 four
// times, 3 three times, 4 twice and 6 once. Bet on the runs before the
// timer ends; each pays rtp / its chance (count / 21): 0 x3.26, 1 x3.91,
// 2 x4.88, 3 x6.51, 4 x9.77, 6 x19.53 at 93%.
const COUNTS = { zero: 6, one: 5, two: 4, three: 3, four: 2, six: 1 };
const LABELS = { zero: "0", one: "1", two: "2", three: "3", four: "4", six: "6" };
const N = 21;
// Round the wheel, the rare results spread between the common ones.
const ORDER = ["six", "zero", "one", "two", "three", "zero", "two", "one", "four", "zero", "one", "two", "three", "zero", "one", "four", "zero", "two", "one", "three", "zero"];
const bets = Object.keys(COUNTS).map((key) => ({ key, label: LABELS[key], group: "main" }));
const settle = (key, r) => (r.shot === key ? "win" : "lose");

module.exports = {
  key: "cricketwheel",
  name: "Cricket Wheel",
  group: "lottery",
  defaults: { betting_seconds: 10 },
  bets,
  info: () => ({ order: ORDER }),
  deal: () => {
    const segment = random.integer(0, N - 1);
    return { segment, shot: ORDER[segment], winner: ORDER[segment] };
  },
  settle,
  probabilities: () => tally(bets, settle, ORDER.map((shot) => ({ result: { shot } }))),
  outcomes: bets.map((b) => ({ key: b.key, label: `${b.label} run${b.label === "1" ? "" : "s"}`, test: (r) => r.shot === b.key })),
  revealMs: () => 6500,
  ORDER,
  COUNTS,
};
