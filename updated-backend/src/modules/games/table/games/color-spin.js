const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Color Spin: a wheel of 54 segments, 26 blue, 17 red, 10 green and 1
// yellow, as on the original. Every round players pick a colour; the
// wheel stops on one segment. Each colour pays rtp / its chance: blue
// x1.93, red x2.95, green x5.02, yellow x50.22 at 93%.
const COUNTS = { blue: 26, red: 17, green: 10, yellow: 1 };
const N = 54;
// Segment order round the wheel: yellow at the top, the rest spread evenly.
const ORDER = (() => {
  const left = { ...COUNTS };
  const order = [];
  for (let i = 0; i < N; i += 1) {
    if (i === 0) {
      order.push("yellow");
      left.yellow -= 1;
      continue;
    }
    // Pick the colour furthest behind its share so colours interleave.
    const pick = ["blue", "red", "green"].filter((c) => left[c] > 0).sort((a, b) => left[b] / COUNTS[b] - left[a] / COUNTS[a])[0];
    order.push(pick);
    left[pick] -= 1;
  }
  return order;
})();
const bets = ["blue", "red", "green", "yellow"].map((c) => ({ key: c, label: c[0].toUpperCase() + c.slice(1), group: "main" }));

module.exports = {
  key: "colorspin",
  name: "Color Spin",
  group: "lottery",
  defaults: { betting_seconds: 15 },
  bets,
  info: () => ({ order: ORDER }),
  deal: () => {
    const segment = random.integer(0, N - 1);
    return { segment, colour: ORDER[segment], winner: ORDER[segment] };
  },
  settle: (k, r) => (r.colour === k ? "win" : "lose"),
  probabilities: () => tally(bets, (k, r) => (r.colour === k ? "win" : "lose"), ORDER.map((colour) => ({ result: { colour } }))),
  outcomes: bets.map((b) => ({ key: b.key, label: `${b.label} wins`, test: (r) => r.colour === b.key })),
  revealMs: () => 6500,
  ORDER,
  COUNTS,
};
