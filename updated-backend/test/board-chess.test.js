// Chess and its variants: move generation checked against the published
// perft counts, each variant's way of winning, the clocks and the draws, then
// whole games through the API with the money balancing.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let Match;
let C;
let games;

before(async () => {
  app = await startApp();
  const dir = path.join(ROOT, "src/modules/games/board");
  C = require(path.join(dir, "chess.rules"));
  games = require(path.join(dir, "cardgames")).GAMES;
  Match = app.model("games/board/match.model");
});
after(async () => app.stop());

const r2 = (v) => Math.round(v * 100) / 100;
const FILES = "abcdefgh";
const sq = (name) => (Number(name[1]) - 1) * 8 + FILES.indexOf(name[0]);

/** A working position from a FEN (pieces and side to move; rights from the board unless given). */
const position = (fen, variant = "standard", castle) => {
  const { parseBoard, castleRights } = C.internal;
  const [placement, color] = fen.split(" ");
  const board = parseBoard(placement);
  const pockets = variant === "crazyhouse" ? { w: { q: 0, r: 0, b: 0, n: 0, p: 0 }, b: { q: 0, r: 0, b: 0, n: 0, p: 0 } } : null;
  return { variant, board, color, castle: castle ?? castleRights(board, variant), ep: null, half: 0, full: 1, pockets, promoted: variant === "crazyhouse" ? [] : null };
};
const perft = (pos, depth) => {
  const moves = C.internal.legalMoves(pos);
  if (depth === 1) return moves.length;
  return moves.reduce((n, m) => n + perft(C.internal.apply(pos, m), depth - 1), 0);
};

/** A game state (white = seat 0) set to a FEN, its clock started at `now`. */
const NOW = 1_000_000;
const game = (fen, variant = "standard", extra = {}) => {
  const s = C.newGame({ dealer: 0, variant, clock: { minutes: 5, increment: 2 }, now: NOW });
  const pos = position(fen, variant, extra.castle);
  return { ...s, board: C.internal.boardText(pos.board), to_move: pos.color, turn: s.seat_of[pos.color], castle: pos.castle, ...extra };
};
const move = (s, from, to, extra = {}, now = NOW + 1000) => C.act(s, s.turn, { type: "move", from: sq(from), to: sq(to), promo: extra.promo ?? null, offer: Boolean(extra.offer) }, { now });
const play = (s, line) => line.split(" ").reduce((state, uci) => move(state, uci.slice(0, 2), uci.slice(2, 4), { promo: uci[4] ?? null }), s);
const throwsRule = (fn, re) => assert.throws(fn, (e) => e.rule && re.test(e.message), `expected ${re}`);

describe("Move generation (perft)", () => {
  const none = { king: null, k: null, q: null };
  for (const [name, fen, variant, castle, want] of [
    ["start", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w", "standard", null, [20, 400, 8902]],
    ["kiwipete (castling, en passant, promotion)", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w", "standard", null, [48, 2039]],
    ["endgame (en passant pins)", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w", "standard", null, [14, 191, 2812]],
    ["promotions and checks", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w", "standard", { w: { king: 4, k: 7, q: 0 }, b: none }, [44, 1486]],
    ["Chess960", "bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w", "chess960", null, [21, 528, 12189]],
    ["Atomic", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w", "atomic", null, [20, 400, 8902]],
    ["Antichess", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w", "antichess", null, [20, 400, 8067]],
    ["Horde", "rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP w", "horde", null, [8, 128, 1274]],
    ["Racing Kings", "8/8/8/8/8/8/krbnNBRK/qrbnNBRQ w", "racingkings", null, [21, 421, 11264]],
  ]) {
    test(name, () => {
      const pos = position(fen, variant, castle ?? undefined);
      assert.deepEqual(want.map((_, i) => perft(pos, i + 1)), want);
    });
  }
});

describe("Classic chess", () => {
  test("a new game: white moves first, both clocks full; Chess960 keeps bishops apart and the king between the rooks", () => {
    const s = C.newGame({ dealer: 1, variant: "standard", clock: { minutes: 3, increment: 2 }, now: NOW });
    assert.equal(s.seat_of.w, 1);
    assert.equal(s.turn, 1);
    assert.deepEqual([s.clock.w, s.clock.b, s.clock.inc], [180000, 180000, 2000]);
    for (let i = 0; i < 30; i += 1) {
      const back = C.newGame({ variant: "chess960" }).board.slice(0, 8);
      const b = [...back].map((p, f) => (p === "B" ? f % 2 : null)).filter((x) => x != null);
      assert.deepEqual(b.sort(), [0, 1]);
      assert.ok(back.indexOf("R") < back.indexOf("K") && back.indexOf("K") < back.lastIndexOf("R"), back);
    }
  });

  test("fool's mate: checkmate wins; the move list reads in standard notation", () => {
    const s = play(game("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w"), "f2f3 e7e5 g2g4 d8h4");
    assert.deepEqual(s.moves, ["f3", "e5", "g4", "Qh4#"]);
    assert.deepEqual(s.result, { winner: "b", reason: "checkmate" });
    assert.deepEqual(C.scores(s), [0, 1]);
    throwsRule(() => move(s, "a2", "a3"), /over/);
  });

  test("illegal moves are refused: out of turn, into check, through check when castling", () => {
    const s = game("r3k2r/8/8/8/8/8/8/R3K2R w");
    throwsRule(() => C.act(s, 1, { type: "move", from: sq("a8"), to: sq("a7") }, { now: NOW }), /your move/);
    throwsRule(() => move(s, "e1", "e3"), /legal/);
    const castled = move(s, "e1", "g1");
    assert.equal(castled.moves.at(-1), "O-O");
    assert.equal(C.internal.boardText(C.internal.positionOf(castled).board).slice(5, 7), "RK");
    // A rook on f8 covers f1: no castling that way.
    throwsRule(() => move(game("5r1k/8/8/8/8/8/8/R3K2R w"), "e1", "g1"), /legal/);
  });

  test("stalemate, too little material, fifty moves and threefold repetition are draws", () => {
    const stale = move(game("7k/8/6Q1/8/8/8/8/K7 w"), "g6", "f7");
    assert.deepEqual(stale.result, { winner: null, reason: "stalemate" });
    assert.deepEqual(C.scores(stale), [0.5, 0.5]);
    const bare = move(game("8/8/8/3k4/3q4/8/3K4/8 w"), "d2", "e2");
    assert.equal(bare.phase, "play");
    const taken = move(game("8/8/8/3k4/8/8/3q4/3K4 w"), "d1", "d2");
    assert.deepEqual(taken.result, { winner: null, reason: "insufficient material" });
    const fifty = move({ ...game("7k/8/8/8/8/8/8/K6R w"), half: 99 }, "h1", "h2");
    assert.equal(fifty.result.reason, "fifty-move rule");
    // Shuffle the rook and king back and forth until a position comes round the third time.
    let repeated = game("7k/8/8/8/8/8/8/KR6 w");
    const cycle = "b1b2 h8g8 b2b1 g8h8".split(" ");
    for (let i = 0; i < 16 && repeated.phase !== "done"; i += 1) repeated = play(repeated, cycle[i % 4]);
    assert.equal(repeated.result.reason, "threefold repetition");
    assert.ok(repeated.moves.length <= 12);
  });

  test("promotion: the piece is chosen (queen if none is named)", () => {
    const s = game("7k/P7/8/8/8/8/8/K7 w");
    assert.equal(move(s, "a7", "a8").moves[0], "a8=Q+");
    assert.equal(move(s, "a7", "a8", { promo: "n" }).moves[0], "a8=N");
  });

  test("draw offers: made with a move, accepted on the reply or declined by moving", () => {
    const s = move(game("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w"), "e2", "e4", { offer: true });
    assert.equal(s.draw_offer, "w");
    assert.equal(move(s, "e7", "e5").draw_offer, null);
    const agreed = C.act(s, s.turn, { type: "accept" }, { now: NOW + 2000 });
    assert.deepEqual(agreed.result, { winner: null, reason: "agreement" });
    throwsRule(() => C.act(move(s, "e7", "e5"), 0, { type: "accept" }, { now: NOW }), /no draw offer/);
  });

  test("the clock: time comes off, the increment goes on; a fallen flag loses, or draws when the other side can't mate", () => {
    const s = game("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w");
    const moved = move(s, "e2", "e4", {}, NOW + 10000);
    assert.equal(moved.clock.w, 300000 - 10000 + 2000);
    assert.equal(moved.clock.last_at, NOW + 10000);
    assert.equal(C.turnMs(moved), 300000 + 400);
    const late = move(s, "e2", "e4", {}, NOW + 310000);
    assert.deepEqual(late.result, { winner: "b", reason: "time" });
    const flagged = C.act(s, s.turn, C.autoAction(s, s.turn), { now: NOW + 300000 });
    assert.deepEqual(flagged.result, { winner: "b", reason: "time" });
    // White's flag falls, but black's lone king could never mate: a draw.
    const loneKing = game("4k3/8/8/8/8/8/8/R3K3 w");
    assert.deepEqual(C.act(loneKing, loneKing.turn, { type: "flag" }, { now: NOW }).result, { winner: null, reason: "time" });
  });

  test("what a seat sees: its colour; legal moves only on its move (castling with the king's square, promotions once)", () => {
    const s = game("r3k2r/1P6/8/8/8/8/8/R3K2R w");
    const mine = C.seatView(s, 0);
    assert.equal(mine.my_color, "w");
    assert.ok(mine.legal.some((m) => m.castle === "k" && m.kto === "g1" && m.to === "h1"));
    assert.equal(mine.legal.filter((m) => m.from === "b7" && m.to === "b8").length, 1);
    assert.deepEqual(C.seatView(s, 1).legal, []);
    const pub = C.publicOf(s);
    assert.equal(pub.to_move, "w");
    assert.equal(pub.variant_name, "Classic");
  });
});

describe("Variants", () => {
  test("Three-check: the third check wins", () => {
    const s = { ...game("4k3/8/8/8/8/8/8/4KQ2 w", "threecheck"), checks: { w: 2, b: 0 } };
    const won = move(s, "f1", "f7");
    assert.deepEqual(won.checks, { w: 3, b: 0 });
    assert.deepEqual(won.result, { winner: "w", reason: "three checks" });
  });

  test("King of the Hill: a king on d4, e4, d5 or e5 wins", () => {
    const won = move(game("4k3/8/8/8/8/4K3/8/8 w", "kingofthehill"), "e3", "e4");
    assert.deepEqual(won.result, { winner: "w", reason: "king on the hill" });
  });

  test("Atomic: a capture explodes everything next to it but pawns; kings can't capture; blowing up the king wins", () => {
    throwsRule(() => move(game("4k3/8/8/8/8/8/4r3/4K3 w", "atomic"), "e1", "e2"), /legal/);
    const boom = move(game("3k4/3n4/8/8/8/8/8/3RK3 w", "atomic"), "d1", "d7");
    assert.deepEqual(boom.result, { winner: "w", reason: "explosion" });
    assert.ok(!boom.board.includes("k") && !boom.board.includes("n") && !boom.board.includes("R"));
    // The pawn next to the blast survives; the knight and the capturing rook go.
    const blast = move(game("k7/8/8/2pn4/8/8/8/K2R4 w", "atomic"), "d1", "d5");
    assert.ok(blast.board.includes("p") && !blast.board.includes("n") && !blast.board.includes("R"));
    assert.equal(blast.phase, "play");
  });

  test("Crazyhouse: captured pieces go to the pocket and drop back in; pawns not on the first or last rank", () => {
    const s = game("4k3/8/8/3p4/4P3/8/8/4K3 w", "crazyhouse");
    const took = move(s, "e4", "d5");
    assert.deepEqual(took.pockets.w, { q: 0, r: 0, b: 0, n: 0, p: 1 });
    const replied = move(took, "e8", "d8");
    const dropped = C.act(replied, 0, { type: "drop", piece: "p", to: sq("c6") }, { now: NOW + 2000 });
    assert.equal(dropped.moves.at(-1), "@c6");
    assert.equal(dropped.pockets.w.p, 0);
    throwsRule(() => C.act(replied, 0, { type: "drop", piece: "p", to: sq("a8") }, { now: NOW }), /dropped/);
    throwsRule(() => C.act(replied, 0, { type: "drop", piece: "n", to: sq("a3") }, { now: NOW }), /dropped/);
  });

  test("Antichess: captures are forced; the side that runs out of pieces wins", () => {
    const s = game("8/8/8/8/8/2p5/1P6/8 w", "antichess");
    throwsRule(() => move(s, "b2", "b4"), /legal/);
    const took = move(s, "b2", "c3");
    assert.deepEqual(took.result, { winner: "b", reason: "all pieces gone" });
  });

  test("Horde: white's pawns may double-step from the first rank; taking the last white piece wins for black", () => {
    const s = game("4k3/8/8/8/8/8/8/P7 w", "horde");
    assert.ok(C.seatView(s, 0).legal.some((m) => m.from === "a1" && m.to === "a3"));
    const last = game("4k3/8/8/8/8/8/1q6/P7 b", "horde");
    assert.deepEqual(move(last, "b2", "a1").result, { winner: "b", reason: "the horde is gone" });
  });

  test("Racing Kings: no checks; first king home wins, unless black reaches home on the very next move", () => {
    const s = game("8/1K6/8/8/8/8/k7/8 w", "racingkings");
    const home = move(s, "b7", "b8");
    assert.deepEqual(home.result, { winner: "w", reason: "king home first" });
    const close = game("8/1K5k/8/8/8/8/8/8 w", "racingkings");
    const race = move(close, "b7", "b8");
    assert.equal(race.race, true);
    assert.deepEqual(move(race, "h7", "h8").result, { winner: null, reason: "both kings home" });
    throwsRule(() => move(game("8/8/8/8/8/8/k7/2R1K3 w", "racingkings"), "c1", "a1"), /legal/);
  });
});

const lobby = async (key, token) => (await app.api("GET", `/board/${key}/lobby`, { token })).body.data;
const sit = async (key, name) => {
  const t0 = (await lobby(key, (await app.makeUser(10)).token)).tables.find((x) => x.name === name);
  assert.ok(t0, `${key} has a table ${name}`);
  const users = [await app.makeUser(1000), await app.makeUser(1000)];
  let id;
  for (const u of users) id = (await app.api("POST", `/board/${key}/join`, { token: u.token, body: { table: t0.id } })).body.data.id;
  await Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
  const m = await Match.findById(id).lean();
  return { id, table: t0, users: m.players.map((p) => users.find((u) => String(u.user._id) === String(p.user))) };
};
const sendMove = (key, id, user, body) => app.api("POST", `/board/${key}/match/${id}/move`, { token: user.token, body });
const balanced = async (users, done) => {
  let total = 0;
  for (const u of users) total += await app.balance(u.user._id);
  assert.equal(r2(total + done.fee), 2000);
};

describe("Chess tables", () => {
  test("every chess game has its tables with clocks; the lobby shows the time control", async () => {
    for (const key of ["chess", "chess960", "threecheck", "kingofthehill", "atomic", "crazyhouse", "antichess", "horde", "racingkings"]) {
      const data = await lobby(key, (await app.makeUser(10)).token);
      assert.ok(data.tables.length >= 3, key);
      assert.ok(data.tables.every((t) => t.seats === 2 && t.clock_minutes > 0 && t.clock_increment >= 0), key);
    }
  });

  test("a mate through the API: the winner takes the pool less the fee; the match carries both clocks", async () => {
    const { id, users } = await sit("chess", "Blitz 3+2 ₹20");
    const m0 = await Match.findById(id).lean();
    assert.equal(m0.clock_minutes, 3);
    const white = users[m0.cs.seat_of.w];
    const black = users[m0.cs.seat_of.b];
    const seen = (await app.api("GET", `/board/chess/match/${id}`, { token: white.token })).body.data;
    assert.equal(seen.my_color, "w");
    assert.equal(seen.legal.length, 20);
    for (const [u, from, to] of [[white, "f2", "f3"], [black, "e7", "e5"], [white, "g2", "g4"], [black, "d8", "h4"]]) {
      const res = await sendMove("chess", id, u, { type: "move", from, to });
      assert.equal(res.status, 200, JSON.stringify(res.body));
    }
    const done = await Match.findById(id).lean();
    assert.equal(done.status, "finished");
    const winner = done.players[done.cs.seat_of.b];
    assert.equal(winner.payout, 36);
    assert.equal(done.players[done.cs.seat_of.w].payout, 0);
    await balanced(users, done);
  });

  test("an agreed draw splits the pool; a wrong move is refused", async () => {
    const { id, users } = await sit("chess960", "Blitz 3+2 ₹20");
    const m0 = await Match.findById(id).lean();
    const white = users[m0.cs.seat_of.w];
    const black = users[m0.cs.seat_of.b];
    const bad = await sendMove("chess960", id, white, { type: "move", from: "a2", to: "a5" });
    assert.equal(bad.status, 400);
    const first = (await app.api("GET", `/board/chess960/match/${id}`, { token: white.token })).body.data.legal.find((m) => m.from === "a2");
    await sendMove("chess960", id, white, { type: "move", from: first.from, to: first.to, offer: true });
    await sendMove("chess960", id, black, { type: "accept" });
    const done = await Match.findById(id).lean();
    assert.equal(done.status, "finished");
    assert.deepEqual(done.players.map((p) => p.payout), [18, 18]);
    await balanced(users, done);
  });

  test("a clock that runs out loses on time; leaving mid-game hands the win to the other player", async () => {
    const { id, users } = await sit("atomic", "Blitz 3+2 ₹20");
    const m0 = await Match.findById(id).lean();
    await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
    await games.atomic.sweep();
    const flagged = await Match.findById(id).lean();
    assert.equal(flagged.status, "finished");
    assert.equal(flagged.cs.result.reason, "time");
    assert.equal(flagged.players[m0.cs.seat_of.b].payout, 36);
    await balanced(users, flagged);

    const second = await sit("crazyhouse", "Blitz 3+2 ₹20");
    await app.api("POST", `/board/crazyhouse/match/${second.id}/leave`, { token: second.users[0].token });
    const left = await Match.findById(second.id).lean();
    assert.equal(left.status, "finished");
    assert.equal(left.players[1].payout, 36);
    await balanced(second.users, left);
  });
});
