const { shuffledDeck } = require("../../table/cards");
const { choose } = require("../exact");

// Twenty-One: choose to play with 2 to 7 cards; they are dealt from one
// fresh 52-card deck and added up (2-10 at face value, J/Q/K 10, an ace 1
// or 11, whichever is better). A total of 16 to 21 wins; each total pays
// from that card count's paytable. The prizes rise geometrically from 16 to
// a top prize on 21 (x1500 with seven cards), the ratio solved so each
// paytable returns exactly rtp. One click.
const MIN_CARDS = 2;
const MAX_CARDS = 7;
const TOTALS = [16, 17, 18, 19, 20, 21];
const TOP = { 2: 4.8, 3: 7, 4: 12, 5: 45, 6: 250, 7: 1500 };
// Cards of each value in a deck (value 10: tens and court cards).
const AVAILABLE = [0, 4, 4, 4, 4, 4, 4, 4, 4, 4, 16];

const valueOf = (card) => Math.min(card.rank, 10);
const totalOf = (cards) => {
  const hard = cards.reduce((s, c) => s + valueOf(c), 0);
  return cards.some((c) => c.rank === 1) && hard + 10 <= 21 ? hard + 10 : hard;
};

/** Exact chance of each total with n cards (counted over every n-card hand). */
const totalChances = (n) => {
  const out = {};
  const all = choose(52, n);
  const walk = (value, left, hard, ace, ways) => {
    if (value > 10) {
      if (left) return;
      const total = ace && hard + 10 <= 21 ? hard + 10 : hard;
      out[total] = (out[total] ?? 0) + ways / all;
      return;
    }
    for (let c = 0; c <= Math.min(left, AVAILABLE[value]); c += 1)
      walk(value + 1, left - c, hard + c * value, ace || (value === 1 && c > 0), ways * choose(AVAILABLE[value], c));
  };
  walk(1, n, 0, false, 1);
  return out;
};

const build = (n, rtp) => {
  const p = totalChances(n);
  const top = TOP[n];
  const ev = (g) => TOTALS.reduce((s, t) => s + (p[t] ?? 0) * top * g ** (t - 21), 0);
  let lo = 1.0001;
  let hi = 1000;
  for (let i = 0; i < 200; i += 1) {
    const mid = Math.sqrt(lo * hi);
    if (ev(mid) > rtp) lo = mid;
    else hi = mid;
  }
  const pays = Object.fromEntries(TOTALS.map((t) => [t, top * lo ** (t - 21)]));
  const scale = rtp / TOTALS.reduce((s, t) => s + (p[t] ?? 0) * pays[t], 0);
  for (const t of TOTALS) pays[t] *= scale;
  return pays;
};

const cache = new Map();
const paysFor = (n, rtp) => {
  const id = `${n}|${rtp}`;
  if (!cache.has(id)) cache.set(id, build(n, rtp));
  return cache.get(id);
};

module.exports = {
  key: "twentyone",
  name: "Twenty-One",
  kind: "single",
  info: (rtp) => ({
    min_cards: MIN_CARDS,
    max_cards: MAX_CARDS,
    totals: TOTALS,
    paytables: Object.fromEntries(Array.from({ length: MAX_CARDS - MIN_CARDS + 1 }, (_, i) => [i + MIN_CARDS, paysFor(i + MIN_CARDS, rtp)])),
  }),
  validate: (body) => {
    const cards = Number(body.cards);
    if (!Number.isInteger(cards) || cards < MIN_CARDS || cards > MAX_CARDS) return { error: `Play with ${MIN_CARDS} to ${MAX_CARDS} cards.` };
    return { params: { cards } };
  },
  maxMultiplier: (params, rtp) => Math.max(...Object.values(paysFor(params.cards, rtp))),
  draw: () => ({ deck: shuffledDeck().slice(0, MAX_CARDS) }),
  settle: (params, result, rtp) => {
    const cards = result.deck.slice(0, params.cards);
    const total = totalOf(cards);
    return { cards, total, multiplier: paysFor(params.cards, rtp)[total] ?? 0 };
  },
  expectedReturn: (n, rtp) => {
    const p = totalChances(n);
    return TOTALS.reduce((s, t) => s + (p[t] ?? 0) * paysFor(n, rtp)[t], 0);
  },
  totalChances,
  totalOf,
  paysFor,
};
