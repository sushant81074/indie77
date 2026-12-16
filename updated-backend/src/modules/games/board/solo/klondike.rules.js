const { shuffle } = require("./seeded");

// Klondike solitaire, one 52-card deck, for same-deal contests.
//
// - Deal: seven tableau piles of 1 to 7 cards, the top one face up; the rest
//   is the stock. Draw one card at a time (draw-three tables: three), to the
//   waste; an empty stock takes the waste back, unshuffled, any number of
//   times.
// - Tableau: build down in alternating colours (a red 6 on a black 7); any
//   face-up run can move as a unit; only a king (or a run headed by one)
//   goes into an empty pile. A face-down card left on top turns up.
// - Foundations: one per suit, ace to king.
// - Score (the usual solitaire scoring): waste to tableau +5, to a foundation
//   +10, a card turned up +5, foundation back to tableau -15, taking the
//   waste back -100 (draw one) or -20 (draw three); never below 0. All 52
//   home: +2 for every second left in the contest.
const RANKS = "A23456789TJQK";
const SUITS = "SHDC";
const rankOf = (c) => RANKS.indexOf(c[0]) + 1;
const suitOf = (c) => c[1];
const red = (c) => c[1] === "H" || c[1] === "D";
const rule = (message) => Object.assign(new Error(message), { rule: true });
const VARIANTS = { draw1: { name: "Draw one", draw: 1, recycle: -100 }, draw3: { name: "Draw three", draw: 3, recycle: -20 } };
const POINTS = { wasteToTableau: 5, toFoundation: 10, turnUp: 5, fromFoundation: -15 };

const newRun = (seed, variant = "draw1") => {
  const deck = shuffle([...SUITS].flatMap((s) => [...RANKS].map((r) => r + s)), seed);
  const tableau = [];
  for (let i = 0; i < 7; i += 1) {
    const cards = deck.splice(0, i + 1);
    tableau.push({ down: cards.slice(0, -1), up: cards.slice(-1) });
  }
  return { variant: VARIANTS[variant] ? variant : "draw1", tableau, stock: deck, waste: [], foundations: [[], [], [], []], score: 0, moves: 0, recycles: 0, done: false, won: false };
};

const add = (s, points) => {
  s.score = Math.max(0, s.score + points);
};
/** Can `card` go on tableau pile `pile`? */
const fitsTableau = (pile, card) => {
  const top = pile.up.at(-1);
  if (!top) return pile.down.length === 0 && rankOf(card) === 13;
  return red(top) !== red(card) && rankOf(top) === rankOf(card) + 1;
};
const fitsFoundation = (f, card) => (f.length === 0 ? rankOf(card) === 1 : suitOf(f.at(-1)) === suitOf(card) && rankOf(card) === rankOf(f.at(-1)) + 1);
const turnUp = (s, pile) => {
  if (!pile.up.length && pile.down.length) {
    pile.up.push(pile.down.pop());
    add(s, POINTS.turnUp);
  }
};
/** The foundation a card can go to now (-1 if none). */
const foundationFor = (s, card) => s.foundations.findIndex((f) => fitsFoundation(f, card));
const finish = (s, { secondsLeft = 0 } = {}) => {
  if (s.foundations.every((f) => f.length === 13)) {
    s.done = true;
    s.won = true;
    s.score += Math.max(0, Math.floor(secondsLeft)) * 2;
  }
  return s;
};

/** Where cards are taken from: "waste", "t0".."t6", "f0".."f3"; where they go: "t#" or "f#" (or "f" for any foundation). */
const parseSpot = (spot) => {
  const m = /^([wtf])(\d?)$/.exec(String(spot ?? ""));
  if (!m) return null;
  if (m[1] === "w") return { kind: "waste" };
  return { kind: m[1] === "t" ? "tableau" : "foundation", index: m[2] === "" ? null : Number(m[2]) };
};

const act = (state, action, ctx = {}) => {
  const s = structuredClone(state);
  if (s.done) throw rule("This game is over.");
  const v = VARIANTS[s.variant];
  if (action.type === "draw") {
    if (s.stock.length) {
      const n = Math.min(v.draw, s.stock.length);
      for (let i = 0; i < n; i += 1) s.waste.push(s.stock.pop());
    } else {
      if (!s.waste.length) throw rule("The stock and the waste are both empty.");
      s.stock = [...s.waste].reverse();
      s.waste = [];
      s.recycles += 1;
      add(s, v.recycle);
    }
    s.moves += 1;
    return s;
  }
  if (action.type === "end") {
    s.done = true;
    return s;
  }
  if (action.type === "auto") {
    // Everything face up and the stock gone: every card goes home.
    if (s.stock.length || s.waste.length || s.tableau.some((p) => p.down.length)) throw rule("Not yet: cards are still face down or in the stock.");
    for (let guard = 0; guard < 60; guard += 1) {
      let moved = false;
      for (const p of s.tableau) {
        const c = p.up.at(-1);
        const f = c ? foundationFor(s, c) : -1;
        if (f >= 0) {
          s.foundations[f].push(p.up.pop());
          add(s, POINTS.toFoundation);
          moved = true;
        }
      }
      if (!moved) break;
    }
    s.moves += 1;
    return finish(s, ctx);
  }
  if (action.type !== "move") throw rule("Draw, move a card, or end the game.");
  const from = parseSpot(action.from);
  const to = parseSpot(action.to);
  if (!from || !to || to.kind === "waste") throw rule("Pick where the cards come from and where they go.");
  // The cards taken.
  let cards;
  let pile;
  if (from.kind === "waste") {
    if (!s.waste.length) throw rule("The waste is empty.");
    cards = [s.waste.at(-1)];
  } else if (from.kind === "tableau") {
    pile = s.tableau[from.index];
    if (!pile) throw rule("No such pile.");
    const count = Math.max(1, Math.floor(Number(action.count) || 1));
    if (count > pile.up.length) throw rule("Only face-up cards can move.");
    cards = pile.up.slice(-count);
  } else {
    const f = s.foundations[from.index];
    if (!f?.length) throw rule("That foundation is empty.");
    if (to.kind !== "tableau") throw rule("A foundation card can only go back to the tableau.");
    cards = [f.at(-1)];
  }
  if (to.kind === "foundation") {
    if (cards.length !== 1) throw rule("One card at a time goes to a foundation.");
    const index = to.index ?? foundationFor(s, cards[0]);
    if (index < 0 || !s.foundations[index] || !fitsFoundation(s.foundations[index], cards[0])) throw rule("That card can't go to a foundation yet.");
    s.foundations[index].push(cards[0]);
    add(s, POINTS.toFoundation);
  } else {
    const target = s.tableau[to.index];
    if (!target || target === pile) throw rule("Pick another pile.");
    if (!fitsTableau(target, cards[0])) throw rule(target.up.length ? "Build down in alternating colours." : "Only a king goes into an empty pile.");
    target.up.push(...cards);
    if (from.kind === "waste") add(s, POINTS.wasteToTableau);
    if (from.kind === "foundation") add(s, POINTS.fromFoundation);
  }
  if (from.kind === "waste") s.waste.pop();
  else if (from.kind === "tableau") {
    pile.up.splice(pile.up.length - cards.length, cards.length);
    turnUp(s, pile);
  } else s.foundations[from.index].pop();
  s.moves += 1;
  return finish(s, ctx);
};

/** What the player sees: face-down cards as counts only. */
const viewOf = (s) => ({
  variant: s.variant,
  draw: VARIANTS[s.variant].draw,
  tableau: s.tableau.map((p) => ({ down: p.down.length, up: p.up })),
  stock: s.stock.length,
  waste: s.waste.slice(-3),
  waste_size: s.waste.length,
  foundations: s.foundations.map((f) => f.at(-1) ?? null),
  home: s.foundations.reduce((n, f) => n + f.length, 0),
  score: s.score,
  moves: s.moves,
  done: s.done,
  won: s.won,
  can_auto: !s.done && !s.stock.length && !s.waste.length && s.tableau.every((p) => !p.down.length),
});

const parse = (body) => {
  const type = String(body.type ?? "");
  if (type === "draw" || type === "end" || type === "auto") return { type };
  if (type === "move") return { type, from: String(body.from ?? ""), to: String(body.to ?? ""), count: Number(body.count) || 1 };
  throw rule("Draw, move a card, or end the game.");
};

module.exports = { VARIANTS, POINTS, newRun, act, viewOf, parse, fitsTableau, fitsFoundation, rankOf, red };
