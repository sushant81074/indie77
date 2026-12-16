const { SUIT_BETS, isRedCard, oneCardGame } = require("./one-card");

// 7 Up 7 Down (cards): one card from a fresh deck. 7 Down is A-6, 7 Up is
// 8-K, and a 7 wins only the 7 bet. Side bets: the card's suit, red or
// black, and picture (J, Q, K) or number (A-10).
const bets = [
  { key: "down", label: "7 Down", group: "main", hit: (c) => c.rank <= 6 },
  { key: "seven", label: "Exactly 7", group: "main", hit: (c) => c.rank === 7 },
  { key: "up", label: "7 Up", group: "main", hit: (c) => c.rank >= 8 },
  { key: "red", label: "Red", group: "colour", hit: (c) => isRedCard(c) },
  { key: "black", label: "Black", group: "colour", hit: (c) => !isRedCard(c) },
  { key: "picture", label: "Picture J·Q·K", group: "type", hit: (c) => c.rank >= 11 },
  { key: "number", label: "Number A–10", group: "type", hit: (c) => c.rank <= 10 },
  ...SUIT_BETS,
];

module.exports = oneCardGame({
  key: "updown7",
  name: "7 Up 7 Down",
  bets,
  winnerOf: (c) => (c.rank < 7 ? "down" : c.rank > 7 ? "up" : "seven"),
  outcomes: [
    ["down", "7 Down"],
    ["seven", "Exactly 7"],
    ["up", "7 Up"],
  ],
});
