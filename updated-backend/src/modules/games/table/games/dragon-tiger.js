const { fullDeck, shuffledDeck } = require("../cards");
const { colourBets, colourHit, tally } = require("./colour-bets");

// Dragon Tiger: one card to Dragon, one to Tiger, from a fresh deck. The
// higher rank wins (Ace low, King high); equal ranks are a tie, which
// returns half of any Dragon or Tiger bet.
const bets = [
  { key: "dragon", label: "Dragon", group: "main" },
  { key: "tie", label: "Tie", group: "main" },
  { key: "tiger", label: "Tiger", group: "main" },
  ...colourBets("dragon", "Dragon"),
  ...colourBets("tiger", "Tiger"),
];

const summarize = (dragon, tiger) => ({ cards: { dragon, tiger }, winner: dragon.rank > tiger.rank ? "dragon" : tiger.rank > dragon.rank ? "tiger" : "tie" });

const deal = () => {
  const deck = shuffledDeck();
  return summarize(deck[0], deck[1]);
};

const settle = (key, result) => {
  if (key === "dragon" || key === "tiger") return result.winner === key ? "win" : result.winner === "tie" ? "half" : "lose";
  if (key === "tie") return result.winner === "tie" ? "win" : "lose";
  const [side, prop] = key.split("_");
  return colourHit(prop, result.cards[side]) ? "win" : "lose";
};

// Every ordered pair of different cards is equally likely.
const probabilities = () => {
  const deck = fullDeck();
  const results = [];
  for (const a of deck) for (const b of deck) if (a !== b) results.push({ result: summarize(a, b) });
  return tally(bets, settle, results);
};

module.exports = {
  key: "dragontiger",
  name: "Dragon Tiger",
  bets,
  deal,
  settle,
  probabilities,
  outcomes: ["dragon", "tiger", "tie"].map((winner) => ({ key: winner, label: winner[0].toUpperCase() + winner.slice(1), test: (r) => r.winner === winner })),
  revealMs: () => 2600,
};
