const { shuffledDeck } = require("../cards");
const teenPatti = require("./teen-patti");

// Teen Patti Muflis: dealt like Teen Patti (three cards each to Player A
// and Player B from a fresh deck), but the rankings are reversed: the
// lowest hand wins (a plain 5-3-2 high card beats everything, a trail of
// aces loses to everything). Equal hands tie, refunding A and B bets.
// The chances are Teen Patti's mirrored: A beats B in Muflis exactly when
// B would beat A in Teen Patti, so they come from the same exact counts.
const bets = [
  { key: "a", label: "Player A", group: "main" },
  { key: "tie", label: "Tie", group: "main" },
  { key: "b", label: "Player B", group: "main" },
  { key: "a_highcard", label: "A high card", group: "side" },
  { key: "b_highcard", label: "B high card", group: "side" },
];

const summarize = (a, b) => {
  const ha = teenPatti.evaluate(a);
  const hb = teenPatti.evaluate(b);
  return { cards: { a, b }, hands: { a: ha.name, b: hb.name }, classes: { a: ha.cls, b: hb.cls }, winner: ha.score < hb.score ? "a" : hb.score < ha.score ? "b" : "tie" };
};

const deal = () => {
  const deck = shuffledDeck();
  return summarize([deck[0], deck[2], deck[4]], [deck[1], deck[3], deck[5]]);
};

const settle = (key, result) => {
  if (key === "a" || key === "b") return result.winner === key ? "win" : result.winner === "tie" ? "push" : "lose";
  if (key === "tie") return result.winner === "tie" ? "win" : "lose";
  // High card: the best class of hand in Muflis (no pair, colour, run or trail).
  return result.classes[key[0]] === 0 ? "win" : "lose";
};

let cached;
const probabilities = () => {
  if (cached) return cached;
  const base = teenPatti.probabilities();
  const pHigh = 1 - base.a_pairplus.win;
  cached = {
    a: { ...base.a },
    b: { ...base.b },
    tie: { ...base.tie },
    a_highcard: { win: pHigh, push: 0, half: 0 },
    b_highcard: { win: pHigh, push: 0, half: 0 },
  };
  return cached;
};

module.exports = {
  key: "muflis",
  name: "Teen Patti Muflis",
  bets,
  deal,
  settle,
  probabilities,
  outcomes: [
    { key: "a", label: "Player A", test: (r) => r.winner === "a" },
    { key: "b", label: "Player B", test: (r) => r.winner === "b" },
    { key: "tie", label: "Tie", test: (r) => r.winner === "tie" },
  ],
  revealMs: () => 5200,
};
