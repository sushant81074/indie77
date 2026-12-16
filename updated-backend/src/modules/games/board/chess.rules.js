const random = require("../../../core/random");

// Chess and its variants, as a rules module for cardgame.engine.js: Classic,
// Chess960, Three-check, King of the Hill, Atomic, Crazyhouse, Antichess,
// Horde and Racing Kings. Two seats; white is the seat drawn as dealer.
//
// The board is 64 squares, a1 = 0 … h8 = 63 (file + 8 × rank). Pieces are
// letters, white upper case (PNBRQK) and black lower case; the state keeps
// the board as a 64-character string ("." for empty) so it stays plain JSON.
//
// Every game has a clock: each side's time in ms, an increment added after
// each move, and the moment the side to move started thinking. cardgame.engine
// asks `turnMs` for the move's deadline and passes the time into `act`; a side
// whose time runs out loses (a draw when the other side could never mate).

const ruleError = (message) => Object.assign(new Error(message), { rule: true });

const VARIANTS = {
  standard: { name: "Classic" },
  chess960: { name: "Chess960" },
  threecheck: { name: "Three-check" },
  kingofthehill: { name: "King of the Hill" },
  atomic: { name: "Atomic" },
  crazyhouse: { name: "Crazyhouse" },
  antichess: { name: "Antichess" },
  horde: { name: "Horde" },
  racingkings: { name: "Racing Kings" },
};

const START = {
  standard: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR",
  horde: "rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP",
  racingkings: "8/8/8/8/8/8/krbnNBRK/qrbnNBRQ",
};
const CENTER = new Set([27, 28, 35, 36]); // d4 e4 d5 e5
const FILES = "abcdefgh";
const POCKET_ORDER = ["q", "r", "b", "n", "p"];

const F = (s) => s & 7;
const R = (s) => s >> 3;
const at = (f, r) => (f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 8 + f);
const nameOf = (s) => `${FILES[F(s)]}${R(s) + 1}`;
const squareOf = (text) => {
  const m = /^([a-h])([1-8])$/.exec(String(text ?? ""));
  return m ? (Number(m[2]) - 1) * 8 + FILES.indexOf(m[1]) : -1;
};
const colorOf = (p) => (p === p.toUpperCase() ? "w" : "b");
const other = (c) => (c === "w" ? "b" : "w");
const kind = (p) => p.toLowerCase();
const pieceFor = (c, k) => (c === "w" ? k.toUpperCase() : k);

const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const KING = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BISHOP_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

/** The board of a FEN's piece field. */
const parseBoard = (fen) => {
  const board = Array(64).fill(null);
  fen.split("/").forEach((row, i) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else board[(7 - i) * 8 + f++] = ch;
    }
  });
  return board;
};
const boardText = (board) => board.map((p) => p ?? ".").join("");
const boardOf = (text) => [...text].map((ch) => (ch === "." ? null : ch));

/** A Chess960 back rank: bishops on opposite colours, the king between the rooks. */
const back960 = () => {
  const rank = Array(8).fill(null);
  rank[random.integer(0, 3) * 2] = "b";
  rank[random.integer(0, 3) * 2 + 1] = "b";
  const empties = () => rank.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0);
  const place = (piece) => {
    const free = empties();
    rank[free[random.integer(0, free.length - 1)]] = piece;
  };
  place("q");
  place("n");
  place("n");
  const [a, b, c] = empties();
  rank[a] = "r";
  rank[b] = "k";
  rank[c] = "r";
  return rank;
};

/** Castling rights: for each colour the king's square and the rooks it may castle with. */
const castleRights = (board, variant) => {
  const none = { w: { king: null, k: null, q: null }, b: { king: null, k: null, q: null } };
  if (variant === "antichess" || variant === "racingkings") return none;
  for (const c of ["w", "b"]) {
    if (variant === "horde" && c === "w") continue;
    const rank = c === "w" ? 0 : 7;
    const kingSq = [...Array(8).keys()].map((f) => rank * 8 + f).find((s) => board[s] === pieceFor(c, "k"));
    if (kingSq == null) continue;
    const rooks = [...Array(8).keys()].map((f) => rank * 8 + f).filter((s) => board[s] === pieceFor(c, "r"));
    none[c] = { king: kingSq, k: rooks.filter((s) => s > kingSq).pop() ?? null, q: rooks.find((s) => s < kingSq) ?? null };
  }
  return none;
};

// ---- Attacks and checks ----

/** True when `sq` is attacked by a piece of colour `by` (kings left out when `noKing`). */
const attacked = (board, sq, by, noKing = false) => {
  const f = F(sq);
  const r = R(sq);
  const pawn = pieceFor(by, "p");
  const dr = by === "w" ? -1 : 1;
  for (const df of [-1, 1]) {
    const s = at(f + df, r + dr);
    if (s >= 0 && board[s] === pawn) return true;
  }
  for (const [df, d] of KNIGHT) {
    const s = at(f + df, r + d);
    if (s >= 0 && board[s] === pieceFor(by, "n")) return true;
  }
  if (!noKing) {
    for (const [df, d] of KING) {
      const s = at(f + df, r + d);
      if (s >= 0 && board[s] === pieceFor(by, "k")) return true;
    }
  }
  const slide = (dirs, kinds) => {
    for (const [df, d] of dirs) {
      for (let k = 1; ; k += 1) {
        const s = at(f + df * k, r + d * k);
        if (s < 0) break;
        const p = board[s];
        if (!p) continue;
        if (colorOf(p) === by && kinds.includes(kind(p))) return true;
        break;
      }
    }
    return false;
  };
  return slide(ROOK_DIRS, "rq") || slide(BISHOP_DIRS, "bq");
};

const kingSquare = (board, c) => board.indexOf(pieceFor(c, "k"));
const adjacent = (a, b) => a >= 0 && b >= 0 && Math.max(Math.abs(F(a) - F(b)), Math.abs(R(a) - R(b))) === 1;

/** Is colour `c`'s king in check? (No king, or Antichess: never.) */
const inCheck = (pos, c) => {
  if (pos.variant === "antichess") return false;
  const k = kingSquare(pos.board, c);
  if (k < 0) return false;
  if (pos.variant === "atomic") {
    // Kings can't capture in Atomic: touching kings shield each other.
    if (adjacent(k, kingSquare(pos.board, other(c)))) return false;
    return attacked(pos.board, k, other(c), true);
  }
  return attacked(pos.board, k, other(c));
};

// ---- Moves ----
// A move: { from, to, promo?, ep?, double?, castle?: "k" | "q", kto? (the king's
// square after castling) } or a Crazyhouse drop { drop: "n", to }.

const pseudoMoves = (pos) => {
  const { board, variant } = pos;
  const c = pos.color;
  const moves = [];
  const enemy = (s) => board[s] && colorOf(board[s]) !== c;
  const lastRank = c === "w" ? 7 : 0;
  const promos = variant === "antichess" ? ["q", "r", "b", "n", "k"] : ["q", "r", "b", "n"];
  const pushPawn = (m) => {
    if (R(m.to) === lastRank) for (const promo of promos) moves.push({ ...m, promo });
    else moves.push(m);
  };
  for (let s = 0; s < 64; s += 1) {
    const p = board[s];
    if (!p || colorOf(p) !== c) continue;
    const f = F(s);
    const r = R(s);
    const k = kind(p);
    if (k === "p") {
      const dir = c === "w" ? 1 : -1;
      const one = at(f, r + dir);
      if (one >= 0 && !board[one]) {
        pushPawn({ from: s, to: one });
        const startRanks = c === "w" ? (variant === "horde" ? [0, 1] : [1]) : [6];
        const two = at(f, r + 2 * dir);
        if (startRanks.includes(r) && two >= 0 && !board[two]) moves.push({ from: s, to: two, double: true });
      }
      for (const df of [-1, 1]) {
        const t = at(f + df, r + dir);
        if (t < 0) continue;
        if (enemy(t)) pushPawn({ from: s, to: t });
        else if (t === pos.ep && !board[t]) moves.push({ from: s, to: t, ep: true });
      }
      continue;
    }
    const step = (dirs, slides) => {
      for (const [df, d] of dirs) {
        for (let n = 1; ; n += 1) {
          const t = at(f + df * n, r + d * n);
          if (t < 0) break;
          if (!board[t]) moves.push({ from: s, to: t });
          else {
            // Atomic kings never capture (they would blow themselves up).
            if (enemy(t) && !(variant === "atomic" && k === "k")) moves.push({ from: s, to: t });
            break;
          }
          if (!slides) break;
        }
      }
    };
    if (k === "n") step(KNIGHT, false);
    else if (k === "b") step(BISHOP_DIRS, true);
    else if (k === "r") step(ROOK_DIRS, true);
    else if (k === "q") step([...ROOK_DIRS, ...BISHOP_DIRS], true);
    else if (k === "k") step(KING, false);
  }
  moves.push(...castleMoves(pos));
  if (variant === "crazyhouse") {
    const pocket = pos.pockets[c];
    for (const k of POCKET_ORDER) {
      if (!pocket[k]) continue;
      for (let t = 0; t < 64; t += 1) if (!board[t] && !(k === "p" && (R(t) === 0 || R(t) === 7))) moves.push({ drop: k, to: t });
    }
  }
  return moves;
};

/** Castling (Classic and Chess960 alike): the king ends on g/c, the rook on f/d. */
const castleMoves = (pos) => {
  const c = pos.color;
  const rights = pos.castle[c];
  if (rights.king == null || pos.board[rights.king] !== pieceFor(c, "k")) return [];
  if (inCheck(pos, c)) return [];
  const rank = c === "w" ? 0 : 7;
  const moves = [];
  for (const side of ["k", "q"]) {
    const rook = rights[side];
    if (rook == null || pos.board[rook] !== pieceFor(c, "r")) continue;
    const kto = rank * 8 + (side === "k" ? 6 : 2);
    const rto = rank * 8 + (side === "k" ? 5 : 3);
    const lo = Math.min(rights.king, rook, kto, rto);
    const hi = Math.max(rights.king, rook, kto, rto);
    let clear = true;
    for (let s = lo; s <= hi && clear; s += 1) if (s !== rights.king && s !== rook && pos.board[s]) clear = false;
    if (!clear) continue;
    // The king may not pass through or land on an attacked square.
    const board = pos.board.slice();
    board[rook] = null;
    const [a, b] = [Math.min(rights.king, kto), Math.max(rights.king, kto)];
    let safe = true;
    for (let s = a; s <= b && safe; s += 1) if (attacked(board, s, other(c), pos.variant === "atomic")) safe = false;
    if (safe) moves.push({ from: rights.king, to: rook, castle: side, kto });
  }
  return moves;
};

/** The position after a move (no legality check). */
const apply = (pos, m) => {
  const c = pos.color;
  const board = pos.board.slice();
  const pockets = pos.pockets && { w: { ...pos.pockets.w }, b: { ...pos.pockets.b } };
  let promoted = pos.promoted ? pos.promoted.slice() : null;
  let captured = null;
  let capturedAt = -1;
  let pawnMove = false;
  if (m.drop) {
    board[m.to] = pieceFor(c, m.drop);
    pockets[c][m.drop] -= 1;
  } else if (m.castle) {
    const rank = c === "w" ? 0 : 7;
    board[m.from] = null;
    board[m.to] = null;
    board[m.kto] = pieceFor(c, "k");
    board[rank * 8 + (m.castle === "k" ? 5 : 3)] = pieceFor(c, "r");
  } else {
    const piece = board[m.from];
    pawnMove = kind(piece) === "p";
    capturedAt = m.ep ? m.to + (c === "w" ? -8 : 8) : m.to;
    captured = board[capturedAt];
    board[capturedAt] = null;
    board[m.from] = null;
    board[m.to] = m.promo ? pieceFor(c, m.promo) : piece;
    if (promoted) {
      const wasPromoted = promoted.includes(capturedAt);
      promoted = promoted.filter((s) => s !== capturedAt && s !== m.to).map((s) => (s === m.from ? m.to : s));
      if (m.promo) promoted.push(m.to);
      if (captured) pockets[c][wasPromoted ? "p" : kind(captured)] += 1;
    }
    if (captured && pos.variant === "atomic") {
      // The capture explodes: the capturing piece and every piece next to it but pawns.
      board[m.to] = null;
      for (const [df, d] of KING) {
        const s = at(F(m.to) + df, R(m.to) + d);
        if (s >= 0 && board[s] && kind(board[s]) !== "p") board[s] = null;
      }
    }
  }
  // Rights are lost once the king or that rook has left its square.
  const castle = { w: { ...pos.castle.w }, b: { ...pos.castle.b } };
  for (const side of ["w", "b"]) {
    const r = castle[side];
    if (r.king == null) continue;
    if (board[r.king] !== pieceFor(side, "k")) {
      castle[side] = { king: null, k: null, q: null };
      continue;
    }
    if (r.k != null && board[r.k] !== pieceFor(side, "r")) r.k = null;
    if (r.q != null && board[r.q] !== pieceFor(side, "r")) r.q = null;
  }
  return {
    ...pos,
    board,
    pockets,
    promoted,
    castle,
    ep: m.double ? (m.from + m.to) / 2 : null,
    half: pawnMove || captured || m.drop === "p" ? 0 : pos.half + 1,
    full: c === "b" ? pos.full + 1 : pos.full,
    color: other(c),
    captured,
  };
};

const hasKing = (board, c) => board.includes(pieceFor(c, "k"));
const pieceCount = (board, c) => board.filter((p) => p && colorOf(p) === c).length;

/** The legal moves of the side to move. */
const legalMoves = (pos) => {
  const c = pos.color;
  const moves = pseudoMoves(pos).filter((m) => {
    const after = apply(pos, m);
    switch (pos.variant) {
      case "antichess":
        return true;
      case "atomic": {
        if (!hasKing(after.board, c)) return false;
        if (!hasKing(after.board, other(c))) return true;
        return !inCheck(after, c);
      }
      case "racingkings":
        // Giving check is not allowed either.
        return !inCheck(after, c) && !inCheck(after, other(c));
      default:
        return !inCheck(after, c);
    }
  });
  // Antichess: a capture, when there is one, must be made.
  if (pos.variant === "antichess") {
    const captures = moves.filter((m) => !m.drop && (pos.board[m.to] || m.ep));
    if (captures.length) return captures;
  }
  return moves;
};

// ---- The state ----

/** The plain-JSON position the state keeps, as a working position. */
const positionOf = (s) => ({
  variant: s.variant,
  board: boardOf(s.board),
  color: s.to_move,
  castle: s.castle,
  ep: s.ep,
  half: s.half,
  full: s.full,
  pockets: s.pockets,
  promoted: s.promoted,
});

const repetitionKey = (pos, checks) =>
  [boardText(pos.board), pos.color, JSON.stringify(pos.castle), pos.ep ?? "-", pos.pockets ? POCKET_ORDER.map((k) => `${pos.pockets.w[k]}${pos.pockets.b[k]}`).join("") : "", checks ? `${checks.w}${checks.b}` : ""].join("|");

/** Kings only, or a lone minor piece, or bishops all on one colour: nobody can mate. */
const deadPosition = (board) => {
  const rest = board.map((p, s) => ({ p, s })).filter(({ p }) => p && kind(p) !== "k");
  if (rest.length === 0) return true;
  if (rest.length === 1 && "nb".includes(kind(rest[0].p))) return true;
  if (rest.every(({ p }) => kind(p) === "b")) return new Set(rest.map(({ s }) => (F(s) + R(s)) % 2)).size === 1;
  return false;
};
/** Could colour `c` still ever mate? (Classic and Chess960 only; elsewhere: assume yes.) */
const canMate = (board, variant, c) => {
  if (variant !== "standard" && variant !== "chess960") return true;
  const mine = board.filter((p) => p && colorOf(p) === c && kind(p) !== "k");
  if (mine.length === 0) return false;
  if (mine.length === 1 && "nb".includes(kind(mine[0]))) return false;
  return true;
};

/** Standard notation for a move in `pos` (before it is made), with + or # from `after`. */
const sanOf = (pos, m, legal, after, afterLegal) => {
  let san;
  if (m.drop) san = `${m.drop === "p" ? "" : m.drop.toUpperCase()}@${nameOf(m.to)}`;
  else if (m.castle) san = m.castle === "k" ? "O-O" : "O-O-O";
  else {
    const piece = kind(pos.board[m.from]);
    const capture = Boolean(pos.board[m.to]) || m.ep;
    if (piece === "p") san = `${capture ? `${FILES[F(m.from)]}x` : ""}${nameOf(m.to)}${m.promo ? `=${m.promo.toUpperCase()}` : ""}`;
    else {
      const rivals = legal.filter((o) => !o.drop && !o.castle && o.to === m.to && o.from !== m.from && pos.board[o.from] === pos.board[m.from]);
      let which = "";
      if (rivals.length) {
        if (!rivals.some((o) => F(o.from) === F(m.from))) which = FILES[F(m.from)];
        else if (!rivals.some((o) => R(o.from) === R(m.from))) which = String(R(m.from) + 1);
        else which = nameOf(m.from);
      }
      san = `${piece.toUpperCase()}${which}${capture ? "x" : ""}${nameOf(m.to)}`;
    }
  }
  if (pos.variant !== "antichess" && inCheck(after, after.color)) san += afterLegal.length === 0 ? "#" : "+";
  return san;
};

const scoresOf = (s) => {
  if (!s.result) return [0, 0];
  const out = [0, 0];
  if (!s.result.winner) {
    out[s.seat_of.w] = 0.5;
    out[s.seat_of.b] = 0.5;
  } else out[s.seat_of[s.result.winner]] = 1;
  return out;
};

const finish = (s, winner, reason) => ({ ...s, phase: "done", result: { winner, reason }, draw_offer: null });

/**
 * A new game. `clock`: { minutes, increment } (seconds); `now`: when the first
 * move's thinking starts (after the start countdown).
 */
const newGame = ({ dealer = 0, variant = "standard", clock = {}, now = Date.now() } = {}) => {
  if (!VARIANTS[variant]) throw ruleError("Unknown chess variant.");
  let board;
  if (variant === "chess960") {
    const back = back960();
    board = Array(64).fill(null);
    back.forEach((k, f) => {
      board[f] = k.toUpperCase();
      board[8 + f] = "P";
      board[48 + f] = "p";
      board[56 + f] = k;
    });
  } else board = parseBoard(START[variant] ?? START.standard);
  const white = dealer % 2;
  const ms = Math.round((clock.minutes ?? 5) * 60000);
  const state = {
    variant,
    board: boardText(board),
    to_move: "w",
    castle: castleRights(board, variant),
    ep: null,
    half: 0,
    full: 1,
    pockets: variant === "crazyhouse" ? { w: { q: 0, r: 0, b: 0, n: 0, p: 0 }, b: { q: 0, r: 0, b: 0, n: 0, p: 0 } } : null,
    promoted: variant === "crazyhouse" ? [] : null,
    checks: variant === "threecheck" ? { w: 0, b: 0 } : null,
    race: false,
    seat_of: { w: white, b: 1 - white },
    turn: white,
    phase: "play",
    moves: [],
    last: null,
    result: null,
    draw_offer: null,
    clock: { w: ms, b: ms, inc: Math.round((clock.increment ?? 0) * 1000), last_at: now },
    seen: {},
    events: [{ type: "start", variant }],
  };
  state.seen[repetitionKey(positionOf(state), state.checks)] = 1;
  return state;
};

/** After a move: how the game stands for the side now to move (null: it goes on). */
const verdict = (s, pos, mover, legalAfter, gaveCheck) => {
  const v = pos.variant;
  const toMove = pos.color;
  if (v === "atomic") {
    if (!hasKing(pos.board, toMove)) return [mover, "explosion"];
  }
  if (v === "antichess" && (pieceCount(pos.board, toMove) === 0 || legalAfter.length === 0)) return [toMove, pieceCount(pos.board, toMove) === 0 ? "all pieces gone" : "no moves left"];
  if (v === "horde" && pieceCount(pos.board, "w") === 0) return ["b", "the horde is gone"];
  if (v === "kingofthehill" && CENTER.has(kingSquare(pos.board, mover))) return [mover, "king on the hill"];
  if (v === "threecheck" && gaveCheck && s.checks[mover] >= 3) return [mover, "three checks"];
  if (v === "racingkings") {
    const home = (c) => R(kingSquare(pos.board, c)) === 7;
    if (s.race) return home("b") ? [null, "both kings home"] : ["w", "king home first"];
    if (mover === "b" && home("b")) return ["b", "king home first"];
    if (mover === "w" && home("w")) {
      if (legalAfter.some((m) => !m.drop && kind(pos.board[m.from]) === "k" && R(m.to) === 7)) return "race";
      return ["w", "king home first"];
    }
  }
  if (legalAfter.length === 0) {
    if (v !== "antichess" && inCheck(pos, toMove)) return [mover, "checkmate"];
    return [null, "stalemate"];
  }
  if ((v === "standard" || v === "chess960") && deadPosition(pos.board)) return [null, "insufficient material"];
  if (pos.half >= 100) return [null, "fifty-move rule"];
  return null;
};

const act = (state, seat, action, ctx = {}) => {
  if (state.phase === "done") throw ruleError("This game is over.");
  const color = state.seat_of.w === seat ? "w" : state.seat_of.b === seat ? "b" : null;
  const now = ctx.now ?? Date.now();
  if (action.type === "flag") {
    // Time ran out for the side to move: they lose, unless the other side could never mate.
    const loser = state.to_move;
    const board = boardOf(state.board);
    const s = { ...state, clock: { ...state.clock, [loser]: 0, last_at: now } };
    return { ...finish(s, canMate(board, state.variant, other(loser)) ? other(loser) : null, "time"), events: [{ type: "end", reason: "time", seat }] };
  }
  if (!color) throw ruleError("You're not playing this game.");
  if (action.type === "resign") return { ...finish(state, other(color), "resignation"), events: [{ type: "end", reason: "resignation", seat }] };
  if (state.to_move !== color) throw ruleError("It isn't your move.");

  // The clock: time spent comes off; the increment goes on.
  const spent = Math.max(0, now - (state.clock.last_at ?? now));
  const left = state.clock[color] - spent;
  if (left <= -1500) return act(state, seat, { type: "flag" }, ctx);
  const clock = { ...state.clock, [color]: Math.max(0, left) + state.clock.inc, last_at: now };

  if (action.type === "accept") {
    if (state.draw_offer !== other(color)) throw ruleError("There's no draw offer to accept.");
    return { ...finish({ ...state, clock }, null, "agreement"), events: [{ type: "end", reason: "agreement", seat }] };
  }
  if (action.type !== "move" && action.type !== "drop") throw ruleError("Make a move.");

  const pos = positionOf(state);
  const legal = legalMoves(pos);
  const move =
    action.type === "drop"
      ? legal.find((m) => m.drop === action.piece && m.to === action.to)
      : legal.find((m) => !m.drop && m.from === action.from && (m.castle ? m.to === action.to || (m.kto === action.to && !legal.some((o) => !o.castle && o.from === m.from && o.to === action.to)) : m.to === action.to) && (m.promo ?? null) === (m.promo ? action.promo ?? "q" : null));
  if (!move) throw ruleError(action.type === "drop" ? "That piece can't be dropped there." : "That move isn't legal.");

  const after = apply(pos, move);
  const afterLegal = legalMoves(after);
  const san = sanOf(pos, move, legal, after, afterLegal);
  const gaveCheck = inCheck(after, after.color);
  const checks = state.checks ? { ...state.checks, [color]: state.checks[color] + (gaveCheck ? 1 : 0) } : null;
  const key = repetitionKey(after, checks);
  const seen = { ...state.seen, [key]: (state.seen[key] ?? 0) + 1 };
  let s = {
    ...state,
    board: boardText(after.board),
    to_move: after.color,
    castle: after.castle,
    ep: after.ep,
    half: after.half,
    full: after.full,
    pockets: after.pockets,
    promoted: after.promoted,
    checks,
    turn: state.seat_of[after.color],
    moves: [...state.moves, san],
    last: { from: move.drop ? null : move.from, to: move.castle ? move.kto : move.to },
    // A move answers an offer (declining it); the mover may make one of their own with it.
    draw_offer: action.offer ? color : null,
    clock,
    seen,
    events: [{ type: "move", seat, san }],
  };
  const end = verdict(s, after, color, afterLegal, gaveCheck);
  if (end === "race") s = { ...s, race: true };
  else if (end) s = { ...finish(s, end[0], end[1]), events: [{ type: "move", seat, san }, { type: "end", reason: end[1], seat }] };
  else if (seen[key] >= 3) s = { ...finish(s, null, "threefold repetition"), events: [{ type: "move", seat, san }, { type: "end", reason: "threefold repetition", seat }] };
  return s;
};

/** The server's move for a seat out of time: the flag falls. */
const autoAction = () => ({ type: "flag" });

const turnMs = (s) => (s.phase === "done" ? null : Math.max(0, s.clock[s.to_move]) + 400);

const publicOf = (s) => {
  const pos = positionOf(s);
  const check = s.phase !== "done" && inCheck(pos, s.to_move) ? kingSquare(pos.board, s.to_move) : null;
  return {
    variant: s.variant,
    variant_name: VARIANTS[s.variant].name,
    board: s.board,
    to_move: s.to_move,
    seat_of: s.seat_of,
    last_move: s.last && { from: s.last.from == null ? null : nameOf(s.last.from), to: nameOf(s.last.to) },
    check: check == null || check < 0 ? null : nameOf(check),
    moves: s.moves,
    pockets: s.pockets,
    checks: s.checks,
    race: s.race,
    result: s.result,
    draw_offer: s.draw_offer,
    clock: s.clock,
    phase: s.phase,
  };
};

/** What one seat sees beyond the board: its colour and, on its move, every legal move. */
const seatView = (s, seat) => {
  const color = s.seat_of.w === seat ? "w" : "b";
  if (s.phase === "done" || s.to_move !== color) return { my_color: color, legal: [] };
  const legal = legalMoves(positionOf(s)).map((m) =>
    m.drop ? { drop: m.drop, to: nameOf(m.to) } : { from: nameOf(m.from), to: nameOf(m.to), ...(m.promo ? { promo: true } : {}), ...(m.castle ? { castle: m.castle, kto: nameOf(m.kto) } : {}) },
  );
  // One entry per promotion square (the piece is picked when the move is made).
  const seen = new Set();
  return {
    my_color: color,
    legal: legal.filter((m) => {
      const key = `${m.drop ?? m.from}-${m.to}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  };
};

const PROMOS = ["q", "r", "b", "n", "k"];
const parse = (body = {}) => {
  const type = body.type;
  if (type === "resign" || type === "accept") return { type };
  if (type === "drop") {
    const to = squareOf(body.to);
    if (!POCKET_ORDER.includes(body.piece) || to < 0) throw ruleError("Pick a piece from your pocket and an empty square.");
    return { type, piece: body.piece, to, offer: Boolean(body.offer) };
  }
  if (type === "move") {
    const from = squareOf(body.from);
    const to = squareOf(body.to);
    if (from < 0 || to < 0) throw ruleError("Squares are a1 to h8.");
    if (body.promo != null && !PROMOS.includes(body.promo)) throw ruleError("Promote to a queen, rook, bishop or knight.");
    return { type, from, to, promo: body.promo ?? null, offer: Boolean(body.offer) };
  }
  throw ruleError("Make a move.");
};

/** The rules for one variant (each chess game in the lobby plays one). */
const forVariant = (variant) => ({
  VARIANTS: { [variant]: VARIANTS[variant] },
  clocked: true,
  newGame: (opts) => newGame({ ...opts, variant }),
  act,
  autoAction,
  turnMs,
  publicOf,
  seatView,
  scores: scoresOf,
  parse,
  endsTurn: () => true,
});

module.exports = {
  VARIANTS,
  forVariant,
  newGame,
  act,
  autoAction,
  turnMs,
  publicOf,
  seatView,
  scores: scoresOf,
  parse,
  // For tests: move generation from a FEN.
  internal: { parseBoard, boardText, castleRights, legalMoves, apply, inCheck, positionOf, nameOf, squareOf },
};
