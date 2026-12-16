const { shuffle } = require("./seeded");

// FreeCell, one 52-card deck, every card face up, for same-deal contests.
//
// - Deal: eight tableau columns (7, 7, 7, 7, 6, 6, 6, 6); four free cells
//   and four foundations start empty.
// - A free cell holds one card. Tableau: build down in alternating colours;
//   any card (or valid run) goes into an empty column. A run moves as a unit
//   when there is room to move it one card at a time: at most (free cells +
//   1) x 2^(empty columns), not counting an empty column it moves into.
// - Foundations: one per suit, ace to king; cards don't come back.
// - Score: +10 a card home; all 52 home: +2 for every second left.
const RANKS = "A23456789TJQK";
const SUITS = "SHDC";
const rankOf = (c) => RANKS.indexOf(c[0]) + 1;
const suitOf = (c) => c[1];
const red = (c) => c[1] === "H" || c[1] === "D";
const rule = (message) => Object.assign(new Error(message), { rule: true });
const VARIANTS = { standard: { name: "Classic" } };

const newRun = (seed) => {
  const deck = shuffle([...SUITS].flatMap((s) => [...RANKS].map((r) => r + s)), seed);
  const tableau = Array.from({ length: 8 }, () => []);
  deck.forEach((c, i) => tableau[i % 8].push(c));
  return { variant: "standard", tableau, cells: [null, null, null, null], foundations: [[], [], [], []], score: 0, moves: 0, done: false, won: false };
};

const fitsOn = (top, card) => red(top) !== red(card) && rankOf(top) === rankOf(card) + 1;
const isRun = (cards) => cards.every((c, i) => i === 0 || fitsOn(cards[i - 1], c));
const fitsFoundation = (f, card) => (f.length === 0 ? rankOf(card) === 1 : suitOf(f.at(-1)) === suitOf(card) && rankOf(card) === rankOf(f.at(-1)) + 1);
/** The most cards that can move as a unit (into an empty column: that column doesn't count). */
const maxMove = (s, toEmpty) => {
  const free = s.cells.filter((c) => c == null).length;
  const empty = s.tableau.filter((p) => !p.length).length - (toEmpty ? 1 : 0);
  return (free + 1) * 2 ** Math.max(0, empty);
};
const finish = (s, { secondsLeft = 0 } = {}) => {
  if (s.foundations.every((f) => f.length === 13)) {
    s.done = true;
    s.won = true;
    s.score += Math.max(0, Math.floor(secondsLeft)) * 2;
  }
  return s;
};
const parseSpot = (spot) => {
  const m = /^([tcf])(\d?)$/.exec(String(spot ?? ""));
  if (!m) return null;
  return { kind: { t: "tableau", c: "cell", f: "foundation" }[m[1]], index: m[2] === "" ? null : Number(m[2]) };
};

const act = (state, action, ctx = {}) => {
  const s = structuredClone(state);
  if (s.done) throw rule("This game is over.");
  if (action.type === "end") {
    s.done = true;
    return s;
  }
  if (action.type === "auto") {
    // Sends home every card that can go (safe or not), until none can.
    let moved = 0;
    for (let guard = 0; guard < 60; guard += 1) {
      let any = false;
      const tops = [...s.tableau.map((p, i) => ({ c: p.at(-1), take: () => s.tableau[i].pop() })), ...s.cells.map((c, i) => ({ c, take: () => ((s.cells[i] = null), c) }))];
      for (const t of tops) {
        if (!t.c) continue;
        const f = s.foundations.findIndex((x) => fitsFoundation(x, t.c));
        if (f < 0) continue;
        s.foundations[f].push(t.take());
        s.score += 10;
        moved += 1;
        any = true;
        break;
      }
      if (!any) break;
    }
    if (!moved) throw rule("No card can go home now.");
    s.moves += 1;
    return finish(s, ctx);
  }
  if (action.type !== "move") throw rule("Move a card, or end the game.");
  const from = parseSpot(action.from);
  const to = parseSpot(action.to);
  if (!from || !to || from.kind === "foundation") throw rule("Pick where the cards come from and where they go.");
  const count = Math.max(1, Math.floor(Number(action.count) || 1));
  let cards;
  if (from.kind === "cell") {
    const c = s.cells[from.index];
    if (!c) throw rule("That cell is empty.");
    cards = [c];
  } else {
    const pile = s.tableau[from.index];
    if (!pile || count > pile.length) throw rule("Not that many cards there.");
    cards = pile.slice(-count);
    if (!isRun(cards)) throw rule("Only a run in alternating colours moves together.");
  }
  if (to.kind === "foundation") {
    if (cards.length !== 1) throw rule("One card at a time goes home.");
    const index = to.index ?? s.foundations.findIndex((f) => fitsFoundation(f, cards[0]));
    if (index < 0 || !fitsFoundation(s.foundations[index], cards[0])) throw rule("That card can't go home yet.");
    s.foundations[index].push(cards[0]);
    s.score += 10;
  } else if (to.kind === "cell") {
    if (cards.length !== 1) throw rule("A free cell holds one card.");
    const index = to.index ?? s.cells.findIndex((c) => c == null);
    if (index < 0 || s.cells[index] != null) throw rule("No free cell there.");
    s.cells[index] = cards[0];
  } else {
    const target = s.tableau[to.index];
    if (!target || (from.kind === "tableau" && from.index === to.index)) throw rule("Pick another column.");
    if (target.length && !fitsOn(target.at(-1), cards[0])) throw rule("Build down in alternating colours.");
    if (cards.length > maxMove(s, !target.length)) throw rule(`With the free cells and columns you have, you can move ${maxMove(s, !target.length)} cards at once.`);
    target.push(...cards);
  }
  if (from.kind === "cell") s.cells[from.index] = null;
  else s.tableau[from.index].splice(s.tableau[from.index].length - cards.length, cards.length);
  s.moves += 1;
  return finish(s, ctx);
};

const viewOf = (s) => ({
  variant: s.variant,
  tableau: s.tableau,
  cells: s.cells,
  foundations: s.foundations.map((f) => f.at(-1) ?? null),
  home: s.foundations.reduce((n, f) => n + f.length, 0),
  max_move: maxMove(s, false),
  score: s.score,
  moves: s.moves,
  done: s.done,
  won: s.won,
});

const parse = (body) => {
  const type = String(body.type ?? "");
  if (type === "end" || type === "auto") return { type };
  if (type === "move") return { type, from: String(body.from ?? ""), to: String(body.to ?? ""), count: Number(body.count) || 1 };
  throw rule("Move a card, or end the game.");
};

module.exports = { VARIANTS, newRun, act, viewOf, parse, maxMove, isRun };
