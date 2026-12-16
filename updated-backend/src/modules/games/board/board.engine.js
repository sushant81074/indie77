const random = require("../../../core/random");
const { BoardError, COLORS, START_MS, createMatchEngine } = require("./match-engine");
const { SIZE, applyRoll } = require("./snakes.rules");

// Multiplayer Snakes & Ladders, on the shared match engine (match-engine.js).
//
// The player whose turn it is rolls (the server draws the die); a six rolls
// again. The match ends when enough players reach 100 for every prize, when
// one player is left, or when its time is up: then the furthest along wins,
// the first there on a tie.
const KEY = "snakesladderslive";
const GAME = "snakes";

/** How long the page takes to show a roll (die, steps, a snake or ladder). */
const moveMs = (move) => (move ? 900 + Math.abs(move.to - move.from) * 140 + (move.via ? 950 : 0) : 600);

const TABLES = [
  { name: "Starter", entry: 10, seats: 2, sort: 1 },
  { name: "Quick 25", entry: 25, seats: 2, sort: 2 },
  { name: "Classic 50", entry: 50, seats: 2, sort: 3 },
  { name: "Pro 100", entry: 100, seats: 2, sort: 4 },
  { name: "High 250", entry: 250, seats: 2, sort: 5 },
  { name: "Elite 500", entry: 500, seats: 2, sort: 6 },
  { name: "Family 10", entry: 10, seats: 4, match_minutes: 12, sort: 7 },
  { name: "Family 50", entry: 50, seats: 4, match_minutes: 12, sort: 8 },
  { name: "Top Two 100", entry: 100, seats: 4, prizes: [0.7, 0.3], match_minutes: 12, sort: 9 },
];

/** A roll by the player whose turn it is (`auto`: the server's, when their time ran out). */
const play = async (m, { auto = false } = {}) => {
  const now = Date.now();
  const seat = m.turn;
  const players = m.players.map((p) => ({ ...p }));
  const player = players[seat];
  const die = random.integer(1, 6);
  const move = applyRoll(player.pos, die, player.sixes);
  if (!move.wasted && move.end !== player.pos) {
    player.pos = move.end;
    player.reached_at = new Date(now);
  }
  player.sixes = move.again ? player.sixes + 1 : 0;
  player.missed = auto ? player.missed + 1 : 0;
  if (player.pos === SIZE) {
    player.state = "finished";
    player.rank = engine.finishedCount(m.players) + 1;
  }
  const turn = move.again && player.state === "active" ? seat : engine.nextSeat(players, seat);
  const last = { seat, die, ...move, auto, at: new Date(now), turn_no: m.turn_no };
  return engine.commit(m, { players, turn, turn_ends_at: new Date(now + moveMs(move) + m.turn_seconds * 1000), last }, last);
};

const engine = createMatchEngine({
  KEY,
  GAME,
  label: "Snakes & Ladders",
  tables: TABLES,
  fromTable: () => ({}),
  startSet: () => ({}),
  turnSet: {},
  viewPlayer: (p) => ({ pos: p.pos }),
  viewMatch: () => ({}),
  // Furthest along first; the first to get there on a tie.
  rankStill: (a, b) => b.pos - a.pos || new Date(a.reached_at ?? 0) - new Date(b.reached_at ?? 0),
  autoPlay: (m) => play(m, { auto: true }),
});

/** The player rolls; refused when it is not their turn. */
const roll = async (matchId, userId) => {
  const done = await play(await engine.myTurn(matchId, userId));
  if (!done) throw new BoardError("That turn has already been played.");
  return done;
};

module.exports = { ...engine, COLORS, START_MS, BoardError, roll, moveMs };
