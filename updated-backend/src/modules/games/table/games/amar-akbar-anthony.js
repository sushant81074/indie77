const { SUIT_BETS, isRedCard, oneCardGame } = require("./one-card");

// Amar Akbar Anthony: one card from a fresh deck. Amar wins on A-6, Akbar
// on 7-10, Anthony on J-K. Side bets: odd (A,3,5,7,9,J,K) or even, red or
// black, and the card's suit.
const bets = [
  { key: "amar", label: "Amar A–6", group: "main", hit: (c) => c.rank <= 6 },
  { key: "akbar", label: "Akbar 7–10", group: "main", hit: (c) => c.rank >= 7 && c.rank <= 10 },
  { key: "anthony", label: "Anthony J–K", group: "main", hit: (c) => c.rank >= 11 },
  { key: "odd", label: "Odd", group: "parity", hit: (c) => c.rank % 2 === 1 },
  { key: "even", label: "Even", group: "parity", hit: (c) => c.rank % 2 === 0 },
  { key: "red", label: "Red", group: "colour", hit: (c) => isRedCard(c) },
  { key: "black", label: "Black", group: "colour", hit: (c) => !isRedCard(c) },
  ...SUIT_BETS,
];

module.exports = oneCardGame({
  key: "aaa",
  name: "Amar Akbar Anthony",
  bets,
  winnerOf: (c) => (c.rank <= 6 ? "amar" : c.rank <= 10 ? "akbar" : "anthony"),
  outcomes: [
    ["amar", "Amar"],
    ["akbar", "Akbar"],
    ["anthony", "Anthony"],
  ],
});
