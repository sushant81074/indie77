const { fullDeck, shuffledDeck } = require("../cards");
const { tally } = require("./colour-bets");

// Red & Black: three cards from a fresh deck. Red wins with two or three
// red cards, Black with two or three black ones (never a tie). Side bets:
// all three red, all three black, a pair (two or more of one rank) and
// suited (all three of one suit).
const isRed = (card) => card.suit === "hearts" || card.suit === "diamonds";
const bets = [
  { key: "red", label: "Red", group: "main" },
  { key: "black", label: "Black", group: "main" },
  { key: "all_red", label: "All red", group: "side" },
  { key: "all_black", label: "All black", group: "side" },
  { key: "pair", label: "Any pair", group: "side" },
  { key: "suited", label: "Suited", group: "side" },
];

const summarize = (cards) => {
  const reds = cards.filter(isRed).length;
  return { cards, reds, winner: reds >= 2 ? "red" : "black" };
};

const deal = () => summarize(shuffledDeck().slice(0, 3));

const settle = (key, result) => {
  const { cards, reds, winner } = result;
  const hit = {
    red: winner === "red",
    black: winner === "black",
    all_red: reds === 3,
    all_black: reds === 0,
    pair: cards[0].rank === cards[1].rank || cards[1].rank === cards[2].rank || cards[0].rank === cards[2].rank,
    suited: cards[0].suit === cards[1].suit && cards[1].suit === cards[2].suit,
  }[key];
  return hit ? "win" : "lose";
};

// Every ordered deal of three different cards is equally likely (132,600).
const probabilities = () => {
  const deck = fullDeck();
  const results = [];
  for (let i = 0; i < 52; i += 1) for (let j = 0; j < 52; j += 1) for (let k = 0; k < 52; k += 1) if (i !== j && j !== k && i !== k) results.push({ result: summarize([deck[i], deck[j], deck[k]]) });
  return tally(bets, settle, results);
};

module.exports = {
  key: "redblack",
  name: "Red & Black",
  bets,
  deal,
  settle,
  probabilities,
  outcomes: [
    { key: "red", label: "Red", test: (r) => r.winner === "red" },
    { key: "black", label: "Black", test: (r) => r.winner === "black" },
  ],
  revealMs: () => 4200,
};
