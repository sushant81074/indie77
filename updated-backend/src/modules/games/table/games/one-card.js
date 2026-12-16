const { fullDeck, shuffledDeck } = require("../cards");
const { tally } = require("./colour-bets");

/**
 * Builds a one-card table: a single card from a fresh deck decides every
 * bet. `bets` are `{ key, label, group, hit(card) }`; `winnerOf(card)` names
 * the main result. Every card is equally likely, so the probabilities are
 * counted over the 52 cards exactly.
 */
const oneCardGame = ({ key, name, bets, winnerOf, outcomes, revealMs = 2600 }) => {
  const summarize = (card) => ({ card, winner: winnerOf(card) });
  const deal = () => summarize(shuffledDeck()[0]);
  const settle = (betKey, result) => (bets.find((b) => b.key === betKey).hit(result.card) ? "win" : "lose");
  const probabilities = () => tally(bets, settle, fullDeck().map((card) => ({ result: summarize(card) })));
  return {
    key,
    name,
    bets: bets.map(({ hit, ...bet }) => bet),
    deal,
    settle,
    probabilities,
    outcomes: outcomes.map(([outcome, label]) => ({ key: outcome, label, test: (r) => r.winner === outcome })),
    revealMs: () => revealMs,
  };
};

const isRedCard = (card) => card.suit === "hearts" || card.suit === "diamonds";
const SUIT_BETS = [
  ["spades", "Spades ♠"],
  ["hearts", "Hearts ♥"],
  ["clubs", "Clubs ♣"],
  ["diamonds", "Diamonds ♦"],
].map(([suit, label]) => ({ key: suit, label, group: "suit", hit: (c) => c.suit === suit }));

module.exports = { oneCardGame, isRedCard, SUIT_BETS };
