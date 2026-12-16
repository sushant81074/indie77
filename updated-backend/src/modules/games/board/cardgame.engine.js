const random = require("../../../core/random");
const BoardMatch = require("../../../models/games/board/match.model");
const wallet = require("../../../services/wallet.service");
const { BoardError, START_MS, createMatchEngine } = require("./match-engine");

// The engine behind the turn-based card games added on top of the shared
// match engine (Gin Rummy, Canasta, Hearts, …). Each game is a rules module
// (see the contract below); this file adds the money, the clock and the
// players who leave, the same way for all of them.
//
// Rules contract (all pure; the state is plain JSON kept in match.cs):
// - newGame({ seats, dealer, variant }) → the state, first deal done
// - act(state, seat, action) → the next state (throws errors marked `rule`);
//   { type: "next" } (seat -1) deals the next hand when phase is "between"
// - autoAction(state, seat) → a sensible move for a seat out of time (or out)
// - publicOf(state) → what everyone sees; seatView(state, seat) → what only
//   that seat sees (its cards, its legal moves)
// - scores(state) → each seat's score, higher is better (partners share one)
// - state.phase ("between" after a hand, "done" at the end), state.turn
// - parse(body) → the action from a request body (or throws a rule error)
// Optional: actorOf(state) → the seat that acts for the turn (Bridge's
// declarer for the dummy); endsTurn(action) → true when an action always ends
// the turn even if the same player acts next (a card played to a trick).
// Clocked games (chess): `clocked: true` and turnMs(state) → how long the side
// to move has left; newGame also gets { clock: { minutes, increment }, now }
// and act gets { now } as a fourth argument. A turn that runs out is always
// played by autoAction (the flag falls) rather than counted as missed.
//
// A turn may take several actions (draw, meld, discard): its clock runs from
// when it began. When it runs out the server finishes it, and that counts as
// one missed turn; three in a row put the player out. A player who is out
// (left or missed too many) has their seat played by the server to the end;
// they place last and (points tables) lose their whole hold.
//
// Money, by table: "pool" (entries, places paid by final score; ties share
// the prizes of the places they cover; partners tie) or "points" (each
// player's hold is max_points x the point value; everyone settles their
// score difference with each other player, averaged, at most their hold).
const BETWEEN_MS = 7000;
const AUTO_MS = 900;
const r2 = wallet.round2;

const strip = (s) => {
  const { events, ...rest } = s;
  return rest;
};

/** Pool money: places by score; tied scores share the prizes of the places they cover. */
const poolOutcome = (m, players, scores) => {
  const inGame = players.map((p, seat) => ({ p, seat })).filter(({ p }) => p.state === "active" || p.state === "finished");
  inGame.sort((a, b) => scores[b.seat] - scores[a.seat] || a.seat - b.seat);
  const out = players.map((p, seat) => ({ p, seat })).filter(({ p }) => p.state !== "active" && p.state !== "finished");
  const pot = r2(m.entry * m.seats);
  const prize = r2(pot * (1 - m.fee_pct / 100));
  const shares = m.prizes.map((share, i) => (inGame[i] ? share : 0));
  shares[0] = (shares[0] ?? 0) + m.prizes.reduce((sum, share, i) => sum + (inGame[i] ? 0 : share), 0);
  let i = 0;
  while (i < inGame.length) {
    let j = i;
    while (j + 1 < inGame.length && scores[inGame[j + 1].seat] === scores[inGame[i].seat]) j += 1;
    const group = inGame.slice(i, j + 1);
    const share = shares.slice(i, j + 1).reduce((s, x) => s + (x ?? 0), 0) / group.length;
    group.forEach(({ p, seat }) => Object.assign(p, { rank: i + 1, total: scores[seat], payout: r2(prize * share) }));
    i = j + 1;
  }
  out.forEach(({ p, seat }, k) => Object.assign(p, { rank: inGame.length + 1 + k, total: scores[seat], payout: 0 }));
  const close = new Map();
  for (const p of players) close.set(p, { status: p.payout > 0 ? "won" : "lost", payout: p.payout, rank: p.rank, credits: [{ amount: p.payout, type: "winning_amount", withdrawable: true, note: `${m.table_name}: place ${p.rank}` }] });
  const paidOut = r2(players.reduce((s, p) => s + p.payout, 0));
  return { close, pot, paid_out: paidOut, fee: r2(pot - paidOut) };
};

/**
 * Points money: a player's result is the sum of their score differences with
 * each other player still in, divided by (players − 1), at the point value.
 * Those behind pay it (at most their hold); those ahead share what was paid
 * (and the holds of anyone who left) in proportion to how far ahead they
 * are, less the fee.
 */
const pointsOutcome = (m, players, scores) => {
  const hold = m.entry;
  const seats = players.map((p, seat) => ({ p, seat }));
  const inGame = seats.filter(({ p }) => p.state === "active" || p.state === "finished");
  const out = seats.filter(({ p }) => !inGame.some((x) => x.p === p));
  const n = inGame.length;
  const mean = n ? inGame.reduce((s, { seat }) => s + scores[seat], 0) / n : 0;
  const factor = n > 1 ? n / (n - 1) : 0;
  const gapOf = (seat) => (scores[seat] - mean) * factor;
  const lossOf = (seat) => Math.min(hold, r2(-gapOf(seat) * m.point_value));
  const losers = inGame.filter(({ seat }) => gapOf(seat) < 0);
  const winners = inGame.filter(({ seat }) => gapOf(seat) > 0);
  const pot = r2(losers.reduce((s, { seat }) => s + lossOf(seat), 0) + out.length * hold);
  const fee = r2((pot * m.fee_pct) / 100);
  const share = r2(pot - fee);
  const above = winners.reduce((s, { seat }) => s + gapOf(seat), 0);
  const takers = winners.length ? winners : inGame;
  const weightOf = (seat) => (winners.length ? gapOf(seat) / above : 1 / takers.length);
  const close = new Map();
  let given = 0;
  const paid = new Set();
  takers.forEach(({ p, seat }, k) => {
    const won = k === takers.length - 1 ? r2(share - given) : r2(share * weightOf(seat));
    given = r2(given + won);
    Object.assign(p, { total: scores[seat], net: won, payout: r2(hold + won) });
    paid.add(p);
  });
  for (const { p, seat } of inGame) if (!paid.has(p)) Object.assign(p, { total: scores[seat], net: -Math.max(0, lossOf(seat)), payout: r2(hold - Math.max(0, lossOf(seat))) });
  for (const { p, seat } of out) Object.assign(p, { total: scores[seat], net: -hold, payout: 0 });
  const ranked = [...inGame.sort((a, b) => scores[b.seat] - scores[a.seat]), ...out];
  ranked.forEach(({ p }, i) => (p.rank = i + 1));
  for (const { p } of seats) {
    const credits =
      p.net > 0
        ? [
            { amount: hold, type: "bet_refund", withdrawable: false, note: `${m.table_name}: hold returned` },
            { amount: p.net, type: "winning_amount", withdrawable: true, note: `${m.table_name}: won ${p.net}` },
          ]
        : [{ amount: p.payout, type: "bet_refund", withdrawable: false, note: `${m.table_name}: ${p.net < 0 ? `lost ${-p.net}` : "level"}` }];
    close.set(p, { status: p.net > 0 ? "won" : "lost", payout: p.payout, rank: p.rank, credits });
  }
  return { close, pot, paid_out: given, fee: r2(pot - given) };
};

/**
 * One card game. `def`: KEY, GAME, label, rules, tables (defaults set up the
 * first time), and optionally `variants` (the rules' variant keys a table may
 * pick, the first the default).
 */
const createCardGame = (def) => {
  const { KEY, GAME, rules } = def;
  const outOf = (m, seat) => m.players[seat]?.state !== "active";
  // Who acts for the turn (Bridge: the declarer plays the dummy's cards).
  const actorOf = (s) => (s && rules.actorOf ? rules.actorOf(s) : s?.turn);

  /** Whose turn and until when, after a step. A turn keeps its clock across its own actions. */
  const turnFields = (m, s, players, now, { sameTurn, auto }) => {
    if (s.phase === "between") return { turn: Math.max(0, players.findIndex((p) => p.state === "active")), turn_ends_at: new Date(now + BETWEEN_MS), autoing: null };
    if (s.phase === "done") return { turn: Math.max(0, players.findIndex((p) => p.state === "active")), turn_ends_at: null, autoing: null };
    const actor = actorOf(s);
    const serverPlays = players[actor]?.state !== "active";
    if (serverPlays) return { turn: actor, turn_ends_at: new Date(now + AUTO_MS), autoing: null };
    // The server is finishing a turn that ran out: the rest of it follows quickly.
    if (sameTurn && auto) return { turn: actor, turn_ends_at: new Date(now + AUTO_MS), autoing: actor };
    if (sameTurn) return { turn: actor, turn_ends_at: m.turn_ends_at, autoing: m.autoing ?? null };
    if (rules.turnMs) return { turn: actor, turn_ends_at: new Date(now + rules.turnMs(s)), autoing: null };
    return { turn: actor, turn_ends_at: new Date(now + 700 + m.turn_seconds * 1000), autoing: null };
  };

  /** After the last hand: everyone still in finishes, ranked by score. */
  const finishAll = (s, players) => {
    const scores = rules.scores(s);
    const active = players.map((p, seat) => ({ p, seat })).filter(({ p }) => p.state === "active");
    active.sort((a, b) => scores[b.seat] - scores[a.seat] || a.seat - b.seat);
    active.forEach(({ p, seat }, i) => Object.assign(p, { state: "finished", rank: i + 1, total: scores[seat] }));
  };

  /** Applies `action` for `seat` and saves it (retrying if another step got in first). */
  const step = async (matchId, seat, action, { auto = false } = {}) => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const m = await BoardMatch.findById(matchId).lean();
      if (!m || m.status !== "playing") throw new BoardError("This game is over.");
      if (action.type !== "next" && actorOf(m.cs) !== seat) throw new BoardError("It isn't your turn.");
      let s;
      try {
        s = rules.act(m.cs, seat, action, { now: Date.now() });
      } catch (error) {
        if (error.rule) throw new BoardError(error.message);
        throw error;
      }
      const now = Date.now();
      const players = m.players.map((p) => ({ ...p }));
      // The same turn goes on (draw, then meld, then discard) unless the game says this action ends it (a card played to a trick).
      const sameTurn = seat >= 0 && !rules.endsTurn?.(action, s) && actorOf(s) === seat && s.turn === m.cs.turn && s.phase !== "between" && s.phase !== "done";
      // A finished turn the player played themselves clears their misses; one the
      // server finished counts once (however many actions it took).
      if (seat >= 0 && players[seat].state === "active") {
        if (!auto && !sameTurn) players[seat].missed = 0;
        if (auto && m.autoing !== seat) players[seat].missed += 1;
      }
      if (s.phase === "done") finishAll(s, players);
      const last = { seat, type: action.type, auto, events: s.events, at: new Date(now), turn_no: m.turn_no };
      const done = await engine.commit(m, { cs: strip(s), players, last, ...turnFields(m, s, players, now, { sameTurn, auto }) }, last);
      if (done) return done;
    }
    throw new BoardError("The table moved on; try again.");
  };

  const scoresOf = (m) => (m.cs ? rules.scores(m.cs) : m.players.map(() => 0));

  const engine = createMatchEngine({
    KEY,
    GAME,
    label: def.label,
    tables: def.tables,
    fromTable: (table) => ({
      money: table.money ?? "pool",
      point_value: table.point_value,
      max_points: table.max_points,
      variant: table.variant ?? def.variants?.[0],
      ...(rules.clocked ? { clock_minutes: table.clock_minutes ?? 5, clock_increment: table.clock_increment ?? 0 } : {}),
      ...(table.money === "points" ? { entry: r2(table.point_value * table.max_points), prizes: [1] } : {}),
    }),
    startSet: (match) => {
      const firstMove = Date.now() + START_MS;
      const clock = rules.clocked ? { minutes: match.clock_minutes ?? 5, increment: match.clock_increment ?? 0 } : undefined;
      const s = rules.newGame({ seats: match.seats, dealer: random.integer(0, match.seats - 1), variant: match.variant ?? def.variants?.[0], clock, now: firstMove });
      return { cs: strip(s), turn: s.turn, autoing: null, ...(rules.turnMs ? { turn_ends_at: new Date(firstMove + rules.turnMs(s)) } : {}) };
    },
    turnSet: {},
    viewPlayer: (p, m) => {
      const seat = m.players.indexOf(p);
      return { total: p.total ?? scoresOf(m)[seat], net: p.net ?? undefined };
    },
    viewMatch: (m) => ({ money: m.money ?? "pool", point_value: m.point_value, max_points: m.max_points, variant: m.variant, ...(rules.clocked ? { clock_minutes: m.clock_minutes, clock_increment: m.clock_increment } : {}), ...(m.cs ? rules.publicOf(m.cs) : {}) }),
    viewSeat: (m, seat) => (m.cs ? rules.seatView(m.cs, seat, { out: outOf(m, seat) }) : {}),
    rankStill: (a, b) => (b.total ?? 0) - (a.total ?? 0),
    // Between hands, for a seat whose player is out, and while the server
    // finishes a turn that ran out, the server always moves.
    alwaysAuto: (m) => Boolean(rules.clocked) || m.cs?.phase === "between" || outOf(m, actorOf(m.cs)) || m.autoing === actorOf(m.cs),
    autoPlay: async (m) => {
      const seat = m.cs.phase === "between" ? -1 : actorOf(m.cs);
      return step(m._id, seat, rules.autoAction(m.cs, seat), { auto: true });
    },
    // Out: the seat stays in the game, played by the server.
    outSet: (p, m, seat) => {
      if ((m.money ?? "pool") === "points") Object.assign(p, { net: -m.entry, payout: 0 });
      if (m.cs && m.cs.phase !== "between" && m.cs.phase !== "done") return { turn: actorOf(m.cs), ...(actorOf(m.cs) === seat ? { turn_ends_at: new Date(Date.now() + AUTO_MS), autoing: null } : {}) };
      return {};
    },
    afterOut: async (m, seat) => {
      const p = m.players[seat];
      if ((m.money ?? "pool") !== "points" || !p) return;
      await engine.closeEntry(p, { status: "lost", payout: 0, credits: [{ amount: 0, type: "bet_refund", withdrawable: false, note: `${m.table_name}: left the game` }] });
    },
    outcome: (m, players) => ((m.money ?? "pool") === "points" ? pointsOutcome(m, players, scoresOf(m)) : poolOutcome(m, players, scoresOf(m))),
  });

  /** A player's move: the body as the game's rules read it. */
  const move = async (matchId, userId, body = {}) => {
    const m = await BoardMatch.findOne({ _id: matchId, game: GAME, "players.user": userId }).lean().catch(() => null);
    if (!m) throw new BoardError("Match not found.", "NOT_FOUND");
    if (m.status !== "playing") throw new BoardError(m.status === "waiting" ? "The game hasn't started yet." : "This game is over.");
    const seat = m.players.findIndex((p) => String(p.user) === String(userId));
    if (m.players[seat].state !== "active") throw new BoardError("You're out of this game.");
    if (Date.now() < new Date(m.started_at).getTime() + START_MS - 500) throw new BoardError("The game is about to start.");
    let action;
    try {
      action = rules.parse(body);
    } catch (error) {
      if (error.rule) throw new BoardError(error.message);
      throw error;
    }
    if (action.type === "next") throw new BoardError("The next hand deals itself.");
    return step(m._id, seat, action);
  };

  return { ...engine, BoardError, TABLES: def.tables, VARIANTS: def.variants ?? [], rules, move, step };
};

module.exports = { createCardGame, poolOutcome, pointsOutcome, BETWEEN_MS, AUTO_MS };
