const { shuffle } = require("./seeded");

// Spider solitaire, 104 cards (two decks' worth), for same-deal contests:
// one suit (eight sets of spades) or two suits (four of spades, four of
// hearts).
//
// - Deal: ten columns, 6 cards in the first four and 5 in the rest, only the
//   top card face up; the other 50 make the stock (five deals of ten).
// - Any face-up card can go on a card one rank higher, of any suit, or into
//   an empty column; a run moves as a unit only if it is one suit, in order.
//   A face-down card left on top turns up.
// - A full run, king down to ace in one suit, goes off the table at once.
// - Dealing puts one card on every column; not while a column is empty.
// - Score (the usual spider scoring): 500 to start, -1 a move (a deal is a
//   move), +100 a run cleared. All eight cleared: +2 for every second left.
const RANKS = "A23456789TJQK";
const rankOf = (c) => RANKS.indexOf(c[0]) + 1;
const suitOf = (c) => c[1];
const rule = (message) => Object.assign(new Error(message), { rule: true });
const VARIANTS = { onesuit: { name: "One suit", suits: "SSSSSSSS" }, twosuits: { name: "Two suits", suits: "SSSSHHHH" } };

const newRun = (seed, variant = "onesuit") => {
  const v = VARIANTS[variant] ? variant : "onesuit";
  const deck = shuffle([...VARIANTS[v].suits].flatMap((s) => [...RANKS].map((r) => r + s)), seed);
  const tableau = [];
  for (let i = 0; i < 10; i += 1) {
    const cards = deck.splice(0, i < 4 ? 6 : 5);
    tableau.push({ down: cards.slice(0, -1), up: cards.slice(-1) });
  }
  return { variant: v, tableau, stock: deck, cleared: [], score: 500, moves: 0, done: false, won: false };
};

/** A same-suit descending run. */
const isRun = (cards) => cards.every((c, i) => i === 0 || (suitOf(c) === suitOf(cards[i - 1]) && rankOf(c) === rankOf(cards[i - 1]) - 1));

const settle = (s, pile, ctx) => {
  // A full king-to-ace run on top goes.
  if (pile.up.length >= 13) {
    const last = pile.up.slice(-13);
    if (rankOf(last[0]) === 13 && isRun(last)) {
      pile.up.splice(pile.up.length - 13, 13);
      s.cleared.push(suitOf(last[0]));
      s.score += 100;
    }
  }
  if (!pile.up.length && pile.down.length) pile.up.push(pile.down.pop());
  if (s.cleared.length === 8) {
    s.done = true;
    s.won = true;
    s.score += Math.max(0, Math.floor(ctx.secondsLeft ?? 0)) * 2;
  }
};

const act = (state, action, ctx = {}) => {
  const s = structuredClone(state);
  if (s.done) throw rule("This game is over.");
  if (action.type === "end") {
    s.done = true;
    return s;
  }
  if (action.type === "deal") {
    if (!s.stock.length) throw rule("The stock is empty.");
    if (s.tableau.some((p) => !p.up.length && !p.down.length)) throw rule("Fill every empty column before dealing.");
    for (const p of s.tableau) p.up.push(s.stock.pop());
    s.moves += 1;
    s.score -= 1;
    for (const p of s.tableau) settle(s, p, ctx);
    return s;
  }
  if (action.type !== "move") throw rule("Move cards, deal, or end the game.");
  const from = s.tableau[Number(action.from)];
  const to = s.tableau[Number(action.to)];
  if (!from || !to || from === to) throw rule("Pick two different columns.");
  const count = Math.max(1, Math.floor(Number(action.count) || 1));
  if (count > from.up.length) throw rule("Only face-up cards can move.");
  const cards = from.up.slice(-count);
  if (!isRun(cards)) throw rule("Only a run of one suit, in order, moves together.");
  const top = to.up.at(-1);
  if (top && rankOf(top) !== rankOf(cards[0]) + 1) throw rule("A card goes on one a rank higher.");
  from.up.splice(from.up.length - count, count);
  to.up.push(...cards);
  s.moves += 1;
  s.score -= 1;
  settle(s, to, ctx);
  settle(s, from, ctx);
  return s;
};

const viewOf = (s) => ({
  variant: s.variant,
  tableau: s.tableau.map((p) => ({ down: p.down.length, up: p.up })),
  stock: s.stock.length,
  deals_left: s.stock.length / 10,
  cleared: s.cleared,
  score: s.score,
  moves: s.moves,
  done: s.done,
  won: s.won,
});

const parse = (body) => {
  const type = String(body.type ?? "");
  if (type === "end" || type === "deal") return { type };
  if (type === "move") return { type, from: Number(body.from), to: Number(body.to), count: Number(body.count) || 1 };
  throw rule("Move cards, deal, or end the game.");
};

module.exports = { VARIANTS, newRun, act, viewOf, parse, isRun };
