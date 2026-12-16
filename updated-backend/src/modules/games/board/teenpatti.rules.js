const random = require("../../../core/random");

// Teen Patti: the deal and the ranking of three-card hands.
//
// Cards are written as in Rummy: rank (A 2-9 T J Q K) then suit (S H D C).
// One 52-card deck, three cards each. Hands rank, best first:
//   trail (three of a rank, aces highest), pure sequence (a run in one suit),
//   sequence (a run), colour (one suit), pair, high card.
// In a run the ace is high (A-K-Q, the best) or low (A-2-3, second best, above
// K-Q-J). Equal kinds compare card by card, highest first (a pair by its rank,
// then the odd card).
const RANKS = "23456789TJQKA";
const SUITS = "SHDC";
const KINDS = ["High card", "Pair", "Colour", "Sequence", "Pure sequence", "Trail"];

/** 2 … 14 (ace). */
const rankOf = (card) => RANKS.indexOf(card[0]) + 2;
const isCard = (card) => typeof card === "string" && card.length === 2 && RANKS.includes(card[0]) && SUITS.includes(card[1]);

const shuffle = (cards) => {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** Three cards each from one shuffled deck. */
const deal = (players) => {
  const deck = shuffle([...SUITS].flatMap((suit) => [...RANKS].map((rank) => rank + suit)));
  return Array.from({ length: players }, (_, i) => deck.slice(i * 3, i * 3 + 3));
};

/** A run's strength: A-K-Q 15, A-2-3 14, then by its top card (K-Q-J 13 … 4-3-2 4); null if not a run. */
const runOf = (ranks) => {
  const [a, b, c] = ranks;
  if (a === 14 && b === 13 && c === 12) return 15;
  if (a === 14 && b === 3 && c === 2) return 14;
  if (a === b + 1 && b === c + 1) return a;
  return null;
};

/** A hand's kind (0 high card … 5 trail), its name and what breaks a tie, best first. */
const handOf = (cards) => {
  const ranks = cards.map(rankOf).sort((x, y) => y - x);
  const flush = new Set(cards.map((c) => c[1])).size === 1;
  const run = runOf(ranks);
  let kind;
  let keys;
  if (ranks[0] === ranks[2]) [kind, keys] = [5, [ranks[0]]];
  else if (run && flush) [kind, keys] = [4, [run]];
  else if (run) [kind, keys] = [3, [run]];
  else if (flush) [kind, keys] = [2, ranks];
  else if (ranks[0] === ranks[1] || ranks[1] === ranks[2]) {
    const pair = ranks[1];
    [kind, keys] = [1, [pair, ranks[0] === pair ? ranks[2] : ranks[0]]];
  } else [kind, keys] = [0, ranks];
  return { kind, name: KINDS[kind], keys };
};

/** > 0 when hand `a` beats `b`, < 0 when it loses, 0 when they are equal. */
const compare = (a, b) => {
  const x = handOf(a);
  const y = handOf(b);
  if (x.kind !== y.kind) return x.kind - y.kind;
  for (let i = 0; i < x.keys.length; i += 1) if (x.keys[i] !== y.keys[i]) return x.keys[i] - y.keys[i];
  return 0;
};

module.exports = { RANKS, SUITS, KINDS, rankOf, isCard, shuffle, deal, handOf, compare };
