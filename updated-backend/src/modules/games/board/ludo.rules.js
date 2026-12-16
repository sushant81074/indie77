// Ludo rules, as numbers the engine and the page share.
//
// A token's progress: 0 in its yard, 1 on its colour's start square, up to 51
// round the shared track (52 squares), 52–56 up its own home column, 57 home.
// A six brings a token out onto its start square (or moves one six squares)
// and rolls again; so does sending a rival home or getting a token home.
// The third six in a row loses the turn. Landing on a rival's token sends it
// back to its yard, except on the eight safe squares (each colour's start
// square and the star eight squares after it). A token needs the exact roll
// to get home.
const TRACK = 52;
const LAST_TRACK = 51;
const HOME = 57;
const MAX_SIXES = 3;
const COLORS = ["red", "green", "yellow", "blue"];
/** Each colour's start square on the shared track, going round clockwise from red. */
const startOf = (color) => COLORS.indexOf(color) * 13;
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

/** The shared-track square of a token at `progress`, or null off the track. */
const squareOf = (color, progress) => (progress >= 1 && progress <= LAST_TRACK ? (startOf(color) + progress - 1) % TRACK : null);

/** The moves a die allows: one per token that can move ({ token, from, to }). */
const movesOf = (tokens, die) =>
  tokens
    .map((from, token) => {
      if (from === 0) return die === 6 ? { token, from, to: 1 } : null;
      if (from >= HOME || from + die > HOME) return null;
      return { token, from, to: from + die };
    })
    .filter(Boolean);

/** Moves that differ (tokens on the same square move the same way). */
const distinctMoves = (moves) => moves.filter((move, i) => moves.findIndex((other) => other.from === move.from) === i);

/** Rivals' tokens a token landing at `to` would send home: [{ seat, token, from }]. */
const capturesOf = (players, seat, to) => {
  const square = squareOf(players[seat].color, to);
  if (square === null || SAFE.has(square)) return [];
  const out = [];
  players.forEach((p, other) => {
    if (other === seat || p.state !== "active") return;
    p.tokens.forEach((progress, token) => {
      if (squareOf(p.color, progress) === square) out.push({ seat: other, token, from: progress });
    });
  });
  return out;
};

/** The sum of a player's tokens' progress: who leads when time runs out. */
const scoreOf = (tokens) => tokens.reduce((s, p) => s + p, 0);

/**
 * Plays a move on a copy of the players: the token moves, any rivals there
 * go back to their yards. Returns the players and what happened.
 */
const applyMove = (players, seat, move) => {
  const next = players.map((p) => ({ ...p, tokens: [...p.tokens] }));
  const captured = capturesOf(next, seat, move.to);
  for (const c of captured) {
    next[c.seat].tokens[c.token] = 0;
    next[c.seat].score = scoreOf(next[c.seat].tokens);
  }
  next[seat].tokens[move.token] = move.to;
  next[seat].score = scoreOf(next[seat].tokens);
  const home = move.to === HOME;
  const done = next[seat].tokens.every((p) => p === HOME);
  return { players: next, captured, home, done };
};

/** The server's pick for a player whose time ran out: a capture, then getting home, coming out, escaping danger, the furthest along. */
const bestMove = (players, seat, moves) => {
  const worth = (move) => {
    let w = move.to;
    if (capturesOf(players, seat, move.to).length) w += 200;
    if (move.to === HOME) w += 150;
    if (move.from === 0) w += 100;
    const square = squareOf(players[seat].color, move.to);
    if (square !== null && SAFE.has(square)) w += 40;
    return w;
  };
  return moves.reduce((best, move) => (worth(move) > worth(best) ? move : best), moves[0]);
};

module.exports = { TRACK, LAST_TRACK, HOME, MAX_SIXES, SAFE, COLORS, startOf, squareOf, movesOf, distinctMoves, capturesOf, scoreOf, applyMove, bestMove };
