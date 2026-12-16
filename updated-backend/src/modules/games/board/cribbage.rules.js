const random = require("../../../core/random");

// Cribbage, two players, one 52-card deck; first to 121 (61 on quick
// tables) wins the moment they reach it.
//
// - Deal: 6 cards each; each puts 2 into the crib (the dealer's). The
//   starter is turned from the stock; a jack pays the dealer 2 ("his heels").
// - The play: the non-dealer leads; cards go down in turn, the count (aces
//   1, court cards 10) never above 31. A player who can't play says "go"; the
//   other plays on while they can. Scoring as cards go down: 15 = 2, 31 = 2,
//   a pair with the card before 2 (three of a kind 6, four 12), a run of the
//   last 3+ cards in any order 1 a card, the last card of a count 1 (unless
//   it made 31). Then the count starts again, the other player leading.
// - The show: the non-dealer's hand, the dealer's, then the crib, each with
//   the starter: every 15 = 2, every pair 2, runs 1 a card (each way of
//   making one), a flush of 4 in the hand 4 (5 with the starter; the crib
//   only with all 5), a jack of the starter's suit 1 ("nobs").
const RANKS = "A23456789TJQK";
const SUITS = "SHDC";
const rankOf = (c) => RANKS.indexOf(c[0]) + 1;
const valueOf = (c) => Math.min(10, rankOf(c));
const rule = (message) => Object.assign(new Error(message), { rule: true });
const VARIANTS = { standard: { name: "To 121", target: 121 }, quick: { name: "To 61", target: 61 } };
const ORDER = "SHCD";
const sortHand = (hand) => [...hand].sort((a, b) => rankOf(a) - rankOf(b) || ORDER.indexOf(a[1]) - ORDER.indexOf(b[1]));
const shuffle = (cards) => {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const other = (seat) => 1 - seat;

/** A hand's show (4 cards + the starter): the points and how they came. */
const showOf = (hand, starter, { crib = false } = {}) => {
  const all = [...hand, starter];
  const parts = [];
  // Fifteens: every combination adding to 15.
  let fifteens = 0;
  for (let mask = 1; mask < 32; mask += 1) {
    let sum = 0;
    for (let i = 0; i < 5; i += 1) if (mask & (1 << i)) sum += valueOf(all[i]);
    if (sum === 15) fifteens += 1;
  }
  if (fifteens) parts.push({ name: "fifteens", points: fifteens * 2 });
  // Pairs: every two of a rank.
  let pairs = 0;
  for (let i = 0; i < 5; i += 1) for (let j = i + 1; j < 5; j += 1) if (all[i][0] === all[j][0]) pairs += 1;
  if (pairs) parts.push({ name: "pairs", points: pairs * 2 });
  // Runs: the longest run, counted once for each way of making it.
  const counts = Array(14).fill(0);
  for (const c of all) counts[rankOf(c)] += 1;
  let runs = 0;
  for (let len = 5; len >= 3 && !runs; len -= 1) {
    for (let start = 1; start + len - 1 <= 13; start += 1) {
      let ways = 1;
      for (let r = start; r < start + len; r += 1) ways *= counts[r];
      if (ways) runs += ways * len;
    }
  }
  if (runs) parts.push({ name: "runs", points: runs });
  // Flush.
  const handSuit = new Set(hand.map((c) => c[1]));
  if (handSuit.size === 1) {
    const withStarter = starter[1] === hand[0][1];
    if (withStarter) parts.push({ name: "flush", points: 5 });
    else if (!crib) parts.push({ name: "flush", points: 4 });
  }
  // Nobs.
  if (hand.some((c) => c[0] === "J" && c[1] === starter[1])) parts.push({ name: "nobs", points: 1 });
  return { points: parts.reduce((s, p) => s + p.points, 0), parts };
};

/** What the last card played scores in the play (not counting "go"). */
const peggingOf = (pile, count) => {
  const parts = [];
  if (count === 15) parts.push({ name: "fifteen", points: 2 });
  if (count === 31) parts.push({ name: "thirty-one", points: 2 });
  // Pairs: how many of the last cards share the rank of the last one.
  let same = 1;
  for (let i = pile.length - 2; i >= 0 && pile[i][0] === pile.at(-1)[0]; i -= 1) same += 1;
  if (same >= 2) parts.push({ name: same === 2 ? "pair" : same === 3 ? "pair royal" : "double pair royal", points: [0, 0, 2, 6, 12][same] });
  // Runs: the longest tail of 3+ cards whose ranks make a run in any order.
  for (let len = pile.length; len >= 3; len -= 1) {
    const ranks = pile.slice(-len).map(rankOf).sort((a, b) => a - b);
    if (ranks.every((r, i) => i === 0 || r === ranks[i - 1] + 1)) {
      parts.push({ name: `run of ${len}`, points: len });
      break;
    }
  }
  return parts;
};

const deal = (s, dealer) => {
  const deck = shuffle([...SUITS].flatMap((x) => [...RANKS].map((r) => r + x)));
  const hands = [[], []];
  for (let k = 0; k < 12; k += 1) hands[(dealer + 1 + k) % 2].push(deck.pop());
  return {
    ...s,
    hand_no: (s.hand_no ?? 0) + 1,
    dealer,
    hands: hands.map(sortHand),
    stock: deck,
    crib: [],
    starter: null,
    phase: "crib",
    // The non-dealer puts into the crib first.
    turn: other(dealer),
    count: 0,
    pile: [],
    played: [[], []],
    held: null,
    go: [false, false],
    last: null,
    show: null,
    events: [...(s.events ?? []), { type: "deal", hand: (s.hand_no ?? 0) + 1, dealer }],
  };
};

const newGame = ({ seats = 2, dealer = 0, variant = "standard" } = {}) => {
  if (seats !== 2) throw rule("Cribbage is for two players.");
  const v = VARIANTS[variant] ? variant : "standard";
  return deal({ seats: 2, variant: v, target: VARIANTS[v].target, totals: [0, 0], history: [], winner: null, events: [] }, dealer);
};

/** Adds points; reaching the target ends the game at once. */
const peg = (s, seat, points, why) => {
  if (!points || s.phase === "done") return;
  s.totals[seat] += points;
  s.events.push({ type: "peg", seat, points, why });
  if (s.totals[seat] >= s.target) {
    s.totals[seat] = s.target;
    s.winner = seat;
    s.phase = "done";
    s.turn = -1;
    s.reveal = s.held ?? s.hands;
    s.events.push({ type: "game", winner: seat });
  }
};

const playable = (s, seat) => s.hands[seat].filter((c) => s.count + valueOf(c) <= 31);

/** The count is over (31, or nobody can play): last card scores 1 unless it made 31; the other player leads. */
const resetCount = (s) => {
  const lastSeat = s.last;
  if (s.count !== 31 && lastSeat != null) peg(s, lastSeat, 1, "last card");
  s.count = 0;
  s.pile = [];
  s.go = [false, false];
  s.turn = other(lastSeat ?? s.dealer);
};

/** After a card: whose turn it is, a "go", a new count, or the show. */
const advance = (s) => {
  for (let guard = 0; guard < 8; guard += 1) {
    if (s.phase === "done") return s;
    if (!s.hands[0].length && !s.hands[1].length) {
      // The last card of the play scores 1 (unless it made 31).
      if (s.count && s.count !== 31) peg(s, s.last, 1, "last card");
      if (s.phase === "done") return s;
      return theShow(s);
    }
    if (s.count === 31) {
      resetCount(s);
      continue;
    }
    const t = s.turn;
    if (playable(s, t).length) return s;
    const o = other(t);
    if (playable(s, o).length) {
      if (s.hands[t].length && !s.go[t]) {
        s.go[t] = true;
        s.events.push({ type: "go", seat: t });
      }
      s.turn = o;
      return s;
    }
    // Neither can play: the count ends.
    resetCount(s);
  }
  return s;
};

const theShow = (s) => {
  const non = other(s.dealer);
  const order = [
    { seat: non, what: "hand", cards: s.held[non] },
    { seat: s.dealer, what: "hand", cards: s.held[s.dealer] },
    { seat: s.dealer, what: "crib", cards: s.crib },
  ];
  s.show = [];
  for (const o of order) {
    const r = showOf(o.cards, s.starter, { crib: o.what === "crib" });
    s.show.push({ ...o, ...r });
    peg(s, o.seat, r.points, o.what);
    if (s.phase === "done") break;
  }
  if (s.phase !== "done") {
    s.phase = "between";
    s.turn = -1;
  }
  s.history = [...s.history, { hand: s.hand_no, dealer: s.dealer, totals: [...s.totals], show: s.show.map((x) => ({ seat: x.seat, what: x.what, points: x.points })) }];
  s.events.push({ type: "hand", totals: s.totals });
  return s;
};

const act = (state, seat, action) => {
  const s = structuredClone(state);
  s.events = [];
  if (action.type === "next") {
    if (s.phase !== "between") throw rule("The hand isn't over.");
    return deal(s, other(s.dealer));
  }
  if (s.phase === "between" || s.phase === "done") throw rule("The hand is over.");
  if (s.turn !== seat) throw rule("It isn't your turn.");
  if (s.phase === "crib") {
    if (action.type !== "crib") throw rule("Put two cards in the crib.");
    const cards = action.cards ?? [];
    if (cards.length !== 2 || cards[0] === cards[1] || !cards.every((c) => s.hands[seat].includes(c))) throw rule("Pick two of your cards for the crib.");
    s.hands[seat] = s.hands[seat].filter((c) => !cards.includes(c));
    s.crib.push(...cards);
    s.events.push({ type: "crib", seat });
    if (s.crib.length < 4) {
      s.turn = other(seat);
      return s;
    }
    // Both in: the starter; the non-dealer leads.
    s.starter = s.stock.splice(random.integer(0, s.stock.length - 1), 1)[0];
    s.held = s.hands.map((h) => [...h]);
    s.events.push({ type: "starter", card: s.starter });
    s.phase = "play";
    s.turn = other(s.dealer);
    if (s.starter[0] === "J") peg(s, s.dealer, 2, "his heels");
    return s;
  }
  if (action.type !== "play") throw rule("Play a card.");
  const c = action.card;
  if (!s.hands[seat].includes(c)) throw rule("That card isn't in your hand.");
  if (s.count + valueOf(c) > 31) throw rule("That would take the count over 31.");
  s.hands[seat] = s.hands[seat].filter((x) => x !== c);
  s.count += valueOf(c);
  s.pile.push(c);
  s.played[seat].push(c);
  s.last = seat;
  s.events.push({ type: "play", seat, card: c, count: s.count });
  for (const p of peggingOf(s.pile, s.count)) {
    peg(s, seat, p.points, p.name);
    if (s.phase === "done") return s;
  }
  s.turn = other(seat);
  return advance(s);
};

const autoAction = (s, seat) => {
  if (s.phase === "between") return { type: "next" };
  if (s.phase === "crib") {
    // Keep the four that show best on average over every possible starter.
    const h = s.hands[seat];
    const unseen = [...SUITS].flatMap((x) => [...RANKS].map((r) => r + x)).filter((c) => !h.includes(c));
    let best = null;
    for (let i = 0; i < h.length; i += 1)
      for (let j = i + 1; j < h.length; j += 1) {
        const keep = h.filter((_, k) => k !== i && k !== j);
        const pts = unseen.reduce((t, st) => t + showOf(keep, st).points, 0) / unseen.length;
        if (!best || pts > best.pts) best = { pts, cards: [h[i], h[j]] };
      }
    return { type: "crib", cards: best.cards };
  }
  // Score now if possible, else the highest card that keeps the count off 5 and 21.
  const options = playable(s, seat);
  const scored = options.map((c) => ({ c, pts: peggingOf([...s.pile, c], s.count + valueOf(c)).reduce((t, p) => t + p.points, 0) }));
  scored.sort((a, b) => b.pts - a.pts || [5, 21].includes(s.count + valueOf(a.c)) - [5, 21].includes(s.count + valueOf(b.c)) || valueOf(b.c) - valueOf(a.c));
  return { type: "play", card: scored[0].c };
};

const parse = (body) => {
  const type = String(body.type ?? "");
  if (type === "crib") return { type, cards: Array.isArray(body.cards) ? body.cards.map(String).slice(0, 2) : [] };
  if (type === "play") return { type, card: String(body.card ?? "") };
  throw rule("Put two cards in the crib, or play a card.");
};

const publicOf = (s) =>
  s && {
    hand_no: s.hand_no,
    dealer: s.dealer,
    phase: s.phase,
    turn: s.turn,
    target: s.target,
    counts: s.hands.map((h) => h.length),
    crib_size: s.crib.length,
    starter: s.starter,
    count: s.count,
    pile: s.pile,
    played: s.played,
    go: s.go,
    totals: s.totals,
    winner: s.winner,
    show: s.show,
    history: s.history,
    reveal: s.phase === "between" || s.phase === "done" ? s.held : undefined,
    crib: s.phase === "between" || s.phase === "done" ? s.crib : undefined,
  };

const seatView = (s, seat, { out } = {}) => {
  const mine = s.turn === seat && !out;
  return { hand: s.hands[seat] ?? [], can_crib: mine && s.phase === "crib", playable: mine && s.phase === "play" ? playable(s, seat) : [] };
};

const scores = (s) => s.totals;

const endsTurn = () => true;

module.exports = { endsTurn, VARIANTS, valueOf, showOf, peggingOf, newGame, deal, act, autoAction, parse, publicOf, seatView, scores, playable };
