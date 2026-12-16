const BoardMatch = require("../../../models/games/board/match.model");
const wallet = require("../../../services/wallet.service");
const { BoardError, START_MS, createMatchEngine } = require("./match-engine");
const physics = require("./carrom.physics");

// Carrom, two players (white against black), on the shared match engine. The
// server simulates every shot (carrom.physics.js) and the pages replay it.
//
// - A shot: where the striker sits on your baseline, the angle, the power.
// - Pocket a coin of your colour (or the queen) and you shoot again; anything
//   else ends your turn. A coin of the other colour that falls stays down
//   (theirs).
// - The queen must be covered: pocket one of your coins in the same shot or
//   the next one; if not, she goes back to the centre.
// - Foul (the striker falls): your coins that fell in that shot go back, plus
//   one penalty coin from those you have pocketed (owed if you have none);
//   the queen goes back if she fell; your turn ends.
// - You can't finish before the queen is covered: if your last coin falls
//   with the queen still out, it goes back.
// - First to pocket all nine of their coins wins (the queen covered). At
//   time up, more coins pocketed wins (the covered queen counts 3); level
//   players share. Leaving or three missed turns loses.
const KEY = "carrom";
const GAME = "carrom";
const COLOURS = ["white", "black"];
const r2 = wallet.round2;

const TABLES = [
  { name: "Duel 10", entry: 10, sort: 1 },
  { name: "Duel 50", entry: 50, sort: 2 },
  { name: "Duel 200", entry: 200, sort: 3 },
].map((t) => ({ seats: 2, prizes: [1], turn_seconds: 25, max_missed: 3, match_minutes: 20, wait_seconds: 60, ...t }));

const CENTRE = physics.SIZE / 2;
/** A free spot for a coin coming back: the centre, else spiralling out. */
const freeSpot = (pieces) => {
  for (let ring = 0; ring < 12; ring += 1) {
    const steps = ring === 0 ? 1 : ring * 8;
    for (let k = 0; k < steps; k += 1) {
      const a = (2 * Math.PI * k) / steps;
      const x = CENTRE + ring * physics.COIN_R * 2.05 * Math.cos(a);
      const y = CENTRE + ring * physics.COIN_R * 2.05 * Math.sin(a);
      if (pieces.every((p) => p.pocketed || Math.hypot(p.x - x, p.y - y) >= physics.COIN_R * 2 + 0.01)) return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
    }
  }
  return { x: CENTRE, y: CENTRE };
};
const returnCoin = (pieces, id) => {
  const spot = freeSpot(pieces);
  return pieces.map((p) => (p.id === id ? { ...p, pocketed: false, ...spot } : p));
};
const onBoard = (pieces, kind) => pieces.filter((p) => p.kind === kind && !p.pocketed);
const downCount = (pieces, kind) => pieces.filter((p) => p.kind === kind && p.pocketed).length;

/**
 * Applies a shot's result for `seat`: the pocketing, the queen, fouls, the
 * last-coin rule, who shoots next and whether the board is won.
 */
const applyShot = (cs, seat, sim) => {
  const own = COLOURS[seat];
  const other = COLOURS[1 - seat];
  let pieces = sim.pieces;
  const fell = sim.fallen;
  const ownFell = fell.filter((f) => f.kind === own);
  const queenFell = fell.some((f) => f.kind === "queen");
  const events = fell.map((f) => ({ type: "pocket", kind: f.kind }));
  let queen = { ...cs.queen };
  let due = [...cs.due];
  let again = false;
  if (sim.strikerDown) {
    events.push({ type: "foul", seat });
    // Own coins from this shot back, plus a penalty coin.
    for (const f of ownFell) pieces = returnCoin(pieces, f.id);
    const mine = pieces.filter((p) => p.kind === own && p.pocketed);
    if (mine.length) pieces = returnCoin(pieces, mine[0].id);
    else due[seat] += 1;
    if (queenFell) pieces = returnCoin(pieces, "Q");
    if (queen.state === "pending" && queen.by === seat) {
      pieces = returnCoin(pieces, "Q");
      queen = { state: "board", by: null };
    }
  } else {
    // A penalty owed: paid with the first coin of their colour that falls.
    while (due[seat] > 0 && pieces.some((p) => p.kind === own && p.pocketed)) {
      pieces = returnCoin(pieces, pieces.find((p) => p.kind === own && p.pocketed).id);
      due[seat] -= 1;
      events.push({ type: "penalty_paid", seat });
    }
    if (queen.state === "pending" && queen.by === seat) {
      if (ownFell.length) {
        queen = { state: "covered", by: seat };
        events.push({ type: "covered", seat });
      } else {
        pieces = returnCoin(pieces, "Q");
        queen = { state: "board", by: null };
        events.push({ type: "queen_back" });
      }
    }
    if (queenFell) {
      if (ownFell.length) {
        queen = { state: "covered", by: seat };
        events.push({ type: "covered", seat });
      } else {
        queen = { state: "pending", by: seat };
        events.push({ type: "queen_pending", seat });
      }
    }
    again = ownFell.length > 0 || queenFell;
  }
  // No finishing before the queen is covered: a last coin that fell comes back.
  if (queen.state !== "covered") {
    for (const kind of [own, other]) {
      if (onBoard(pieces, kind).length === 0) {
        const last = [...fell].reverse().find((f) => f.kind === kind) ?? pieces.find((p) => p.kind === kind && p.pocketed);
        pieces = returnCoin(pieces, last.id);
        events.push({ type: "last_back", kind });
        if (kind === own) again = false;
      }
    }
  }
  const winner = queen.state === "covered" && onBoard(pieces, own).length === 0 ? seat : queen.state === "covered" && onBoard(pieces, other).length === 0 ? 1 - seat : null;
  return { cs: { ...cs, pieces, queen, due, shots: cs.shots + 1 }, events, again: again && winner == null, winner };
};

/** What a timed-out turn plays: a gentle shot straight up the middle (or the first place the striker fits). */
const autoShot = (cs, seat) => {
  for (const pos of [0.5, 0.35, 0.65, 0.2, 0.8, 0.05, 0.95]) if (physics.placeStriker(cs.pieces, seat, pos).ok) return { pos, angle: 90, power: 0.45 };
  return { pos: 0.5, angle: 90, power: 0.45 };
};

/** Plays a shot for `seat` and saves it (retrying if another step got in first). */
const shoot = async (matchId, seat, shot, { auto = false } = {}) => {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const m = await BoardMatch.findById(matchId).lean();
    if (!m || m.status !== "playing") throw new BoardError("This game is over.");
    if (m.turn !== seat) throw new BoardError("It isn't your turn.");
    const sim = physics.simulate(m.cs.pieces, seat, shot);
    if (sim.error) throw new BoardError(sim.error);
    const { cs, events, again, winner } = applyShot(m.cs, seat, sim);
    const players = m.players.map((p) => ({ ...p }));
    players[seat].missed = auto ? players[seat].missed + 1 : 0;
    const now = Date.now();
    const shotNo = (m.cs.last_shot?.no ?? 0) + 1;
    cs.last_shot = { no: shotNo, seat, shot, auto, frames: sim.frames, duration: sim.duration, fallen: sim.fallen, striker_down: sim.strikerDown, events };
    const set = { cs, players };
    if (winner != null) {
      players[winner].state = "finished";
      players[winner].rank = 1;
    }
    // The next shot after the replay finishes.
    const replay = Math.ceil(sim.duration * 1000) + 600;
    set.turn = again ? seat : 1 - seat;
    set.turn_ends_at = new Date(now + replay + m.turn_seconds * 1000);
    const last = { seat, type: "shot", auto, shot: shotNo, fallen: sim.fallen.map((f) => f.kind), foul: sim.strikerDown, events, at: new Date(now), turn_no: m.turn_no };
    const done = await engine.commit(m, { ...set, last }, last);
    if (done) return done;
  }
  throw new BoardError("The table moved on; try again.");
};

/** Time up (or someone out): more coins pocketed wins, the covered queen counting 3; level players share. */
const outcome = (m, players) => {
  const cs = m.cs;
  const scoreOf = (seat) => downCount(cs.pieces, COLOURS[seat]) + (cs.queen.state === "covered" && cs.queen.by === seat ? 3 : 0);
  const pot = r2(m.entry * m.seats);
  const prize = r2(pot * (1 - m.fee_pct / 100));
  const finished = players.findIndex((p) => p.state === "finished");
  const inPlay = players.map((p, seat) => ({ p, seat })).filter(({ p }) => p.state === "active" || p.state === "finished");
  let winners;
  if (finished >= 0) winners = [finished];
  else if (inPlay.length === 1) winners = [inPlay[0].seat];
  else {
    const best = Math.max(...inPlay.map(({ seat }) => scoreOf(seat)));
    winners = inPlay.filter(({ seat }) => scoreOf(seat) === best).map(({ seat }) => seat);
  }
  const close = new Map();
  players.forEach((p, seat) => {
    const win = winners.includes(seat);
    p.rank = win ? 1 : 2;
    p.score = scoreOf(seat);
    p.payout = win ? r2(prize / winners.length) : 0;
    close.set(p, { status: win ? "won" : "lost", payout: p.payout, rank: p.rank, credits: [{ amount: p.payout, type: "winning_amount", withdrawable: true, note: `${m.table_name}: ${win ? (winners.length > 1 ? "shared" : "won") : "lost"}` }] });
  });
  const paidOut = r2(players.reduce((s, p) => s + p.payout, 0));
  return { close, pot, paid_out: paidOut, fee: r2(pot - paidOut) };
};

const engine = createMatchEngine({
  KEY,
  GAME,
  label: "Carrom",
  tables: TABLES,
  fromTable: () => ({}),
  startSet: () => {
    const cs = { pieces: physics.startPieces(), queen: { state: "board", by: null }, due: [0, 0], shots: 0, last_shot: null };
    return { cs, turn: 0 };
  },
  turnSet: {},
  viewPlayer: (p, m) => {
    const seat = m.players.indexOf(p);
    if (!m.cs) return { colour: COLOURS[seat] };
    return { colour: COLOURS[seat], down: downCount(m.cs.pieces, COLOURS[seat]), due: m.cs.due[seat], score: p.score ?? undefined };
  },
  viewMatch: (m) =>
    m.cs
      ? {
          pieces: m.cs.pieces.filter((p) => !p.pocketed).map(({ id, kind, x, y }) => ({ id, kind, x, y })),
          queen: m.cs.queen,
          shots: m.cs.shots,
          last_shot: m.cs.last_shot,
          board: { size: physics.SIZE, pocket_r: physics.POCKET_R, coin_r: physics.COIN_R, striker_r: physics.STRIKER_R, base_y: physics.BASE_Y, base_min: physics.BASE_MIN, base_max: physics.BASE_MAX },
        }
      : {},
  rankStill: () => 0,
  autoPlay: (m) => shoot(m._id, m.turn, autoShot(m.cs, m.turn), { auto: true }),
  outcome,
});

/** A shot: { pos (0-1 along your baseline), angle (0-180, 90 straight ahead), power (0-1) }. */
const move = async (matchId, userId, body = {}) => {
  const m = await BoardMatch.findOne({ _id: matchId, game: GAME, "players.user": userId }).lean().catch(() => null);
  if (!m) throw new BoardError("Match not found.", "NOT_FOUND");
  if (m.status !== "playing") throw new BoardError(m.status === "waiting" ? "The game hasn't started yet." : "This game is over.");
  const seat = m.players.findIndex((p) => String(p.user) === String(userId));
  if (Date.now() < new Date(m.started_at).getTime() + START_MS - 500) throw new BoardError("The game is about to start.");
  const shot = { pos: Number(body.pos), angle: Number(body.angle), power: Number(body.power) };
  if (![shot.pos, shot.angle, shot.power].every(Number.isFinite) || shot.pos < 0 || shot.pos > 1 || shot.angle < 0 || shot.angle > 180 || shot.power <= 0 || shot.power > 1) throw new BoardError("Aim the striker: a place on your line, an angle and a power.");
  return shoot(m._id, seat, shot);
};

module.exports = { ...engine, BoardError, TABLES, COLOURS, move, applyShot, autoShot, outcome, freeSpot };
