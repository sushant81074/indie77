const random = require("../../../../core/random");
const { choose } = require("../exact");

// Bingo Star: 1 to 4 tickets of 3 x 5 numbers (column c holds 3 numbers
// from 18c + 1 to 18c + 18), the bet is per ticket. 45 of the 90 balls are
// drawn; patterns completed on a ticket pay their odds x the ticket's bet:
//   V-shape, top / middle / bottom line, two sides, cross, pyramid, chess,
//   two lines, antenna, gemini, perimeter, bingo (the whole ticket).
// A pattern that lies wholly inside another completed one is not paid (only
// the bigger one). A silver ball (drawn in 30% of games) doubles, and a gold
// ball (15%) triples, every completed pattern it falls in.
//
// Bonus pattern: completing it opens a pick of 9 hidden prizes (x30 to
// x500 the ticket's bet); one pick is played.
//
// Extra balls: when three patterns are one number away (or one paying x20
// or more is), up to 10 extra balls can be bought one at a time. Each costs
// what it adds on average, divided by the RTP, rounded up to the paisa, so
// buying returns at most `rtp`.
//
// Exact odds: each ticket's 2^15 ways of being marked are counted (a given
// c numbers are exactly the marked ones with chance C(75, 45 - c) / C(90, 45));
// the special balls are uniform among the 45 drawn. The base odds below
// are scaled by one factor so a ticket returns exactly `rtp`.
const BALLS = 90;
const DRAWN = 45;
const MAX_TICKETS = 4;
const MAX_EXTRA = 10;
const SILVER = 0.3;
const GOLD = 0.15;
const BONUS_CELLS = [30, 33, 35, 40, 45, 50, 100, 250, 500];
const BONUS_MEAN = BONUS_CELLS.reduce((a, b) => a + b, 0) / BONUS_CELLS.length;

const mask = (cells) => cells.reduce((m, [r, c]) => m | (1 << (r * 5 + c)), 0);
const row = (r) => [0, 1, 2, 3, 4].map((c) => [r, c]);
const col = (c) => [0, 1, 2].map((r) => [r, c]);
const PATTERNS = [
  { key: "vshape", name: "V-shape", base: 2, cells: [[0, 0], [0, 4], [1, 1], [1, 3], [2, 2]] },
  { key: "top", name: "Top line", base: 3, cells: row(0) },
  { key: "middle", name: "Middle line", base: 3, cells: row(1) },
  { key: "bottom", name: "Bottom line", base: 3, cells: row(2) },
  { key: "sides", name: "Two sides", base: 5, cells: [...col(0), ...col(4)] },
  { key: "cross", name: "Cross", base: 8, cells: [...row(1), ...col(2)] },
  { key: "pyramid", name: "Pyramid", base: 15, cells: [...row(2), [1, 1], [1, 2], [1, 3], [0, 2]] },
  { key: "chess", name: "Chess", base: 25, cells: [0, 1, 2].flatMap((r) => [0, 1, 2, 3, 4].filter((c) => (r + c) % 2 === 0).map((c) => [r, c])) },
  { key: "twolines", name: "Two lines", base: 50, cells: [...row(0), ...row(2)] },
  { key: "antenna", name: "Antenna", base: 75, cells: [...row(1), [0, 0], [0, 2], [0, 4], [2, 0], [2, 2], [2, 4]] },
  { key: "gemini", name: "Gemini", base: 100, cells: [...row(0), ...row(2), [1, 1], [1, 3]] },
  { key: "perimeter", name: "Perimeter", base: 125, cells: [...row(0), ...row(2), [1, 0], [1, 4]] },
  { key: "bingo", name: "Bingo", base: 250, cells: [0, 1, 2].flatMap(row) },
].map((p) => ({ ...p, mask: mask(p.cells), size: p.cells.length }));
const BONUS = { key: "bonus", name: "Bonus", cells: [...row(1), ...col(1), ...col(3), [0, 0], [2, 4]] };
BONUS.cells = [...new Map(BONUS.cells.map((cell) => [cell.join(), cell])).values()];
BONUS.mask = mask(BONUS.cells);
BONUS.size = BONUS.cells.length;

const pop = (x) => {
  let c = 0;
  for (let v = x; v; v &= v - 1) c += 1;
  return c;
};

/** The paid patterns for a marked mask: completed ones not wholly inside another completed one. */
const paidPatterns = (marked) => {
  const done = PATTERNS.filter((p) => (marked & p.mask) === p.mask);
  return done.filter((p) => !done.some((q) => q !== p && (q.mask & p.mask) === p.mask));
};

/** Expected special-ball factor for a completed pattern of `size` cells (specials uniform among the drawn). */
const specialFactor = (size) => {
  const s = size / DRAWN;
  const silverIn = s;
  const goldInGivenSilverIn = (size - 1) / (DRAWN - 1);
  const goldInGivenSilverOut = size / (DRAWN - 1);
  const both = silverIn * goldInGivenSilverIn * 6 + silverIn * (1 - goldInGivenSilverIn) * 2 + (1 - silverIn) * goldInGivenSilverOut * 3 + (1 - silverIn) * (1 - goldInGivenSilverOut);
  const silverOnly = 1 + s;
  const goldOnly = 1 + 2 * s;
  return (1 - SILVER) * (1 - GOLD) + SILVER * (1 - GOLD) * silverOnly + (1 - SILVER) * GOLD * goldOnly + SILVER * GOLD * both;
};

let exact;
/** { patterns: E[base odds x special factor], bonus: P(bonus) } for one ticket, counted exactly. */
const exactTicket = () => {
  if (exact) return exact;
  const total = choose(BALLS, DRAWN);
  let patterns = 0;
  let bonus = 0;
  const chances = Object.fromEntries(PATTERNS.map((p) => [p.key, 0]));
  for (let m = 0; m < 1 << 15; m += 1) {
    const w = choose(BALLS - 15, DRAWN - pop(m)) / total;
    if (!w) continue;
    for (const p of paidPatterns(m)) {
      patterns += w * p.base * specialFactor(p.size);
      chances[p.key] += w;
    }
    if ((m & BONUS.mask) === BONUS.mask) bonus += w;
  }
  exact = { patterns, bonus, chances };
  return exact;
};

/** The factor the base odds are scaled by so a ticket returns exactly `rtp`. */
const scaleFor = (rtp) => {
  const { patterns, bonus } = exactTicket();
  return (rtp - bonus * BONUS_MEAN) / patterns;
};
const oddsTable = (rtp) => Object.fromEntries(PATTERNS.map((p) => [p.key, p.base * scaleFor(rtp)]));

// ---- Tickets ----

const newTicket = () => {
  const ticket = new Array(15).fill(0);
  for (let c = 0; c < 5; c += 1) {
    const pool = Array.from({ length: 18 }, (_, i) => c * 18 + i + 1);
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = random.integer(0, i);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const picked = pool.slice(0, 3).sort((a, b) => a - b);
    for (let r = 0; r < 3; r += 1) ticket[r * 5 + c] = picked[r];
  }
  return ticket;
};
const validTicket = (t) =>
  Array.isArray(t) &&
  t.length === 15 &&
  t.every((n, i) => Number.isInteger(n) && n >= (i % 5) * 18 + 1 && n <= (i % 5) * 18 + 18) &&
  new Set(t).size === 15;

// ---- A game's value ----

const markedMask = (ticket, marked) => ticket.reduce((m, n, i) => (marked.has(n) ? m | (1 << i) : m), 0);

/** One ticket's win (x its bet); `bonusValue` is the bonus already played (or its mean if pending). */
const ticketWin = (ticket, marked, specials, odds, bonusValue) => {
  const m = markedMask(ticket, marked);
  let win = 0;
  const paid = [];
  for (const p of paidPatterns(m)) {
    const numbers = p.cells.map(([r, c]) => ticket[r * 5 + c]);
    let factor = 1;
    if (specials.silver != null && numbers.includes(specials.silver)) factor *= 2;
    if (specials.gold != null && numbers.includes(specials.gold)) factor *= 3;
    win += odds[p.key] * factor;
    paid.push({ key: p.key, factor, multiplier: odds[p.key] * factor });
  }
  const bonusDone = (m & BONUS.mask) === BONUS.mask;
  if (bonusDone) win += bonusValue ?? BONUS_MEAN;
  return { win, paid, bonus: bonusDone, mask: m };
};

const markedOf = (state) => new Set([...state.drawn, ...state.extras]);

/** Every ticket's win now (pending bonuses at their mean when `expect`). */
const totals = (state, rtp, expect) => {
  const odds = oddsTable(rtp);
  const marked = markedOf(state);
  return state.tickets.map((ticket, i) => {
    const played = state.bonus.find((b) => b.ticket === i && b.value != null);
    return ticketWin(ticket, marked, state.specials, odds, played ? played.value : expect ? BONUS_MEAN : 0);
  });
};

/** Patterns one number away (and the top odds among them). */
const nearMisses = (state, rtp) => {
  const odds = oddsTable(rtp);
  const marked = markedOf(state);
  let count = 0;
  let best = 0;
  for (const ticket of state.tickets) {
    const m = markedMask(ticket, marked);
    for (const p of PATTERNS) {
      if (pop(p.mask & ~m) === 1) {
        count += 1;
        best = Math.max(best, odds[p.key]);
      }
    }
  }
  return { count, best };
};

const ceil2 = (v) => Math.ceil(v * 100 - 1e-7) / 100;

/** The price of the next extra ball in money (null when none is offered). */
const extraOffer = (state, rtp) => {
  if (state.extras.length >= MAX_EXTRA) return null;
  const near = nearMisses(state, rtp);
  if (!(near.count >= 3 || near.best >= 20)) return null;
  const marked = markedOf(state);
  const left = Array.from({ length: BALLS }, (_, i) => i + 1).filter((n) => !marked.has(n));
  const odds = oddsTable(rtp);
  const now = totals(state, rtp, true).reduce((s, t) => s + t.win, 0);
  let gain = 0;
  for (const ball of left) {
    const after = new Set(marked).add(ball);
    const value = state.tickets.reduce((s, ticket, i) => {
      const played = state.bonus.find((b) => b.ticket === i && b.value != null);
      return s + ticketWin(ticket, after, state.specials, odds, played ? played.value : BONUS_MEAN).win;
    }, 0);
    gain += value - now;
  }
  gain /= left.length;
  const price = ceil2((state.per * gain) / rtp);
  return price >= 0.01 ? price : null;
};

/** Opens a bonus pick for each ticket that completed it; then the next phase. */
const advance = (state, rtp) => {
  const next = { ...state, bonus: [...state.bonus] };
  totals(next, rtp, false).forEach((t, i) => {
    if (t.bonus && !next.bonus.some((b) => b.ticket === i)) next.bonus.push({ ticket: i, value: null });
  });
  if (next.bonus.some((b) => b.value == null)) return { ...next, phase: "bonus", offer: null };
  const offer = extraOffer(next, rtp);
  return { ...next, phase: offer ? "extra" : "done", offer };
};

const winNow = (state, rtp) => {
  const sum = totals(state, rtp, false).reduce((s, t) => s + t.win, 0);
  return Math.min(sum / state.tickets.length, state.cap ?? Infinity);
};

module.exports = {
  key: "bingostar",
  name: "Bingo Star",
  kind: "steps",
  settles: true,
  info: (rtp) => ({
    balls: BALLS,
    drawn: DRAWN,
    max_tickets: MAX_TICKETS,
    max_extra: MAX_EXTRA,
    silver: SILVER,
    gold: GOLD,
    bonus_cells: BONUS_CELLS,
    patterns: [
      ...PATTERNS.map((p) => ({ key: p.key, name: p.name, mask: p.mask, multiplier: p.base * scaleFor(rtp) })),
      { key: "bonus", name: "Bonus", mask: BONUS.mask, multiplier: null },
    ],
  }),
  stakeOf: (body, amount) => (Array.isArray(body.tickets) ? amount * body.tickets.length : amount),
  startCap: () => 1,
  start: (body, rtp, limits = {}) => {
    const tickets = Array.isArray(body.tickets) ? body.tickets.map((t) => (Array.isArray(t) ? t.map(Number) : t)) : [];
    if (tickets.length < 1 || tickets.length > MAX_TICKETS || !tickets.every(validTicket)) return { error: `Play 1 to ${MAX_TICKETS} valid tickets.` };
    const balls = Array.from({ length: BALLS }, (_, i) => i + 1);
    for (let i = balls.length - 1; i > 0; i -= 1) {
      const j = random.integer(0, i);
      [balls[i], balls[j]] = [balls[j], balls[i]];
    }
    const drawn = balls.slice(0, DRAWN);
    const silverAt = random.uniform() < SILVER ? random.integer(0, DRAWN - 1) : null;
    let goldAt = null;
    if (random.uniform() < GOLD) {
      do goldAt = random.integer(0, DRAWN - 1);
      while (goldAt === silverAt);
    }
    const per = Number(body.amount);
    let state = {
      tickets,
      per,
      cap: limits.max_win && per ? limits.max_win / (per * tickets.length) : null,
      drawn,
      specials: { silver: silverAt == null ? null : drawn[silverAt], gold: goldAt == null ? null : drawn[goldAt] },
      extras: [],
      bonus: [],
      moves: 0,
    };
    state = advance(state, rtp);
    return { state, done: state.phase === "done" };
  },
  act: (state, body, rtp) => {
    if (body.end) return { state: { ...state, moves: state.moves + 1, phase: "done", offer: null }, done: true };
    if (state.phase === "bonus") {
      const cell = Number(body.cell);
      if (!Number.isInteger(cell) || cell < 0 || cell > 8) return { error: "Pick one of the nine prizes." };
      const cells = [...BONUS_CELLS];
      for (let i = cells.length - 1; i > 0; i -= 1) {
        const j = random.integer(0, i);
        [cells[i], cells[j]] = [cells[j], cells[i]];
      }
      const bonus = [...state.bonus];
      const at = bonus.findIndex((b) => b.value == null);
      bonus[at] = { ...bonus[at], cells, pick: cell, value: cells[cell] };
      const next = advance({ ...state, bonus, moves: state.moves + 1 }, rtp);
      return { state: next, done: next.phase === "done" };
    }
    if (state.phase === "extra" && body.extra) {
      const marked = markedOf(state);
      const left = Array.from({ length: BALLS }, (_, i) => i + 1).filter((n) => !marked.has(n));
      const ball = left[random.integer(0, left.length - 1)];
      const price = state.offer;
      const next = advance({ ...state, extras: [...state.extras, ball], moves: state.moves + 1 }, rtp);
      return { state: next, done: next.phase === "done", extraStake: price / (state.per * state.tickets.length) };
    }
    return { error: "Nothing to do; collect or end the game." };
  },
  multiplier: (state, rtp) => winNow(state, rtp),
  canCollect: (state) => state.phase === "extra",
  view: (state, finished, rtp) => {
    const per = totals(state, rtp, false);
    return {
      phase: finished ? "done" : state.phase,
      tickets: state.tickets,
      drawn: state.drawn,
      extras: state.extras,
      specials: state.specials,
      offer: finished ? null : state.offer,
      per: state.per,
      bonus: state.bonus.map((b) => (b.value == null ? { ticket: b.ticket } : b)),
      results: per.map((t) => ({ win: t.win, paid: t.paid, bonus: t.bonus })),
    };
  },
  stepCount: (state) => state.moves,
  newTicket,
  validTicket,
  exactTicket,
  scaleFor,
  specialFactor,
  PATTERNS,
  BONUS,
  BONUS_MEAN,
};
