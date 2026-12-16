const random = require("../../../core/random");
const { BoardError, createMatchEngine } = require("./match-engine");
const rules = require("./ludo.rules");

// Multiplayer Ludo, on the shared match engine (match-engine.js); the moves
// are in ludo.rules.js.
//
// A turn has two steps: the player rolls (the server draws the die), then
// picks the token to move. When only one move is possible (or several tokens
// would move the same way) it is played at once; when none is, the turn
// passes. Each step has its own timer; when it runs out the server rolls
// and moves for the player (the best move it sees) and counts a missed turn.
//
// The first to get every token home wins. When time is up, players still in
// play rank by how far along their tokens are (the sum of their progress;
// a token sent back loses its progress), the first to get there on a tie.
const KEY = "ludolive";
const GAME = "ludo";

// How long the page takes to show a roll and a move, before the next timer starts.
const ROLL_MS = 900;
const STEP_MS = 170;
const CAPTURE_MS = 700;
const moveMs = (last) => (last.rolled ? ROLL_MS : 0) + (last.to != null ? Math.max(1, last.to - last.from) * STEP_MS + 300 : 400) + (last.captured?.length ? CAPTURE_MS : 0);

const TABLES = [
  { name: "Starter", entry: 10, seats: 2, sort: 1 },
  { name: "Quick 25", entry: 25, seats: 2, tokens: 2, match_minutes: 6, sort: 2 },
  { name: "Classic 50", entry: 50, seats: 2, sort: 3 },
  { name: "Pro 100", entry: 100, seats: 2, sort: 4 },
  { name: "Elite 500", entry: 500, seats: 2, sort: 5 },
  { name: "Family 10", entry: 10, seats: 4, match_minutes: 15, sort: 6 },
  { name: "Family 50", entry: 50, seats: 4, match_minutes: 15, sort: 7 },
  { name: "Top Two 100", entry: 100, seats: 4, prizes: [0.7, 0.3], match_minutes: 15, sort: 8 },
].map((table) => ({ turn_seconds: 15, match_minutes: 10, tokens: 4, ...table }));

const NEW_TURN = { phase: "roll", die: null };

/** The turn passes without a move (no move possible, or the third six). */
const pass = (m, die, { auto, lost }) => {
  const now = Date.now();
  const seat = m.turn;
  const players = m.players.map((p) => ({ ...p }));
  players[seat].sixes = 0;
  players[seat].missed = auto ? players[seat].missed + 1 : 0;
  const last = { seat, die, rolled: true, ...(lost ? { lost: true } : { none: true }), auto, at: new Date(now), turn_no: m.turn_no };
  return engine.commit(m, { players, turn: engine.nextSeat(players, seat), turn_ends_at: new Date(now + moveMs(last) + m.turn_seconds * 1000), last, ...NEW_TURN }, last);
};

/** Plays `move` for the player whose turn it is. */
const finish = (m, die, move, { auto, rolled }) => {
  const now = Date.now();
  const seat = m.turn;
  const { players, captured, home, done } = rules.applyMove(m.players, seat, move);
  const player = players[seat];
  player.missed = auto ? player.missed + 1 : 0;
  player.reached_at = new Date(now);
  if (done) {
    player.state = "finished";
    player.rank = engine.finishedCount(m.players) + 1;
  }
  const again = !done && (die === 6 || captured.length > 0 || home);
  player.sixes = again && die === 6 ? player.sixes + 1 : 0;
  const last = { seat, die, rolled, token: move.token, from: move.from, to: move.to, captured, home, again, auto, at: new Date(now), turn_no: m.turn_no };
  return engine.commit(m, { players, turn: again ? seat : engine.nextSeat(players, seat), turn_ends_at: new Date(now + moveMs(last) + m.turn_seconds * 1000), last, ...NEW_TURN }, last);
};

/**
 * The player's (or, `auto`, the server's) step: a roll, or the move after
 * one (`token`). The server picks the move when the player's time ran out.
 */
const play = async (m, { auto = false, token = null } = {}) => {
  const seat = m.turn;
  const player = m.players[seat];
  if (m.phase === "move") {
    const moves = rules.movesOf(player.tokens, m.die);
    const move = auto ? rules.bestMove(m.players, seat, moves) : moves.find((mv) => mv.token === token);
    if (!move) throw new BoardError("That token can't move.");
    return finish(m, m.die, move, { auto, rolled: false });
  }
  const die = random.integer(1, 6);
  if (die === 6 && player.sixes + 1 >= rules.MAX_SIXES) return pass(m, die, { auto, lost: true });
  const moves = rules.movesOf(player.tokens, die);
  if (!moves.length) return pass(m, die, { auto });
  const distinct = rules.distinctMoves(moves);
  if (auto || distinct.length === 1) return finish(m, die, auto ? rules.bestMove(m.players, seat, moves) : distinct[0], { auto, rolled: true });
  // A choice to make: the player has a fresh timer to pick a token.
  const now = Date.now();
  const players = m.players.map((p) => ({ ...p }));
  players[seat].missed = 0;
  const last = { seat, die, rolled: true, choose: distinct.map((mv) => mv.token), at: new Date(now), turn_no: m.turn_no };
  return engine.commit(m, { players, phase: "move", die, turn_ends_at: new Date(now + ROLL_MS + m.turn_seconds * 1000), last }, null);
};

const engine = createMatchEngine({
  KEY,
  GAME,
  label: "Ludo",
  tables: TABLES,
  fromTable: (table) => ({ tokens: table.tokens || 4 }),
  startSet: (match) => ({
    ...NEW_TURN,
    ...Object.fromEntries(match.players.flatMap((_, seat) => [[`players.${seat}.tokens`, Array(match.tokens || 4).fill(0)], [`players.${seat}.score`, 0]])),
  }),
  turnSet: NEW_TURN,
  viewPlayer: (p) => ({ tokens: p.tokens ?? [], score: p.score ?? 0 }),
  viewMatch: (m) => ({ phase: m.phase, die: m.die, tokens: m.tokens || 4 }),
  // Furthest along first; the first to get there on a tie.
  rankStill: (a, b) => (b.score ?? 0) - (a.score ?? 0) || new Date(a.reached_at ?? 0) - new Date(b.reached_at ?? 0),
  autoPlay: (m) => play(m, { auto: true }),
});

/** The player rolls; refused when it is not their turn or they still have a token to move. */
const roll = async (matchId, userId) => {
  const m = await engine.myTurn(matchId, userId);
  if (m.phase === "move") throw new BoardError("Move a token first.");
  const done = await play(m);
  if (!done) throw new BoardError("That turn has already been played.");
  return done;
};

/** The player moves `token` by the die they rolled. */
const move = async (matchId, userId, token) => {
  const m = await engine.myTurn(matchId, userId);
  if (m.phase !== "move") throw new BoardError("Roll the die first.");
  const done = await play(m, { token: Number(token) });
  if (!done) throw new BoardError("That turn has already been played.");
  return done;
};

module.exports = { ...engine, BoardError, roll, move, moveMs, TABLES };
