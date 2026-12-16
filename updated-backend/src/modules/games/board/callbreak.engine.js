const random = require("../../../core/random");
const BoardMatch = require("../../../models/games/board/match.model");
const wallet = require("../../../services/wallet.service");
const { BoardError, START_MS, createMatchEngine } = require("./match-engine");
const rules = require("./callbreak.rules");

// Call Break, four players, on the shared match engine; every rule is in
// callbreak.rules.js. The game is five rounds; the best total wins.
//
// Money, by table:
// - pool: everyone pays the entry; after the last round places are paid by
//   total score (the pool less the fee, by the table's shares). Players tied
//   on a total share the prizes of the places they cover.
// - points: sitting down holds max_points x the point value. At the end each
//   player is measured against the average total: those below pay the gap x
//   the point value (at most their hold), those above share what was paid in
//   proportion to how far above they are, less the fee.
//
// A player who leaves or misses three turns in a row is out: their cards are
// played by the server to the end (the others' game goes on), they place
// last and (points) lose their whole hold. Each player sees only their own
// hand. The table needs all four seats to start.
const KEY = "callbreak";
const GAME = "callbreak";
// The result of a round stays on the table this long before the next deal.
const BETWEEN_MS = 6000;
// A seat the server plays for (someone out) moves after this long.
const AUTO_MS = 900;
const r2 = wallet.round2;

const TABLES = [
  { name: "Table 20", money: "pool", entry: 20, prizes: [1], sort: 1 },
  { name: "Table 50", money: "pool", entry: 50, prizes: [0.7, 0.3], sort: 2 },
  { name: "Table 200", money: "pool", entry: 200, prizes: [0.7, 0.3], sort: 3 },
  { name: "Points 1", money: "points", point_value: 1, max_points: 40, sort: 4 },
  { name: "Points 5", money: "points", point_value: 5, max_points: 40, sort: 5 },
]
  .map((t) => ({ seats: 4, turn_seconds: 15, match_minutes: 45, max_missed: 3, wait_seconds: 90, ...t }))
  .map((t) => (t.money === "points" ? { ...t, entry: r2(t.point_value * t.max_points), prizes: [1] } : t));

const strip = (s) => {
  const { events, ...rest } = s;
  return rest;
};
const outOf = (m, seat) => m.players[seat]?.state !== "active";

/** Fields to save after a step: whose turn, and when it runs out. */
const turnFields = (m, s, players, now) => {
  if (s.phase === "between") return { turn: players.findIndex((p) => p.state === "active"), turn_ends_at: new Date(now + BETWEEN_MS) };
  if (s.phase === "done") return { turn: Math.max(0, players.findIndex((p) => p.state === "active")), turn_ends_at: null };
  const auto = players[s.turn]?.state !== "active";
  return { turn: s.turn, turn_ends_at: new Date(now + (auto ? AUTO_MS : 700 + m.turn_seconds * 1000)) };
};

/** After the last round: everyone still in finishes, ranked by total (ties: the last round's score, then seat). */
const finishAll = (s, players) => {
  const active = players.map((p, seat) => ({ p, seat })).filter(({ p }) => p.state === "active");
  const lastRound = s.history.at(-1)?.scores ?? [];
  active.sort((a, b) => s.totals[b.seat] - s.totals[a.seat] || (lastRound[b.seat] ?? 0) - (lastRound[a.seat] ?? 0) || a.seat - b.seat);
  active.forEach(({ p }, i) => Object.assign(p, { state: "finished", rank: i + 1, total: s.totals[players.indexOf(p)] / 10 }));
};

/** Applies `action` for `seat` and saves it (retrying if another step got in first). */
const step = async (matchId, seat, action, { auto = false } = {}) => {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const m = await BoardMatch.findById(matchId).lean();
    if (!m || m.status !== "playing") throw new BoardError("This game is over.");
    if (action.type !== "next" && m.cs.turn !== seat) throw new BoardError("It isn't your turn.");
    let s;
    try {
      s = rules.act(m.cs, seat, action);
    } catch (error) {
      if (error.rule) throw new BoardError(error.message);
      throw error;
    }
    const now = Date.now();
    const players = m.players.map((p) => ({ ...p }));
    // Only a player's own moves count for or against them (not the server playing an out seat).
    if (seat >= 0 && players[seat].state === "active") players[seat].missed = auto ? players[seat].missed + 1 : 0;
    if (s.phase === "done") finishAll(s, players);
    const last = { seat, type: action.type, auto, events: s.events, at: new Date(now), turn_no: m.turn_no };
    const done = await engine.commit(m, { cs: strip(s), players, last, ...turnFields(m, s, players, now) }, last);
    if (done) return done;
  }
  throw new BoardError("The table moved on; try again.");
};

// ---- Settling ----
const poolOutcome = (m, players) => {
  const cs = m.cs;
  const totalOf = (seat) => cs.totals[seat];
  const inGame = players.map((p, seat) => ({ p, seat })).filter(({ p }) => p.state === "active" || p.state === "finished");
  inGame.sort((a, b) => (a.p.rank ?? 99) - (b.p.rank ?? 99) || totalOf(b.seat) - totalOf(a.seat));
  const out = players.map((p, seat) => ({ p, seat })).filter(({ p }) => p.state !== "active" && p.state !== "finished");
  const pot = r2(m.entry * m.seats);
  const prize = r2(pot * (1 - m.fee_pct / 100));
  // Shares by place; a place nobody holds goes to the winner. Ties share their places' prizes.
  const shares = m.prizes.map((share, i) => (inGame[i] ? share : 0));
  shares[0] = (shares[0] ?? 0) + m.prizes.reduce((sum, share, i) => sum + (inGame[i] ? 0 : share), 0);
  let i = 0;
  while (i < inGame.length) {
    let j = i;
    while (j + 1 < inGame.length && totalOf(inGame[j + 1].seat) === totalOf(inGame[i].seat)) j += 1;
    const group = inGame.slice(i, j + 1);
    const share = shares.slice(i, j + 1).reduce((s, x) => s + (x ?? 0), 0) / group.length;
    group.forEach(({ p, seat }) => Object.assign(p, { rank: i + 1, total: totalOf(seat) / 10, payout: r2(prize * share) }));
    i = j + 1;
  }
  out.forEach(({ p, seat }, k) => Object.assign(p, { rank: inGame.length + 1 + k, total: totalOf(seat) / 10, payout: 0 }));
  // Rounding: whatever the split leaves over stays with the fee.
  const close = new Map();
  for (const p of players) {
    close.set(p, { status: p.payout > 0 ? "won" : "lost", payout: p.payout, rank: p.rank, credits: [{ amount: p.payout, type: "winning_amount", withdrawable: true, note: `${m.table_name}: place ${p.rank}` }] });
  }
  const paidOut = r2(players.reduce((s, p) => s + p.payout, 0));
  return { close, pot, paid_out: paidOut, fee: r2(pot - paidOut) };
};

const pointsOutcome = (m, players) => {
  const cs = m.cs;
  const hold = m.entry;
  const seats = players.map((p, seat) => ({ p, seat }));
  const inGame = seats.filter(({ p }) => p.state === "active" || p.state === "finished");
  const out = seats.filter(({ p }) => !inGame.some((x) => x.p === p));
  const mean = inGame.length ? inGame.reduce((s, { seat }) => s + cs.totals[seat], 0) / inGame.length : 0;
  // In tenths of a point; a loss in rupees is the gap x the point value, at most the hold.
  const lossOf = (seat) => Math.min(hold, r2(((mean - cs.totals[seat]) / 10) * m.point_value));
  const losers = inGame.filter(({ seat }) => cs.totals[seat] < mean);
  const winners = inGame.filter(({ seat }) => cs.totals[seat] > mean);
  const pot = r2(losers.reduce((s, { seat }) => s + lossOf(seat), 0) + out.length * hold);
  const fee = r2((pot * m.fee_pct) / 100);
  const share = r2(pot - fee);
  const above = winners.reduce((s, { seat }) => s + (cs.totals[seat] - mean), 0);
  // Nobody above the average (everyone level): what the out players paid is shared among those in.
  const takers = winners.length ? winners : inGame;
  const weightOf = (seat) => (winners.length ? (cs.totals[seat] - mean) / above : 1 / takers.length);
  const close = new Map();
  let given = 0;
  const paid = new Set();
  takers.forEach(({ p, seat }, k) => {
    const won = k === takers.length - 1 ? r2(share - given) : r2(share * weightOf(seat));
    given = r2(given + won);
    Object.assign(p, { total: cs.totals[seat] / 10, net: won, payout: r2(hold + won) });
    paid.add(p);
  });
  // Everyone else still in: their hold back less what they lost (nothing, if level).
  for (const { p, seat } of inGame) if (!paid.has(p)) Object.assign(p, { total: cs.totals[seat] / 10, net: -Math.max(0, lossOf(seat)), payout: r2(hold - Math.max(0, lossOf(seat))) });
  for (const { p, seat } of out) Object.assign(p, { total: cs.totals[seat] / 10, net: -hold, payout: 0 });
  const ranked = [...inGame.sort((a, b) => cs.totals[b.seat] - cs.totals[a.seat]), ...out];
  ranked.forEach(({ p }, i) => (p.rank = i + 1));
  for (const { p } of seats) {
    const credits = p.net > 0
      ? [
          { amount: hold, type: "bet_refund", withdrawable: false, note: `${m.table_name}: hold returned` },
          { amount: p.net, type: "winning_amount", withdrawable: true, note: `${m.table_name}: won ${p.net}` },
        ]
      : [{ amount: p.payout, type: "bet_refund", withdrawable: false, note: `${m.table_name}: ${p.net < 0 ? `lost ${-p.net}` : "level"}` }];
    close.set(p, { status: p.net > 0 ? "won" : "lost", payout: p.payout, rank: p.rank, credits });
  }
  return { close, pot, paid_out: given, fee: r2(pot - given) };
};

const engine = createMatchEngine({
  KEY,
  GAME,
  label: "Call Break",
  tables: TABLES,
  fromTable: (table) => ({
    money: table.money ?? "pool",
    point_value: table.point_value,
    max_points: table.max_points,
    ...(table.money === "points" ? { entry: r2(table.point_value * table.max_points), prizes: [1] } : {}),
  }),
  startSet: (match) => {
    const s = rules.newGame({ dealer: random.integer(0, 3) });
    return { cs: strip(s), turn: s.turn };
  },
  turnSet: {},
  viewPlayer: (p, m) => {
    const seat = m.players.indexOf(p);
    return { total: p.total ?? (m.cs ? m.cs.totals[seat] / 10 : 0), net: p.net ?? undefined };
  },
  viewMatch: (m) => ({ money: m.money ?? "pool", point_value: m.point_value, max_points: m.max_points, ...(m.cs ? rules.publicOf(m.cs) : {}) }),
  viewSeat: (m, seat) => {
    const s = m.cs;
    if (!s) return {};
    const mine = s.turn === seat && m.players[seat]?.state === "active";
    return { hand: s.hands[seat] ?? [], playable: mine && s.phase === "play" ? rules.legal(s, seat) : [], can_bid: mine && s.phase === "bid" };
  },
  rankStill: (a, b) => (b.total ?? 0) - (a.total ?? 0),
  // Between rounds, and for a seat whose player is out, the server always moves.
  alwaysAuto: (m) => m.cs?.phase === "between" || outOf(m, m.cs?.turn),
  autoPlay: async (m) => {
    const seat = m.cs.phase === "between" ? -1 : m.cs.turn;
    return step(m._id, seat, rules.autoAction(m.cs, seat), { auto: true });
  },
  // Out: the seat stays in the game, played by the server; if it was their turn, it is played at once.
  outSet: (p, m, seat) => {
    if ((m.money ?? "pool") === "points") Object.assign(p, { net: -m.entry, payout: 0 });
    if (m.cs?.turn === seat && m.cs.phase !== "between") return { turn: seat, turn_ends_at: new Date(Date.now() + AUTO_MS) };
    return {};
  },
  afterOut: async (m, seat) => {
    const p = m.players[seat];
    if ((m.money ?? "pool") !== "points" || !p) return;
    await engine.closeEntry(p, { status: "lost", payout: 0, credits: [{ amount: 0, type: "bet_refund", withdrawable: false, note: `${m.table_name}: left the game` }] });
  },
  outcome: (m, players) => ((m.money ?? "pool") === "points" ? pointsOutcome(m, players) : poolOutcome(m, players)),
});

/** A player's move: { type: "bid", bid } or { type: "play", card }. */
const move = async (matchId, userId, body = {}) => {
  const m = await BoardMatch.findOne({ _id: matchId, game: GAME, "players.user": userId }).lean().catch(() => null);
  if (!m) throw new BoardError("Match not found.", "NOT_FOUND");
  if (m.status !== "playing") throw new BoardError(m.status === "waiting" ? "The game hasn't started yet." : "This game is over.");
  const seat = m.players.findIndex((p) => String(p.user) === String(userId));
  if (m.players[seat].state !== "active") throw new BoardError("You're out of this game.");
  if (Date.now() < new Date(m.started_at).getTime() + START_MS - 500) throw new BoardError("The game is about to start.");
  const type = String(body.type ?? "");
  if (type === "bid") return step(m._id, seat, { type, bid: Number(body.bid) });
  if (type === "play") return step(m._id, seat, { type, card: String(body.card ?? "") });
  throw new BoardError("Bid or play a card.");
};

module.exports = { ...engine, BoardError, TABLES, move, pointsOutcome, poolOutcome };
