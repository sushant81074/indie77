const random = require("../../../core/random");

// Cards for the dealer tables: decks (with jokers for Pai Gow), shuffling,
// and the three-card hand ranking (Three Card Poker). Cards are codes like
// "AS", "TD"; "JK" is the joker.
const RANKS = "23456789TJQKA";
const SUITS = "SHDC";
const rankOf = (c) => RANKS.indexOf(c[0]) + 2;

const newDeck = (decks = 1, jokers = 0) => {
  const cards = [];
  for (let d = 0; d < decks; d += 1) for (const s of SUITS) for (const r of RANKS) cards.push(r + s);
  for (let j = 0; j < jokers; j += 1) cards.push("JK");
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const k = random.integer(0, i);
    [cards[i], cards[k]] = [cards[k], cards[i]];
  }
  return cards;
};

// Three-card hands: straight flush > three of a kind > straight > flush > pair > high card.
const NAMES3 = ["High card", "Pair", "Flush", "Straight", "Three of a kind", "Straight flush"];
const threeCardOf = (cards) => {
  const v = cards.map(rankOf).sort((a, b) => b - a);
  const flush = cards.every((c) => c[1] === cards[0][1]);
  // A-2-3 is the lowest straight (its top card counts as 3).
  const wheel = v[0] === 14 && v[1] === 3 && v[2] === 2;
  const straight = wheel || (v[0] - v[1] === 1 && v[1] - v[2] === 1);
  const top = wheel ? 3 : v[0];
  let kind;
  let ranks = v;
  if (straight && flush) [kind, ranks] = [5, [top]];
  else if (v[0] === v[2]) kind = 4;
  else if (straight) [kind, ranks] = [3, [top]];
  else if (flush) kind = 2;
  else if (v[0] === v[1] || v[1] === v[2]) {
    kind = 1;
    const pair = v[1];
    ranks = [pair, v[0] === pair ? v[2] : v[0]];
  } else kind = 0;
  return { kind, name: NAMES3[kind], ranks, cards };
};
const compare3 = (a, b) => {
  if (a.kind !== b.kind) return a.kind - b.kind;
  for (let i = 0; i < Math.max(a.ranks.length, b.ranks.length); i += 1) if ((a.ranks[i] ?? 0) !== (b.ranks[i] ?? 0)) return (a.ranks[i] ?? 0) - (b.ranks[i] ?? 0);
  return 0;
};

module.exports = { RANKS, SUITS, rankOf, newDeck, threeCardOf, compare3 };
