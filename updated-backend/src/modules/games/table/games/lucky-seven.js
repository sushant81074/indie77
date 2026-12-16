const { isRedCard, oneCardGame } = require("./one-card");

// Lucky 7: one card from a fresh deck. Low is A-6, High is 8-K, and the 7
// is the lucky card (it loses Low, High and every line). Side bets: odd
// (A,3,5,7,9,J,K) or even, red or black, and the four lines A-3, 4-6,
// 8-10 and J-K.
const bets = [
  { key: "low", label: "Low A–6", group: "main", hit: (c) => c.rank <= 6 },
  { key: "seven", label: "Lucky 7", group: "main", hit: (c) => c.rank === 7 },
  { key: "high", label: "High 8–K", group: "main", hit: (c) => c.rank >= 8 },
  { key: "odd", label: "Odd", group: "parity", hit: (c) => c.rank % 2 === 1 },
  { key: "even", label: "Even", group: "parity", hit: (c) => c.rank % 2 === 0 },
  { key: "red", label: "Red", group: "colour", hit: (c) => isRedCard(c) },
  { key: "black", label: "Black", group: "colour", hit: (c) => !isRedCard(c) },
  { key: "line1", label: "A · 2 · 3", group: "lines", hit: (c) => c.rank >= 1 && c.rank <= 3 },
  { key: "line2", label: "4 · 5 · 6", group: "lines", hit: (c) => c.rank >= 4 && c.rank <= 6 },
  { key: "line3", label: "8 · 9 · 10", group: "lines", hit: (c) => c.rank >= 8 && c.rank <= 10 },
  { key: "line4", label: "J · Q · K", group: "lines", hit: (c) => c.rank >= 11 },
];

module.exports = oneCardGame({
  key: "lucky7",
  name: "Lucky 7",
  bets,
  winnerOf: (c) => (c.rank < 7 ? "low" : c.rank > 7 ? "high" : "seven"),
  outcomes: [
    ["low", "Low"],
    ["seven", "Lucky 7"],
    ["high", "High"],
  ],
});
