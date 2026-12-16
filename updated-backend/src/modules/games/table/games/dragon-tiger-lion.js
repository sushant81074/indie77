const { fullDeck, shuffledDeck, suitOrder } = require("../cards");
const { colourBets, colourHit, tally } = require("./colour-bets");

// Dragon Tiger Lion: one card each from a fresh deck; the highest rank wins
// (Ace low, King high), and equal top ranks go to the higher suit
// (spades, hearts, clubs, diamonds), so there is always one winner.
const HANDS = ["dragon", "tiger", "lion"];
const bets = [
  ...HANDS.map((hand) => ({ key: hand, label: hand[0].toUpperCase() + hand.slice(1), group: "main" })),
  ...HANDS.flatMap((hand) => colourBets(hand, hand[0].toUpperCase() + hand.slice(1))),
];

const strength = (card) => card.rank * 4 + suitOrder(card);
const summarize = (dragon, tiger, lion) => {
  const cards = { dragon, tiger, lion };
  const winner = HANDS.reduce((best, hand) => (strength(cards[hand]) > strength(cards[best]) ? hand : best), "dragon");
  return { cards, winner };
};

const deal = () => {
  const deck = shuffledDeck();
  return summarize(deck[0], deck[1], deck[2]);
};

const settle = (key, result) => {
  if (HANDS.includes(key)) return result.winner === key ? "win" : "lose";
  const [hand, prop] = key.split("_");
  return colourHit(prop, result.cards[hand]) ? "win" : "lose";
};

const probabilities = () => {
  const deck = fullDeck();
  const results = [];
  for (const a of deck) for (const b of deck) if (a !== b) for (const c of deck) if (c !== a && c !== b) results.push({ result: summarize(a, b, c) });
  return tally(bets, settle, results);
};

module.exports = {
  key: "dtl",
  name: "Dragon Tiger Lion",
  bets,
  deal,
  settle,
  probabilities,
  outcomes: HANDS.map((hand) => ({ key: hand, label: hand[0].toUpperCase() + hand.slice(1), test: (r) => r.winner === hand })),
  revealMs: () => 3400,
};
