const random = require("../../../core/random");
const BoardMatch = require("../../../models/games/board/match.model");
const wallet = require("../../../services/wallet.service");
const { BoardError, START_MS, createMatchEngine } = require("./match-engine");
const rules = require("./rummy.rules");

// Pool and Deals Rummy: 13-card rummy over several deals for an entry pool,
// on the shared match engine; every deal is played and scored like Rummy Live
// (rummy.rules.js: grouping, the cut joker, points at most 80).
//
// - Pool 101 / Pool 201: each deal the winner scores 0 and everyone else
//   their points (a drop 20 / 40 in Pool 101, 25 / 50 in Pool 201; a wrong
//   declaration 80; leaving the deal 80). Reach 101 (201) and you are out.
//   The last player left wins.
// - Deals Rummy (best of 2 or 3 deals): everyone starts with 80 chips per
//   player at the table. Each deal the losers pay their points in chips to
//   the winner (at most what they have). After the last deal the most chips
//   wins; a player who runs out of chips is out.
// Places are paid from the pool of entries less the fee (players level on
// chips share their places). Leaving, or three missed turns in a row, is out
// of the game (and out of the deal in play, scored as above).
const KEY = "rummytour";
const GAME = "rummytour";
const FORMATS = {
  pool101: { name: "Pool 101", pool: true, target: 101, first: 20, middle: 40 },
  pool201: { name: "Pool 201", pool: true, target: 201, first: 25, middle: 50 },
  deals2: { name: "Deals (best of 2)", pool: false, deals: 2, first: 20, middle: 40 },
  deals3: { name: "Deals (best of 3)", pool: false, deals: 3, first: 20, middle: 40 },
};
const CHIPS_PER_PLAYER = 80;
const BETWEEN_MS = 8000;
const PASS_MS = 700;
const DISCARD_GRACE_MS = 6000;
const r2 = wallet.round2;

const TABLES = [
  { name: "Pool 101 · Duel 20", variant: "pool101", entry: 20, seats: 2, sort: 1 },
  { name: "Pool 101 · Six 50", variant: "pool101", entry: 50, seats: 6, wait_seconds: 60, sort: 2 },
  { name: "Pool 201 · Six 100", variant: "pool201", entry: 100, seats: 6, wait_seconds: 60, sort: 3 },
  { name: "Deals ×2 · Duel 20", variant: "deals2", entry: 20, seats: 2, sort: 4 },
  { name: "Deals ×3 · Six 50", variant: "deals3", entry: 50, seats: 6, wait_seconds: 60, sort: 5 },
].map((t) => ({ turn_seconds: 30, max_missed: 3, wait_seconds: 60, prizes: [1], match_minutes: FORMATS[t.variant].pool ? 120 : 60, ...t }));

const formatOf = (m) => FORMATS[m.variant] ?? FORMATS.pool101;
const active = (players, seat) => players[seat]?.state === "active";
const inDeal = (cs, players, seat) => active(players, seat) && cs.dealt[seat] && !cs.out[seat];
const dealSeats = (cs, players) => players.map((_, s) => s).filter((s) => inDeal(cs, players, s));
const nextFrom = (players, from, ok) => {
  const n = players.length;
  for (let k = 1; k <= n; k += 1) {
    const s = (from + k) % n;
    if (ok(s)) return s;
  }
  return -1;
};

/** A hand's points as it stands (with 14 cards, after letting go of the least useful). */
const handPoints = (hand, cut) => {
  const h = hand.length > rules.HAND ? rules.without(hand, rules.bestDiscard(hand, cut).card) : hand;
  return rules.scoreHand(h, cut);
};

/** Deals the next deal to everyone still in; the deal moves one seat on. */
const dealSet = (m, cs, players, now) => {
  const seats = players.map((_, s) => s).filter((s) => active(players, s));
  const dealer = cs.deal_no ? nextFrom(players, cs.dealer, (s) => active(players, s)) : seats[random.integer(0, seats.length - 1)];
  const d = rules.deal(seats.length);
  const n = players.length;
  const hands = Array(n).fill(null);
  seats.forEach((s, i) => (hands[s] = d.hands[i]));
  const first = nextFrom(players, dealer, (s) => active(players, s));
  const next = {
    ...cs,
    deal_no: cs.deal_no + 1,
    dealer,
    hands,
    dealt: players.map((_, s) => seats.includes(s)),
    drawn: Array(n).fill(false),
    out: Array(n).fill(null),
    penalty: Array(n).fill(0),
    cut: d.cut,
    discard: d.discard,
    stock: d.stock,
    phase: "draw",
  };
  return { cs: next, turn: first, turn_ends_at: new Date(now + PASS_MS + m.turn_seconds * 1000) };
};

/**
 * The deal is over (`winner` declared, or is the last in it): everyone in it
 * is scored, pool players at the target and deals players out of chips are
 * out, and either the game ends or the next deal is a moment away.
 */
const endDeal = (m, cs, players, winner, now) => {
  const f = formatOf(m);
  const s = { ...cs, scores: [...cs.scores], chips: [...cs.chips] };
  const points = players.map(() => null);
  const shown = players.map(() => null);
  for (let seat = 0; seat < players.length; seat += 1) {
    if (!s.dealt[seat]) continue;
    if (seat === winner) points[seat] = 0;
    else if (s.out[seat]) points[seat] = s.penalty[seat];
    else {
      const sc = handPoints(s.hands[seat] ?? [], s.cut);
      points[seat] = Math.min(rules.MAX_POINTS, sc.points);
      shown[seat] = { hand: s.hands[seat], groups: sc.groups };
    }
    if (seat === winner) {
      const sc = rules.scoreHand(s.hands[seat] ?? [], s.cut);
      shown[seat] = { hand: s.hands[seat], groups: sc.groups };
    }
  }
  if (f.pool) {
    for (let seat = 0; seat < players.length; seat += 1) if (points[seat] != null && active(players, seat)) s.scores[seat] += points[seat];
  } else {
    for (let seat = 0; seat < players.length; seat += 1) {
      if (points[seat] == null || seat === winner || winner < 0) continue;
      const pay = Math.min(points[seat], s.chips[seat]);
      s.chips[seat] -= pay;
      s.chips[winner] += pay;
    }
  }
  // Out of the game: the pool target reached, or no chips left.
  const outNow = players.map((p, seat) => seat).filter((seat) => active(players, seat) && (f.pool ? s.scores[seat] >= f.target : s.chips[seat] <= 0));
  // Several out in one deal: the one with the lower score (more chips) places higher.
  outNow.sort((a, b) => (f.pool ? s.scores[b] - s.scores[a] : s.chips[a] - s.chips[b]));
  for (const seat of outNow) {
    players[seat].state = "removed";
    players[seat].busted = true;
    s.gone = [...(s.gone ?? []), seat];
  }
  s.results = [...(s.results ?? []), { deal_no: s.deal_no, winner, points, shown, cut: s.cut }];
  s.phase = "between";
  s.hands = s.hands.map(() => null);
  const left = players.map((_, seat) => seat).filter((seat) => active(players, seat));
  const over = left.length <= 1 || (!f.pool && s.deal_no >= f.deals);
  if (over) {
    s.phase = "done";
    rankFinish(m, s, players);
    return { cs: s, turn: Math.max(0, left[0] ?? 0), turn_ends_at: null };
  }
  return { cs: s, turn: left[0], turn_ends_at: new Date(now + BETWEEN_MS), next_at: undefined };
};

/** The game is over: those still in finish, by score (pool: fewer points) or chips (deals). */
const rankFinish = (m, cs, players) => {
  const f = formatOf(m);
  const still = players.map((_, seat) => seat).filter((seat) => active(players, seat));
  const key = (seat) => (f.pool ? -cs.scores[seat] : cs.chips[seat]);
  still.sort((a, b) => key(b) - key(a));
  still.forEach((seat, i) => {
    const tied = i > 0 && key(still[i - 1]) === key(seat);
    Object.assign(players[seat], { state: "finished", rank: tied ? players[still[i - 1]].rank : i + 1 });
  });
};

/** Saves a step (retrying is up to the caller). */
const commit = (m, cs, players, extra, last) => engine.commit(m, { cs, players, last, ...extra }, last);

/** The player whose turn it is moves: draw, discard, declare, drop, or the server for them ("auto"). */
const play = async (m, seat, action) => {
  const now = Date.now();
  const f = formatOf(m);
  const players = m.players.map((p) => ({ ...p }));
  let cs = structuredClone(m.cs);
  const last = { seat, at: new Date(now), turn_no: m.turn_no, deal_no: cs.deal_no };
  const pass = (c) => ({ turn: nextFrom(players, seat, (s) => inDeal(c, players, s)), turn_ends_at: new Date(now + PASS_MS + m.turn_seconds * 1000) });
  const takeCard = (from) => {
    if (from === "open") {
      const card = cs.discard[cs.discard.length - 1];
      if (!card) throw new BoardError("There is no open card.");
      if (rules.isJoker(card, rules.wildRankOf(cs.cut))) throw new BoardError("A joker can't be taken from the open pile.");
      cs.discard = cs.discard.slice(0, -1);
      return card;
    }
    if (!cs.stock.length) {
      const top = cs.discard[cs.discard.length - 1];
      cs.stock = rules.shuffle(cs.discard.slice(0, -1));
      cs.discard = top ? [top] : [];
    }
    if (!cs.stock.length) throw new BoardError("No cards left to draw.");
    const card = cs.stock[0];
    cs.stock = cs.stock.slice(1);
    return card;
  };
  /** One player left in the deal: they win it. */
  const lastStanding = () => {
    const left = dealSeats(cs, players);
    return left.length === 1 ? left[0] : left.length === 0 ? -1 : null;
  };

  if (action.type === "auto") {
    let hand = cs.hands[seat];
    if (cs.phase === "draw") {
      const card = takeCard("stock");
      hand = [...hand, card];
      cs.drawn[seat] = true;
      Object.assign(last, { draw: "stock" });
    }
    const out = rules.bestDiscard(hand, cs.cut).card;
    cs.hands[seat] = rules.without(hand, out);
    cs.discard = [...cs.discard, out];
    cs.phase = "draw";
    players[seat].missed += 1;
    Object.assign(last, { discard: out, auto: true });
    return commit(m, cs, players, pass(cs), last);
  }
  if (action.type === "draw") {
    if (cs.phase !== "draw") throw new BoardError("You have drawn already: discard a card.");
    const card = takeCard(action.from);
    cs.hands[seat] = [...cs.hands[seat], card];
    cs.drawn[seat] = true;
    cs.phase = "discard";
    Object.assign(last, { draw: action.from, ...(action.from === "open" ? { card } : {}) });
    const ends = new Date(m.turn_ends_at).getTime();
    return commit(m, cs, players, ends - now < DISCARD_GRACE_MS ? { turn_ends_at: new Date(now + DISCARD_GRACE_MS) } : {}, last);
  }
  if (action.type === "drop") {
    if (cs.phase !== "draw") throw new BoardError("You can only drop before you draw.");
    cs.out[seat] = "drop";
    cs.penalty[seat] = cs.drawn[seat] ? f.middle : f.first;
    players[seat].missed = 0;
    Object.assign(last, { dropped: true, points: cs.penalty[seat] });
    const w = lastStanding();
    if (w != null) return commit(m, ...spread(endDeal(m, cs, players, w, now), players), last);
    return commit(m, cs, players, pass(cs), last);
  }
  if (cs.phase !== "discard") throw new BoardError("Draw a card first.");
  const hand = rules.without(cs.hands[seat], action.card);
  if (!hand) throw new BoardError("That card isn't in your hand.");
  cs.hands[seat] = hand;
  cs.discard = [...cs.discard, action.card];
  cs.phase = "draw";
  players[seat].missed = 0;
  if (action.type === "discard") {
    Object.assign(last, { discard: action.card });
    return commit(m, cs, players, pass(cs), last);
  }
  const score = rules.scoreHand(hand, cs.cut);
  Object.assign(last, { declared: true, valid: score.valid, card: action.card });
  if (score.valid) return commit(m, ...spread(endDeal(m, cs, players, seat, now), players), last);
  cs.out[seat] = "wrong";
  cs.penalty[seat] = rules.WRONG_SHOW;
  const w = lastStanding();
  if (w != null) return commit(m, ...spread(endDeal(m, cs, players, w, now), players), last);
  return commit(m, cs, players, pass(cs), last);
};
/** endDeal's result as commit's arguments (the state, the players, the other fields). */
const spread = ({ cs, ...extra }, players) => {
  delete extra.next_at;
  return [cs, players, extra];
};

/** Places and prizes: those who finished by rank, then those knocked out (later is higher), then those who left. */
const outcome = (m, players) => {
  const cs = m.cs;
  const f = formatOf(m);
  // Time up with players still in: they finish by score or chips.
  if (players.some((p) => p.state === "active")) rankFinish(m, cs, players);
  const finished = players.map((p, seat) => ({ p, seat })).filter(({ p }) => p.state === "finished").sort((a, b) => a.p.rank - b.p.rank);
  const gone = [...(cs.gone ?? [])].reverse().map((seat) => ({ p: players[seat], seat }));
  const rest = players.map((p, seat) => ({ p, seat })).filter(({ p }) => !finished.some((x) => x.p === p) && !gone.some((x) => x.p === p));
  const order = [...finished, ...gone, ...rest];
  const pot = r2(m.entry * m.seats);
  const prize = r2(pot * (1 - m.fee_pct / 100));
  const shares = m.prizes.map((share, i) => (order[i] ? share : 0));
  shares[0] = (shares[0] ?? 0) + m.prizes.reduce((sum, share, i) => sum + (order[i] ? 0 : share), 0);
  // Players who finished level (deals: same chips) share the places they cover.
  let i = 0;
  while (i < order.length) {
    let j = i;
    const level = (a, b) => a.p.state === "finished" && b.p.state === "finished" && a.p.rank === b.p.rank;
    while (j + 1 < order.length && level(order[j + 1], order[i])) j += 1;
    const group = order.slice(i, j + 1);
    const share = shares.slice(i, j + 1).reduce((s, x) => s + (x ?? 0), 0) / group.length;
    group.forEach(({ p }) => Object.assign(p, { rank: i + 1, payout: r2(prize * share) }));
    i = j + 1;
  }
  for (const { p, seat } of order) Object.assign(p, { score: f.pool ? cs.scores[seat] : cs.chips[seat] });
  const close = new Map(players.map((p) => [p, { status: p.payout > 0 ? "won" : "lost", payout: p.payout, rank: p.rank, credits: [{ amount: p.payout, type: "winning_amount", withdrawable: true, note: `${m.table_name}: place ${p.rank}` }] }]));
  const paidOut = r2(players.reduce((s, p) => s + p.payout, 0));
  return { close, pot, paid_out: paidOut, fee: r2(pot - paidOut) };
};

const engine = createMatchEngine({
  KEY,
  GAME,
  label: "Pool & Deals Rummy",
  tables: TABLES,
  minPlayers: 2,
  fromTable: (table) => ({ variant: table.variant ?? "pool101", prizes: table.prizes ?? [1] }),
  startSet: (match) => {
    const n = match.players.length;
    const f = FORMATS[match.variant] ?? FORMATS.pool101;
    const base = { variant: match.variant, deal_no: 0, dealer: 0, scores: Array(n).fill(0), chips: Array(n).fill(f.pool ? 0 : CHIPS_PER_PLAYER * n), results: [], gone: [] };
    const now = Date.now();
    const d = dealSet({ ...match, turn_seconds: match.turn_seconds }, base, match.players, now);
    return { cs: d.cs, turn: d.turn };
  },
  turnSet: {},
  viewPlayer: (p, m) => {
    const seat = m.players.indexOf(p);
    const cs = m.cs;
    if (!cs) return {};
    const lastDeal = cs.results?.at(-1);
    return {
      cards: cs.hands?.[seat]?.length ?? 0,
      drawn: Boolean(cs.drawn?.[seat]),
      deal_out: cs.phase === "draw" || cs.phase === "discard" ? cs.out?.[seat] ?? (cs.dealt?.[seat] ? null : "waiting") : null,
      score: formatOf(m).pool ? cs.scores?.[seat] : undefined,
      chips: formatOf(m).pool ? undefined : cs.chips?.[seat],
      busted: p.busted || undefined,
      points: lastDeal?.points?.[seat] ?? null,
    };
  },
  viewMatch: (m) => {
    const cs = m.cs;
    const f = formatOf(m);
    const base = { variant: m.variant, format: f.name, pool: f.pool, target: f.target ?? null, deals_total: f.deals ?? null, first_drop: f.first, middle_drop: f.middle, wrong_show: rules.WRONG_SHOW, max_points: rules.MAX_POINTS };
    if (!cs) return base;
    return {
      ...base,
      deal_no: cs.deal_no,
      phase: cs.phase,
      cut: cs.cut,
      wild_rank: cs.cut ? rules.RANKS[rules.wildRankOf(cs.cut) - 1] : null,
      open: (cs.discard ?? []).slice(-4),
      open_count: cs.discard?.length ?? 0,
      stock_count: cs.stock?.length ?? 0,
      // The last deal's result: who won, everyone's points and the hands shown.
      last_deal: cs.phase === "between" || cs.phase === "done" || m.status === "finished" ? cs.results?.at(-1) ?? null : null,
      deals: (cs.results ?? []).map((r) => ({ deal_no: r.deal_no, winner: r.winner, points: r.points })),
    };
  },
  viewSeat: (m, seat) => ({ hand: m.cs?.hands?.[seat] ?? [] }),
  rankStill: () => 0,
  alwaysAuto: (m) => m.cs?.phase === "between",
  autoPlay: async (m) => {
    if (m.cs.phase === "between") {
      const players = m.players.map((p) => ({ ...p }));
      const d = dealSet(m, m.cs, players, Date.now());
      return engine.commit(m, { cs: d.cs, players, turn: d.turn, turn_ends_at: d.turn_ends_at, last: { deal: d.cs.deal_no, at: new Date(), turn_no: m.turn_no } }, { deal: d.cs.deal_no });
    }
    return play(m, m.turn, { type: "auto" });
  },
  // Out of the game: out of the deal in play too (scored the most), and the turn moves on.
  outSet: (p, m, seat) => {
    const cs = structuredClone(m.cs);
    const now = Date.now();
    cs.gone = [...(cs.gone ?? []).filter((s) => s !== seat)];
    if (cs.phase !== "draw" && cs.phase !== "discard") return { cs };
    const players = m.players.map((q, i) => (i === seat ? p : { ...q }));
    if (cs.dealt[seat] && !cs.out[seat]) {
      cs.out[seat] = "left";
      cs.penalty[seat] = rules.MAX_POINTS;
    }
    const left = dealSeats(cs, players);
    if (left.length <= 1) {
      const end = endDeal(m, cs, players, left[0] ?? -1, now);
      return { cs: end.cs, players, turn: end.turn, turn_ends_at: end.turn_ends_at };
    }
    if (m.cs.turn === seat || m.turn === seat) {
      cs.phase = "draw";
      return { cs, turn: nextFrom(players, seat, (s) => inDeal(cs, players, s)), turn_ends_at: new Date(now + PASS_MS + m.turn_seconds * 1000) };
    }
    return { cs };
  },
  outcome,
});

const act = async (matchId, userId, action) => {
  const m = await engine.myTurn(matchId, userId);
  if (m.cs.phase !== "draw" && m.cs.phase !== "discard") throw new BoardError("The next deal is coming.");
  if (!inDeal(m.cs, m.players, m.turn)) throw new BoardError("You're out of this deal.");
  const done = await play(m, m.turn, action);
  if (!done) throw new BoardError("That turn has already been played.");
  return done;
};

const draw = (matchId, userId, from) => act(matchId, userId, { type: "draw", from: from === "open" ? "open" : "stock" });
const discard = (matchId, userId, card) => act(matchId, userId, { type: "discard", card });
const declare = (matchId, userId, card) => act(matchId, userId, { type: "declare", card });
const drop = (matchId, userId) => act(matchId, userId, { type: "drop" });

module.exports = { ...engine, BoardError, START_MS, FORMATS, TABLES, draw, discard, declare, drop, endDeal, outcome, CHIPS_PER_PLAYER };
