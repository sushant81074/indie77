const { isRed, shuffledDeck } = require("../cards");
const { tally } = require("./colour-bets");

// Andar Bahar: a joker card is turned up, then cards are dealt alternately
// to Andar (first) and Bahar until one matches the joker's rank; that side
// wins. Side bets on how many cards it takes and on the joker's colour.
const COUNT_RANGES = [
  [1, 5],
  [6, 10],
  [11, 15],
  [16, 25],
  [26, 30],
  [31, 35],
  [36, 40],
  [41, 49],
];
const bets = [
  { key: "andar", label: "Andar", group: "main" },
  { key: "bahar", label: "Bahar", group: "main" },
  ...COUNT_RANGES.map(([from, to]) => ({ key: `cards_${from}_${to}`, label: `${from}-${to} cards`, group: "cards" })),
  { key: "joker_red", label: "Joker red", group: "joker" },
  { key: "joker_black", label: "Joker black", group: "joker" },
];

const deal = () => {
  const [joker, ...rest] = shuffledDeck();
  const andar = [];
  const bahar = [];
  for (let i = 0; i < rest.length; i += 1) {
    (i % 2 === 0 ? andar : bahar).push(rest[i]);
    if (rest[i].rank === joker.rank) return { joker, andar, bahar, winner: i % 2 === 0 ? "andar" : "bahar", count: i + 1 };
  }
  throw new Error("unreachable: three cards match the joker");
};

const settle = (key, result) => {
  if (key === "andar" || key === "bahar") return result.winner === key ? "win" : "lose";
  if (key.startsWith("cards_")) {
    const [, from, to] = key.split("_").map(Number);
    return result.count >= from && result.count <= to ? "win" : "lose";
  }
  return (key === "joker_red") === isRed(result.joker) ? "win" : "lose";
};

// The three cards matching the joker are anywhere in the other 51, so the
// first comes k-th with weight C(51 - k, 2); the joker's colour is 50/50.
const choose2 = (n) => (n * (n - 1)) / 2;
const probabilities = () => {
  const results = [];
  for (let k = 1; k <= 49; k += 1) {
    for (const suit of ["hearts", "spades"]) {
      results.push({ w: choose2(51 - k), result: { joker: { rank: 1, suit }, winner: k % 2 === 1 ? "andar" : "bahar", count: k } });
    }
  }
  return tally(bets, settle, results);
};

module.exports = {
  key: "andarbahar",
  name: "Andar Bahar",
  bets,
  deal,
  settle,
  probabilities,
  outcomes: [
    { key: "andar", label: "Andar", test: (r) => r.winner === "andar" },
    { key: "bahar", label: "Bahar", test: (r) => r.winner === "bahar" },
  ],
  revealMs: (result) => Math.min(15000, 1600 + result.count * 280),
};
