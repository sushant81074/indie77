const random = require("../../../core/random");

// 13-card Points Rummy: the cards, the deal, and the scoring of a hand.
//
// A card is a string: rank (A 2-9 T J Q K) then suit (S H D C), e.g. "TD" is
// the ten of diamonds; "JK" is a printed joker. With two decks the same card
// can appear twice; the copies are interchangeable.
//
// One card is cut at the start of the deal: every card of its rank is a wild
// joker for that deal (if the cut card is a printed joker, the aces are).
// A joker stands in for any card in a set or sequence, and is worth nothing.
//
// A hand is declared with every card in a group: at least two sequences, at
// least one of them pure (no joker standing in for a card), and the rest
// sequences or sets. A sequence is 3+ cards of one suit in a row (the ace
// goes low, A-2-3, or high, Q-K-A); a set is 3 or 4 cards of one rank, each
// a different suit. At the end of a deal a losing hand scores the cards it
// can't group, in its best arrangement: aces and court cards 10, the rest
// their number, jokers 0, at most 80. Without a pure sequence every card
// counts; with a pure sequence but no second sequence, every card outside it.
const RANKS = "A23456789TJQK";
const SUITS = "SHDC";
const JOKER = "JK";
const HAND = 13;
const MAX_POINTS = 80;
// A drop before drawing a card in the deal, after drawing, and a wrong declaration.
const FIRST_DROP = 20;
const MIDDLE_DROP = 40;
const WRONG_SHOW = 80;

/** 1 (ace) … 13 (king); 0 for a printed joker. */
const rankOf = (card) => (card === JOKER ? 0 : RANKS.indexOf(card[0]) + 1);
const suitOf = (card) => (card === JOKER ? "" : card[1]);
/** The rank that is wild this deal, from the cut card. */
const wildRankOf = (cut) => (cut === JOKER ? 1 : rankOf(cut));
const isJoker = (card, wild) => card === JOKER || rankOf(card) === wild;
const valueOf = (card, wild) => {
  if (isJoker(card, wild)) return 0;
  const rank = rankOf(card);
  return rank === 1 || rank >= 10 ? 10 : rank;
};
const isCard = (card) => card === JOKER || (typeof card === "string" && card.length === 2 && RANKS.includes(card[0]) && SUITS.includes(card[1]));

/** One deck per two players, more for bigger tables: 52 cards and a printed joker each. */
const decksFor = (players) => (players <= 2 ? 1 : 2);
const newDeck = (decks) => {
  const cards = [];
  for (let d = 0; d < decks; d += 1) {
    for (const suit of SUITS) for (const rank of RANKS) cards.push(rank + suit);
    cards.push(JOKER);
  }
  return cards;
};
const shuffle = (cards) => {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** A fresh deal for `players`: their hands, the cut joker, the first open card and the closed stock. */
const deal = (players) => {
  const deck = shuffle(newDeck(decksFor(players)));
  const hands = Array.from({ length: players }, (_, i) => deck.slice(i * HAND, (i + 1) * HAND));
  let rest = deck.slice(players * HAND);
  const cut = rest[0];
  const open = rest[1];
  rest = rest.slice(2);
  return { hands, cut, discard: [open], stock: rest };
};

/** Removes one copy of `card` from `cards`; null when it isn't there. */
const without = (cards, card) => {
  const i = cards.indexOf(card);
  return i < 0 ? null : [...cards.slice(0, i), ...cards.slice(i + 1)];
};

const sortKey = (card) => (card === JOKER ? 999 : SUITS.indexOf(card[1]) * 20 + rankOf(card));
const byKey = (a, b) => sortKey(a) - sortKey(b);

// ---- Scoring a hand ----
const INF = { cost: Infinity };

/**
 * The cheapest way to group `nat` (cards playing as themselves) with `jokers`
 * stand-ins such that there are at least two sequences, one of them pure:
 * the points of what is left over, and the groups.
 */
const groupNaturals = (nat, jokers, wild) => {
  const n = nat.length;
  const ranks = nat.map(rankOf);
  const suits = nat.map(suitOf);
  const vals = nat.map((c) => valueOf(c, wild));
  const memo = new Map();

  // Each choice: { bits, need (jokers), kind ("pure" | "seq" | "set"), order (indices low→high, -1 for a joker) }
  const meldsAt = (i, rest, j) => {
    const out = [];
    const suit = suits[i];
    const rank = ranks[i];
    // Sets: this card with one card of each other suit chosen, jokers to make three.
    const bySuit = new Map();
    for (let k = 0; k < n; k += 1) if (k !== i && rest & (1 << k) && ranks[k] === rank && suits[k] !== suit && !bySuit.has(suits[k])) bySuit.set(suits[k], k);
    const others = [...bySuit.values()];
    for (let pick = 0; pick < 1 << others.length; pick += 1) {
      const chosen = others.filter((_, b) => pick & (1 << b));
      const size = 1 + chosen.length;
      const need = Math.max(0, 3 - size);
      if (need > j) continue;
      out.push({ bits: chosen.reduce((s, k) => s | (1 << k), 1 << i), need, kind: "set", order: [i, ...chosen, ...Array(need).fill(-1)] });
    }
    // Sequences in this suit with this card the lowest (or, for an ace, the highest).
    const at = new Map();
    for (let k = 0; k < n; k += 1) if (k !== i && rest & (1 << k) && suits[k] === suit && ranks[k] !== rank && !at.has(ranks[k])) at.set(ranks[k], k);
    const run = (lo, hi, idxOf) => {
      // Cards lo..hi in order, jokers in the gaps, padded to three.
      const order = [];
      let bits = 0;
      let gaps = 0;
      for (let r = lo; r <= hi; r += 1) {
        const k = idxOf(r);
        if (k == null) {
          order.push(-1);
          gaps += 1;
        } else {
          order.push(k);
          bits |= 1 << k;
        }
      }
      const pad = Math.max(0, 3 - (hi - lo + 1));
      const need = gaps + pad;
      if (need > j) return null;
      if (hi + pad <= 14) order.push(...Array(pad).fill(-1));
      else order.unshift(...Array(pad).fill(-1));
      return { bits, need, kind: need === 0 ? "pure" : "seq", order };
    };
    // Low: rank … hi, ending on a card held.
    let gapsUp = 0;
    for (let hi = rank; hi <= 13; hi += 1) {
      if (hi > rank && !at.has(hi)) {
        gapsUp += 1;
        if (gapsUp > j) break;
        continue;
      }
      const r = run(rank, hi, (x) => (x === rank ? i : at.get(x)));
      if (r) out.push(r);
    }
    if (rank === 1) {
      // High: lo … K, A (the ace as 14), starting on a card held.
      let gaps = 0;
      for (let lo = 13; lo >= 2; lo -= 1) {
        if (!at.has(lo)) {
          gaps += 1;
          if (gaps > j) break;
          continue;
        }
        const r = run(lo, 14, (x) => (x === 14 ? i : at.get(x)));
        if (r) out.push(r);
      }
    }
    return out;
  };

  const solve = (mask, j, pure, seqs) => {
    if (mask === 0) return pure && seqs >= 2 ? { cost: 0 } : INF;
    const key = ((mask * 32 + j) * 2 + pure) * 3 + seqs;
    if (memo.has(key)) return memo.get(key);
    let i = 0;
    while (!(mask & (1 << i))) i += 1;
    const rest = mask & ~(1 << i);
    // Left over.
    const loose = solve(rest, j, pure, seqs);
    let best = { cost: loose.cost + vals[i], take: null, next: [rest, j, pure, seqs] };
    for (const meld of meldsAt(i, rest, j)) {
      const isSeq = meld.kind !== "set";
      const next = [mask & ~meld.bits, j - meld.need, pure || meld.kind === "pure" ? 1 : 0, isSeq ? Math.min(2, seqs + 1) : seqs];
      const r = solve(...next);
      if (r.cost < best.cost) best = { cost: r.cost, take: meld, next };
    }
    memo.set(key, best);
    return best;
  };

  const full = n ? (1 << n) - 1 : 0;
  const result = solve(full, jokers, 0, 0);
  if (result.cost === Infinity) return { cost: Infinity };
  // Walk the choices back into groups.
  const melds = [];
  const loose = [];
  let state = [full, jokers, 0, 0];
  while (state[0]) {
    const step = solve(...state);
    if (step.take) melds.push(step.take);
    else {
      let i = 0;
      while (!(state[0] & (1 << i))) i += 1;
      loose.push(i);
    }
    state = step.next;
  }
  return { cost: result.cost, melds, loose, spare: state[1] };
};

/** Every way to treat the wild-rank cards: as jokers, or (in a pure sequence) as themselves. */
const subsetsOf = (cards) => {
  const out = [];
  for (let pick = 0; pick < 1 << cards.length; pick += 1) out.push(cards.filter((_, b) => pick & (1 << b)));
  return out;
};

/** The best single pure sequence's cards (for a hand with no second sequence). */
const bestPureRun = (hand, wild) => {
  let best = { value: 0, cards: null };
  for (const suit of SUITS) {
    const byRank = new Map();
    for (const c of hand) if (c !== JOKER && c[1] === suit) byRank.set(rankOf(c), c);
    if (byRank.has(1)) byRank.set(14, byRank.get(1));
    let runCards = [];
    for (let r = 1; r <= 15; r += 1) {
      // The ace can't close a run it opened (one card can't be in it twice).
      if (byRank.has(r) && r <= 14 && !(r === 14 && rankOf(runCards[0] ?? "") === 1)) runCards.push(byRank.get(r));
      else {
        if (runCards.length >= 3) {
          const value = runCards.reduce((s, c) => s + valueOf(c, wild), 0);
          if (value > best.value || !best.cards) best = { value, cards: runCards };
        }
        runCards = [];
      }
    }
  }
  return best.cards ? best : null;
};

/**
 * Scores a 13-card hand in its best arrangement: `points` (at most 80),
 * `valid` (every card grouped: a correct declaration) and `groups`
 * [{ kind: "pure" | "seq" | "set" | "loose", cards }].
 */
const scoreHand = (hand, wildCard) => {
  const wild = wildRankOf(wildCard);
  const printed = hand.filter((c) => c === JOKER);
  const wilds = hand.filter((c) => c !== JOKER && rankOf(c) === wild);
  const plain = hand.filter((c) => c !== JOKER && rankOf(c) !== wild);
  const total = hand.reduce((s, c) => s + valueOf(c, wild), 0);

  // Two sequences, one pure: only the loose cards count.
  let grouped = { cost: Infinity };
  for (const natural of subsetsOf(wilds)) {
    const nat = [...plain, ...natural].sort(byKey);
    // The wild cards not playing as themselves are jokers.
    const jokerCards = [...printed, ...natural.reduce((cards, c) => without(cards, c), [...wilds])];
    const r =groupNaturals(nat, jokerCards.length, wild);
    if (r.cost < grouped.cost) grouped = { ...r, nat, jokerCards };
    if (grouped.cost === 0) break;
  }

  const pureRun = bestPureRun(hand, wild);
  const pureOnly = pureRun ? total - pureRun.value : Infinity;
  const points = Math.min(MAX_POINTS, grouped.cost, pureOnly, total);
  const valid = grouped.cost === 0;

  let groups;
  if (grouped.cost <= pureOnly && grouped.cost <= total && grouped.cost !== Infinity) {
    const pool = [...grouped.jokerCards];
    groups = grouped.melds.map((meld) => ({ kind: meld.kind, cards: meld.order.map((k) => (k < 0 ? pool.shift() : grouped.nat[k])) }));
    // Jokers not needed join a group that can take them without spoiling the only pure sequence.
    while (pool.length) {
      const pures = groups.filter((g) => g.kind === "pure").length;
      const home = groups.find((g) => g.kind === "seq") ?? (pures > 1 ? groups.find((g) => g.kind === "pure") : null) ?? groups.find((g) => g.kind === "set" && g.cards.length < 4);
      if (!home) break;
      if (home.kind === "pure") home.kind = "seq";
      home.cards.push(pool.shift());
    }
    const loose = [...grouped.loose.map((k) => grouped.nat[k]), ...pool].sort(byKey);
    if (loose.length) groups.push({ kind: "loose", cards: loose });
  } else if (pureRun && pureOnly <= total) {
    const rest = pureRun.cards.reduce((cards, c) => without(cards, c), [...hand]);
    groups = [{ kind: "pure", cards: pureRun.cards }, { kind: "loose", cards: rest.sort(byKey) }];
  } else {
    groups = [{ kind: "loose", cards: [...hand].sort(byKey) }];
  }
  return { points, valid, groups };
};

/** The card to let go from a 14-card hand: the one leaving the fewest points (the highest card on a tie). */
const bestDiscard = (hand, cut, { keep = null } = {}) => {
  const wild = wildRankOf(cut);
  let best = null;
  for (const card of new Set(hand)) {
    if (card === keep && hand.filter((c) => c === keep).length === 1) continue;
    const { points, valid } = scoreHand(without(hand, card), cut);
    const score = points * 100 - valueOf(card, wild);
    if (!best || score < best.score) best = { card, points, valid, score };
  }
  return best;
};

/** Whether the open card is worth taking: it lowers the hand's points (jokers can't be taken from the pile). */
const wantsOpen = (hand, top, cut) => {
  if (!top || isJoker(top, wildRankOf(cut))) return false;
  const now = scoreHand(hand, cut).points;
  const after = bestDiscard([...hand, top], cut, { keep: top });
  return Boolean(after && after.points < now);
};

module.exports = {
  RANKS,
  SUITS,
  JOKER,
  HAND,
  MAX_POINTS,
  FIRST_DROP,
  MIDDLE_DROP,
  WRONG_SHOW,
  rankOf,
  suitOf,
  wildRankOf,
  isJoker,
  valueOf,
  isCard,
  decksFor,
  newDeck,
  shuffle,
  deal,
  without,
  byKey,
  scoreHand,
  bestDiscard,
  wantsOpen,
};
