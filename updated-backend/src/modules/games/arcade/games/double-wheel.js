const random = require("../../../../core/random");

// Double Wheel: two wheels of 25 segments spin at once. Each wheel holds
// x4 (8 segments), x6 (6), x15 (3), x25 (2), x55 (1) and Wild (5); both
// wheels carry the same segments, laid out differently. Bets (several per
// spin are allowed):
//   x4, x6, x15, x25, x55  win when both wheels stop on that number, or one
//                          does and the other stops on Wild.
//   "Different" (x1.9 on the original)  wins when the wheels stop on two
//                          different numbers (a Wild on either loses it).
// Two Wilds win nothing. Every outcome of the 625 is equally likely, so
// each bet's exact chance is a count out of 625 and it pays rtp / chance:
// x4.03, x6.05, x14.90, x24.21, x52.84 and x2.03 at 93%.
const COUNTS = { 4: 8, 6: 6, 15: 3, 25: 2, 55: 1 };
const WILD = 5;
const N = 25;
// Segment order round each wheel (clockwise from the pointer side).
const LEFT = [4, 6, "W", 4, 15, 6, 4, 25, "W", 4, 6, 55, 4, "W", 15, 6, 4, 25, "W", 6, 4, 15, "W", 6, 4];
const RIGHT = [6, 4, "W", 15, 4, 6, "W", 4, 25, 6, 4, "W", 55, 4, 6, 15, "W", 4, 6, 25, 4, "W", 15, 4, 6];
const NUMBERS = [4, 6, 15, 25, 55];
const CHOICES = ["diff", ...NUMBERS.map((n) => `x${n}`)];

const ways = (key) => {
  if (key === "diff") {
    const plain = N - WILD;
    return plain * plain - NUMBERS.reduce((s, n) => s + COUNTS[n] ** 2, 0);
  }
  const c = COUNTS[Number(key.slice(1))];
  return c * c + 2 * c * WILD;
};
const chance = (key) => ways(key) / (N * N);
const hits = (key, { left, right }) => {
  if (key === "diff") return left !== "W" && right !== "W" && left !== right;
  const n = Number(key.slice(1));
  return (left === n && (right === n || right === "W")) || (right === n && left === "W");
};

module.exports = {
  key: "doublewheel",
  name: "Double Wheel",
  kind: "slip",
  maxBets: CHOICES.length,
  info: () => ({ left: LEFT, right: RIGHT, counts: COUNTS, wild: WILD }),
  choices: (rtp) => CHOICES.map((key) => ({ key, label: key === "diff" ? "Different" : key, chance: chance(key), odds: rtp / chance(key) })),
  validChoice: (key) => CHOICES.includes(key),
  odds: (key, rtp) => rtp / chance(key),
  draw: () => {
    const l = random.integer(0, N - 1);
    const r = random.integer(0, N - 1);
    return { l, r, left: LEFT[l], right: RIGHT[r] };
  },
  hits,
  outcomes: () => {
    const list = [];
    for (let l = 0; l < N; l += 1) for (let r = 0; r < N; r += 1) list.push({ result: { l, r, left: LEFT[l], right: RIGHT[r] }, w: 1 });
    return list;
  },
  chance,
  LEFT,
  RIGHT,
  CHOICES,
};
