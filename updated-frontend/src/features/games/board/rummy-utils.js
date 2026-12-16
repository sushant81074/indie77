// Rummy cards on the page: a card is rank + suit ("TD" is the ten of
// diamonds), "JK" a printed joker; the cut card's rank is wild. The server
// scores hands; these helpers only sort the player's own cards and label the
// groups they make, as they arrange them.
export const RANKS = "A23456789TJQK";
export const JOKER = "JK";
export const SUIT_NAME = { S: "spades", H: "hearts", D: "diamonds", C: "clubs" };
// Black and red alternate when sorted.
const SUIT_ORDER = "SHCD";
export const MAX_POINTS = 80;

export const rankOf = (card) => (card === JOKER ? 0 : RANKS.indexOf(card[0]) + 1);
export const rankLabel = (card) => (card[0] === "T" ? "10" : card[0]);
export const wildRankOf = (cut) => (!cut ? 0 : cut === JOKER ? 1 : rankOf(cut));
export const isJoker = (card, wild) => card === JOKER || rankOf(card) === wild;
export const valueOf = (card, wild) => {
  if (isJoker(card, wild)) return 0;
  const rank = rankOf(card);
  return rank === 1 || rank >= 10 ? 10 : rank;
};
export const cardName = (card) => (card === JOKER ? "Joker" : `${{ A: "Ace", J: "Jack", Q: "Queen", K: "King", T: "10" }[card[0]] ?? card[0]} of ${SUIT_NAME[card[1]]}`);

const byRank = (a, b) => rankOf(a) - rankOf(b);

/** The hand sorted into suits, the jokers on their own at the end. */
export const sortHand = (hand, wild) => {
  const groups = [...SUIT_ORDER].map((suit) => hand.filter((c) => !isJoker(c, wild) && c[1] === suit).sort(byRank));
  groups.push(hand.filter((c) => isJoker(c, wild)));
  return groups.filter((g) => g.length);
};

/**
 * The groups kept in step with the hand: cards no longer held come out, new
 * ones join a group of their own at the end (returned as `fresh`).
 */
export const reconcile = (groups, hand) => {
  const left = new Map();
  for (const c of hand) left.set(c, (left.get(c) ?? 0) + 1);
  const kept = groups.map((g) =>
    g.filter((c) => {
      const n = left.get(c) ?? 0;
      if (!n) return false;
      left.set(c, n - 1);
      return true;
    })
  );
  const fresh = [...left].flatMap(([c, n]) => Array(n).fill(c));
  return { groups: [...kept, fresh].filter((g) => g.length), fresh };
};

const consecutive = (ranks) => ranks.every((r, i) => i === 0 || r === ranks[i - 1] + 1);

/** What a group makes: "pure" (a sequence without jokers), "seq", "set", or null. */
export const meldKind = (cards, wild) => {
  if (cards.length < 3) return null;
  // Every card as itself: a pure sequence (a wild card in its own place counts).
  if (!cards.includes(JOKER) && new Set(cards.map((c) => c[1])).size === 1) {
    const low = cards.map(rankOf).sort((a, b) => a - b);
    const high = low.map((r) => (r === 1 ? 14 : r)).sort((a, b) => a - b);
    if (new Set(low).size === low.length && (consecutive(low) || consecutive(high))) return "pure";
  }
  const plain = cards.filter((c) => !isJoker(c, wild));
  if (!plain.length) return null;
  const jokers = cards.length - plain.length;
  // A sequence with jokers in the gaps.
  if (new Set(plain.map((c) => c[1])).size === 1) {
    const low = plain.map(rankOf).sort((a, b) => a - b);
    if (new Set(low).size === low.length) {
      const high = low.map((r) => (r === 1 ? 14 : r)).sort((a, b) => a - b);
      const fits = (rs) => rs[rs.length - 1] - rs[0] + 1 <= plain.length + jokers;
      if (fits(low) || fits(high)) return "seq";
    }
  }
  // A set: one rank, every suit different, three or four cards.
  if (cards.length <= 4 && new Set(plain.map(rankOf)).size === 1 && new Set(plain.map((c) => c[1])).size === plain.length) return "set";
  return null;
};

/**
 * The points of the hand as the player has grouped it, the way the deal's end
 * counts them: with two sequences, one pure, only the cards outside valid
 * groups; with a pure sequence alone, every card outside pure sequences; else all.
 */
export const pointsOf = (groups, wild) => {
  const kinds = groups.map((g) => meldKind(g, wild));
  const sum = (gs) => gs.flat().reduce((s, c) => s + valueOf(c, wild), 0);
  const pures = kinds.filter((k) => k === "pure").length;
  const seqs = kinds.filter((k) => k === "pure" || k === "seq").length;
  let points;
  if (pures >= 1 && seqs >= 2) points = sum(groups.filter((_, i) => !kinds[i]));
  else if (pures >= 1) points = sum(groups.filter((_, i) => kinds[i] !== "pure"));
  else points = sum(groups);
  return { points: Math.min(MAX_POINTS, points), kinds, ready: pures >= 1 && seqs >= 2 && kinds.every(Boolean) };
};

export const KIND_LABEL = { pure: "Pure sequence", seq: "Sequence", set: "Set", loose: "Unmatched" };
