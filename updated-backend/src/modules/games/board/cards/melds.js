const random = require("../../../../core/random");

// Cards and melds for the draw-and-discard games played with one 52-card
// deck (Straight Rummy, Gin Rummy).
//
// A card is a string: rank (A 2-9 T J Q K) then suit (S H D C), "TD" the ten
// of diamonds. A set is 3 or 4 cards of one rank; a run is 3 or more cards of
// one suit in order. With `aceHigh` an ace may also follow the king (Q-K-A),
// never both ends at once (K-A-2 is not a run).
const RANKS = "A23456789TJQK";
const SUITS = "SHDC";
const rankOf = (c) => RANKS.indexOf(c[0]) + 1;
const suitOf = (c) => c[1];
const isCard = (c) => typeof c === "string" && c.length === 2 && RANKS.includes(c[0]) && SUITS.includes(c[1]);
/** Deadwood / hand value: ace 1, number cards their number, court cards 10. */
const valueOf = (c) => Math.min(10, rankOf(c));
const handValue = (cards) => cards.reduce((s, c) => s + valueOf(c), 0);

const rule = (message) => Object.assign(new Error(message), { rule: true });
const newDeck = () => {
  const cards = [...SUITS].flatMap((s) => [...RANKS].map((r) => r + s));
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
};
/** For display: by suit (spades, hearts, clubs, diamonds), then rank. */
const ORDER = "SHCD";
const sortHand = (hand) => [...hand].sort((a, b) => ORDER.indexOf(suitOf(a)) - ORDER.indexOf(suitOf(b)) || rankOf(a) - rankOf(b));

/** A run's positions (1 … 13, or 14 for a high ace), in order, or null. */
const runPositions = (cards, aceHigh) => {
  if (cards.length < 3 || new Set(cards.map(suitOf)).size !== 1) return null;
  const low = cards.map(rankOf).sort((a, b) => a - b);
  const consecutive = (xs) => xs.every((x, i) => i === 0 || x === xs[i - 1] + 1);
  if (consecutive(low)) return low;
  if (aceHigh && low[0] === 1) {
    const high = [...low.slice(1), 14];
    if (consecutive(high)) return high;
  }
  return null;
};

/** "set", "run" or null. */
const meldKind = (cards, { aceHigh = false } = {}) => {
  if (!Array.isArray(cards) || cards.length < 3 || new Set(cards).size !== cards.length) return null;
  if (cards.length <= 4 && cards.every((c) => rankOf(c) === rankOf(cards[0]))) return "set";
  return runPositions(cards, aceHigh) ? "run" : null;
};

/** A meld's cards in table order (a run low to high). */
const orderMeld = (cards, { aceHigh = false } = {}) => {
  if (meldKind(cards, { aceHigh }) !== "run") return [...cards].sort((a, b) => SUITS.indexOf(suitOf(a)) - SUITS.indexOf(suitOf(b)));
  const pos = runPositions(cards, aceHigh);
  const highAce = pos.includes(14);
  return [...cards].sort((a, b) => (rankOf(a) === 1 && highAce ? 14 : rankOf(a)) - (rankOf(b) === 1 && highAce ? 14 : rankOf(b)));
};

/** Every meld that can be made from `hand` (sets of 3 and 4, runs of 3 or more). */
const candidateMelds = (hand, { aceHigh = false } = {}) => {
  const out = [];
  const byRank = new Map();
  for (const c of hand) byRank.set(rankOf(c), [...(byRank.get(rankOf(c)) ?? []), c]);
  for (const cards of byRank.values()) {
    if (cards.length < 3) continue;
    if (cards.length === 4) out.push([...cards]);
    for (let i = 0; i < cards.length; i += 1) for (let j = i + 1; j < cards.length; j += 1) for (let k = j + 1; k < cards.length; k += 1) out.push([cards[i], cards[j], cards[k]]);
  }
  for (const suit of SUITS) {
    const at = new Map(hand.filter((c) => suitOf(c) === suit).map((c) => [rankOf(c), c]));
    if (aceHigh && at.has(1)) at.set(14, at.get(1));
    for (let start = 1; start <= 12; start += 1) {
      const run = [];
      for (let r = start; r <= (aceHigh ? 14 : 13) && at.has(r); r += 1) {
        run.push(at.get(r));
        if (run.length >= 3 && new Set(run).size === run.length) out.push([...run]);
      }
    }
  }
  return out;
};

/**
 * The arrangement of `hand` into melds that leaves the least deadwood:
 * { melds, deadwood (cards), points }. `extra` adds other groups the cards
 * may go into (Gin: lay-offs onto the knocker's melds), as { cards, layoff }.
 */
const bestArrangement = (hand, { aceHigh = false, extra = [] } = {}) => {
  const groups = [...candidateMelds(hand, { aceHigh }).map((cards) => ({ cards })), ...extra];
  const value = (cards) => handValue(cards);
  // Higher-value groups first: better bounds sooner.
  groups.sort((a, b) => value(b.cards) - value(a.cards));
  const total = handValue(hand);
  let best = { used: [], covered: 0 };
  const search = (from, used, taken, covered) => {
    if (covered > best.covered) best = { used: [...used], covered };
    for (let i = from; i < groups.length; i += 1) {
      const g = groups[i];
      if (g.cards.some((c) => taken.has(c))) continue;
      for (const c of g.cards) taken.add(c);
      used.push(g);
      search(i + 1, used, taken, covered + value(g.cards));
      used.pop();
      for (const c of g.cards) taken.delete(c);
    }
  };
  search(0, [], new Set(), 0);
  const covered = new Set(best.used.flatMap((g) => g.cards));
  const deadwood = hand.filter((c) => !covered.has(c));
  return {
    melds: best.used.filter((g) => !g.layoff).map((g) => orderMeld(g.cards, { aceHigh })),
    layoffs: best.used.filter((g) => g.layoff),
    deadwood: sortHand(deadwood),
    points: total - best.covered,
  };
};

/** The cards that can extend a meld on the table (`cards` added at once), or null when they can't. */
const extend = (meld, cards, { aceHigh = false } = {}) => {
  const all = [...meld, ...cards];
  const kind = meldKind(all, { aceHigh });
  if (!kind) return null;
  // A set stays a set, a run a run (three 7s plus the 8 is never right).
  if (kind !== meldKind(meld, { aceHigh })) return null;
  return orderMeld(all, { aceHigh });
};

/**
 * Lay-off groups onto a meld for the cards in `hand`: the fourth card of a
 * set; for a run, each extension below it and above it (contiguous).
 */
const layoffGroups = (meld, hand, { aceHigh = false } = {}) => {
  const groups = [];
  const kind = meldKind(meld, { aceHigh });
  if (kind === "set") {
    for (const c of hand) if (meld.length < 4 && rankOf(c) === rankOf(meld[0]) && !meld.includes(c)) groups.push({ cards: [c], layoff: meld });
    return groups;
  }
  if (kind !== "run") return groups;
  const pos = runPositions(meld, aceHigh);
  const suit = suitOf(meld[0]);
  const at = new Map(hand.filter((c) => suitOf(c) === suit).map((c) => [rankOf(c), c]));
  if (aceHigh && at.has(1)) at.set(14, at.get(1));
  const below = [];
  for (let r = pos[0] - 1; r >= 1 && at.has(r); r -= 1) {
    below.push(at.get(r));
    groups.push({ cards: [...below], layoff: meld });
  }
  const above = [];
  for (let r = pos[pos.length - 1] + 1; r <= (aceHigh ? 14 : 13) && at.has(r); r += 1) {
    // An ace used low can't also be the high end.
    if (r === 14 && pos[0] === 1) break;
    above.push(at.get(r));
    groups.push({ cards: [...above], layoff: meld });
  }
  return groups;
};

/** Removes one copy of each of `cards` from `hand` (null if any is missing). */
const take = (hand, cards) => {
  const left = [...hand];
  for (const c of cards) {
    const i = left.indexOf(c);
    if (i < 0) return null;
    left.splice(i, 1);
  }
  return left;
};

module.exports = { RANKS, SUITS, rankOf, suitOf, isCard, valueOf, handValue, rule, newDeck, sortHand, meldKind, orderMeld, candidateMelds, bestArrangement, extend, layoffGroups, take, runPositions };
