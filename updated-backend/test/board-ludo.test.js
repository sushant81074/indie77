// Multiplayer Ludo: the rules (coming out on a six, captures, safe squares,
// the exact roll home), the two-step turn (roll, then pick a token), timers,
// the end of a match and its payouts, the game switch and the admin's tables.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let admin;
let engine;
let rules;
let Match;
let Entry;

before(async () => {
  app = await startApp();
  admin = await app.makeAdmin();
  engine = require(path.join(ROOT, "src/modules/games/board/ludo.engine"));
  rules = require(path.join(ROOT, "src/modules/games/board/ludo.rules"));
  Match = app.model("games/board/match.model");
  Entry = app.model("games/board/entry.model");
});
after(async () => app.stop());

const lobby = async (token) => (await app.api("GET", "/board/ludo/lobby", { token })).body.data;
const tableNamed = async (token, name) => (await lobby(token)).tables.find((t) => t.name === name);
const join = (token, table) => app.api("POST", "/board/ludo/join", { token, body: { table } });
const state = async (token, id) => (await app.api("GET", `/board/ludo/match/${id}`, { token })).body.data;
const roll = (token, id) => app.api("POST", `/board/ludo/match/${id}/roll`, { token });
const move = (token, id, piece) => app.api("POST", `/board/ludo/match/${id}/move`, { token, body: { token: piece } });
const leave = (token, id) => app.api("POST", `/board/ludo/match/${id}/leave`, { token });
const ready = (id) => Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
const expireTurn = async (id) => {
  await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
  await engine.sweep();
};
const pair = async (name = "Starter", balance = 1000) => {
  const a = await app.makeUser(balance);
  const b = await app.makeUser(balance);
  const table = await tableNamed(a.token, name);
  const first = await join(a.token, table.id);
  const second = await join(b.token, table.id);
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.equal(second.body.data.id, first.body.data.id);
  await ready(first.body.data.id);
  return { a, b, table, id: first.body.data.id, players: [a, b] };
};
const tokenAt = (players, seat, match) => players.find((p) => String(p.user._id) === String(match.players[seat].user)).token;
/** Puts the match at the player in `seat` to move with `die`, tokens as given. */
const setUp = (id, set) => Match.updateOne({ _id: id }, { $set: set });

describe("Ludo rules", () => {
  test("a six brings a token out; tokens move round the track and up their home column, home on the exact roll", () => {
    assert.deepEqual(rules.movesOf([0, 0, 0, 0], 3), []);
    assert.deepEqual(rules.movesOf([0, 0, 0, 0], 6).map((m) => m.to), [1, 1, 1, 1]);
    assert.equal(rules.distinctMoves(rules.movesOf([0, 0, 0, 0], 6)).length, 1);
    assert.deepEqual(rules.movesOf([5, 0, 54, 57], 4), [{ token: 0, from: 5, to: 9 }]);
    assert.deepEqual(rules.movesOf([5, 0, 54, 57], 3).map((m) => m.to), [8, 57]);
    // Each colour starts a quarter of the way round from the last.
    assert.equal(rules.squareOf("red", 1), 0);
    assert.equal(rules.squareOf("green", 1), 13);
    assert.equal(rules.squareOf("yellow", 1), 26);
    assert.equal(rules.squareOf("blue", 51), 37);
    assert.equal(rules.squareOf("red", 52), null);
  });

  test("landing on a rival sends it home, except on a safe square; the server's pick prefers a capture", () => {
    const players = [
      { color: "red", state: "active", tokens: [7, 8, 0, 0] },
      // Yellow's 36 is the red track's square 9; its 35 is square 8, a star.
      { color: "yellow", state: "active", tokens: [36, 35, 0, 0] },
    ];
    assert.deepEqual(rules.capturesOf(players, 0, 10), [{ seat: 1, token: 0, from: 36 }]);
    assert.deepEqual(rules.capturesOf(players, 0, 9), []);
    const { players: after, captured } = rules.applyMove(players, 0, { token: 0, from: 7, to: 10 });
    assert.equal(captured.length, 1);
    assert.deepEqual(after[1].tokens, [0, 35, 0, 0]);
    assert.equal(after[0].score, 18);
    assert.deepEqual(rules.bestMove(players, 0, rules.movesOf(players[0].tokens, 2)), { token: 1, from: 8, to: 10 });
  });
});

describe("Ludo Live", () => {
  test("the lobby lists Ludo's own tables with prizes and tokens", async () => {
    const { token } = await app.makeUser(100);
    const data = await lobby(token);
    const quick = data.tables.find((t) => t.name === "Quick 25");
    assert.deepEqual([quick.entry, quick.seats, quick.tokens, quick.prizes[0]], [25, 2, 2, 45]);
    assert.equal(data.tables.find((t) => t.name === "Starter").tokens, 4);
    assert.equal(data.board.home, 57);
    assert.equal(data.board.safe.length, 8);
    // Snakes & Ladders keeps its own tables.
    const snakes = (await app.api("GET", "/board/snakes/lobby", { token })).body.data;
    assert.ok(snakes.tables.every((t) => t.tokens === undefined));
    assert.ok(!snakes.tables.some((t) => t.id === quick.id));
  });

  test("a matched pair starts with every token in its yard, red against yellow", async () => {
    const { a, id } = await pair();
    const view = await state(a.token, id);
    assert.equal(view.status, "playing");
    assert.equal(view.phase, "roll");
    assert.deepEqual(view.players.map((p) => p.color), ["red", "yellow"]);
    assert.ok(view.players.every((p) => p.tokens.join() === "0,0,0,0"));
    assert.equal(await app.balance(a.user._id), 990);
  });

  test("with a choice the player picks the token; only movable tokens, only after rolling", async () => {
    const { players, id } = await pair();
    const m = await Match.findById(id).lean();
    const seat = m.turn;
    const me = tokenAt(players, seat, m);
    const other = tokenAt(players, 1 - seat, m);
    assert.match((await move(me, id, 0)).body.message, /Roll/);
    await setUp(id, { phase: "move", die: 3, [`players.${seat}.tokens`]: [10, 20, 0, 0] });
    assert.match((await roll(me, id)).body.message, /Move a token/);
    assert.match((await move(other, id, 0)).body.message, /your turn/);
    assert.equal((await move(me, id, 2)).status, 400, "a token in the yard can't move on a 3");
    const r = await move(me, id, 1);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const after = await Match.findById(id).lean();
    assert.deepEqual(after.players[seat].tokens, [10, 23, 0, 0]);
    assert.equal(after.players[seat].score, 33);
    assert.equal(after.turn, 1 - seat);
    assert.equal(after.phase, "roll");
    assert.deepEqual([after.last.token, after.last.from, after.last.to, after.last.rolled], [1, 20, 23, false]);
  });

  test("a capture sends the rival home and earns another roll; a safe square protects", async () => {
    const { players, id } = await pair();
    const m = await Match.findById(id).lean();
    // Seat 0 is red, seat 1 yellow.
    await setUp(id, { turn: 0, phase: "move", die: 3, "players.0.tokens": [7, 6, 0, 0], "players.1.tokens": [36, 35, 0, 0] });
    const red = tokenAt(players, 0, m);
    assert.equal((await move(red, id, 0)).status, 200);
    let after = await Match.findById(id).lean();
    assert.deepEqual(after.players[1].tokens, [0, 35, 0, 0]);
    assert.equal(after.last.captured.length, 1);
    assert.equal(after.turn, 0, "a capture rolls again");
    // Yellow's 35 sits on a star: red landing there takes nothing.
    await setUp(id, { phase: "move", die: 3 });
    assert.equal((await move(red, id, 1)).status, 200);
    after = await Match.findById(id).lean();
    assert.deepEqual(after.players[1].tokens, [0, 35, 0, 0]);
    assert.equal(after.turn, 1);
  });

  test("getting a token home rolls again; getting them all home wins the prize", async () => {
    const { a, b, players, id } = await pair("Quick 25");
    const m = await Match.findById(id).lean();
    await setUp(id, { turn: 0, phase: "move", die: 2, "players.0.tokens": [55, 54] });
    const red = tokenAt(players, 0, m);
    assert.equal((await move(red, id, 0)).status, 200);
    let after = await Match.findById(id).lean();
    assert.equal(after.last.home, true);
    assert.equal(after.turn, 0);
    await setUp(id, { phase: "move", die: 3 });
    const won = await move(red, id, 1);
    assert.equal(won.body.data.status, "finished");
    after = await Match.findById(id).lean();
    assert.equal(after.players[0].rank, 1);
    assert.deepEqual([after.pot, after.paid_out, after.fee], [50, 45, 5]);
    const balances = [await app.balance(a.user._id), await app.balance(b.user._id)].sort((x, y) => x - y);
    assert.deepEqual(balances, [975, 1020]);
  });

  test("a whole match played out by rolling and picking ends with one winner paid", async () => {
    const { a, players, id } = await pair("Quick 25");
    let view = await state(a.token, id);
    for (let i = 0; i < 4000 && view.status === "playing"; i += 1) {
      const m = await Match.findById(id).lean();
      const who = tokenAt(players, m.turn, m);
      const r = m.phase === "move" ? await move(who, id, m.last.choose[i % m.last.choose.length]) : await roll(who, id);
      assert.equal(r.status, 200, JSON.stringify(r.body));
      view = r.body.data;
      assert.ok(view.players.every((p) => p.tokens.every((t) => t >= 0 && t <= 57)));
    }
    assert.equal(view.status, "finished");
    const done = await Match.findById(id).lean();
    const winner = done.players.find((p) => p.rank === 1);
    assert.deepEqual(winner.tokens, [57, 57]);
    assert.equal(winner.payout, 45);
    assert.ok(done.log.length > 10);
  });

  test("when time runs out the server plays for the player; too many misses and they are out", async () => {
    const { players, id } = await pair();
    let m = await Match.findById(id).lean();
    const sleeper = m.turn;
    // Waiting to pick: the server moves for them.
    await setUp(id, { phase: "move", die: 4, [`players.${sleeper}.tokens`]: [11, 30, 0, 0] });
    await expireTurn(id);
    m = await Match.findById(id).lean();
    assert.equal(m.players[sleeper].missed, 1);
    assert.equal(m.last.auto, true);
    assert.deepEqual(m.players[sleeper].tokens, [11, 34, 0, 0], "the furthest token moves");
    // Waiting to roll: the server rolls (and moves) for them.
    await setUp(id, { turn: sleeper, phase: "roll", [`players.${sleeper}.sixes`]: 0 });
    await expireTurn(id);
    m = await Match.findById(id).lean();
    assert.equal(m.players[sleeper].missed, 2);
    await setUp(id, { turn: sleeper, phase: "roll" });
    await expireTurn(id);
    m = await Match.findById(id).lean();
    assert.equal(m.players[sleeper].state, "removed");
    assert.equal(m.status, "finished");
    assert.equal(m.players[1 - sleeper].payout, 18);
    void players;
  });

  test("when time is up the furthest along wins, the first there on a tie", async () => {
    const { id } = await pair();
    await setUp(id, {
      "players.0.tokens": [40, 12, 0, 0],
      "players.0.score": 52,
      "players.0.reached_at": new Date(Date.now() - 30000),
      "players.1.tokens": [52, 0, 0, 0],
      "players.1.score": 52,
      "players.1.reached_at": new Date(Date.now() - 60000),
      ends_at: new Date(Date.now() - 1),
    });
    await engine.sweep();
    const done = await Match.findById(id).lean();
    assert.equal(done.reason, "time");
    assert.deepEqual(done.players.map((p) => p.payout), [0, 18]);
  });

  test("leaving forfeits; before the start the entry comes back", async () => {
    const { a, b, id } = await pair();
    await leave(a.token, id);
    assert.equal(await app.balance(a.user._id), 990);
    assert.equal(await app.balance(b.user._id), 1008);
    const c = await app.makeUser(100);
    const family = await tableNamed(c.token, "Family 10");
    const waiting = await join(c.token, family.id);
    assert.equal(waiting.body.data.status, "waiting");
    await leave(c.token, waiting.body.data.id);
    assert.equal(await app.balance(c.user._id), 100);
  });

  test("switching Ludo off refunds its open matches and leaves Snakes & Ladders alone", async () => {
    const { a, id } = await pair();
    const off = await app.api("PUT", "/game-switch/admin/ludolive", { token: admin, body: { on: false, reason: "test" } });
    assert.equal(off.status, 200, JSON.stringify(off.body));
    assert.equal((await Match.findById(id).lean()).status, "cancelled");
    assert.equal(await app.balance(a.user._id), 1000);
    const table = await tableNamed(a.token, "Starter");
    assert.equal((await join(a.token, table.id)).body.code, "GAME_OFF");
    const snakes = (await app.api("GET", "/board/snakes/lobby", { token: a.token })).body.data.tables[0];
    assert.equal((await app.api("POST", "/board/snakes/join", { token: a.token, body: { table: snakes.id } })).status, 200);
    await app.api("PUT", "/game-switch/admin/ludolive", { token: admin, body: { on: true } });
  });

  test("the admin sets the tokens per table and sees each player's tokens", async () => {
    const bad = await app.api("POST", "/board/admin/ludo/tables", { token: admin, body: { name: "Bad", entry: 20, seats: 2, tokens: 6 } });
    assert.equal(bad.status, 400);
    const made = await app.api("POST", "/board/admin/ludo/tables", { token: admin, body: { name: "Solo token", entry: 20, seats: 2, tokens: 1 } });
    assert.equal(made.status, 200, JSON.stringify(made.body));
    assert.equal(made.body.data.tokens, 1);
    const { id } = await pair("Solo token");
    const detail = await app.api("GET", `/board/admin/ludo/matches/${id}`, { token: admin });
    assert.deepEqual(detail.body.data.players[0].tokens, [0]);
    assert.ok(detail.body.data.players[0].mobile);
    const list = await app.api("GET", "/board/admin/ludo/matches", { token: admin });
    assert.ok(list.body.data.every((m) => m.game === "ludo"));
    assert.ok(list.body.summary.fees > 0);
  });

  test("every rupee is accounted for", async () => {
    const entries = await Entry.find({}).lean();
    const staked = entries.filter((e) => e.status !== "refunded").reduce((s, e) => s + e.amount, 0);
    const paid = entries.reduce((s, e) => s + e.payout, 0);
    const fees = (await Match.find({ status: "finished" }).lean()).reduce((s, m) => s + m.fee, 0);
    const open = entries.filter((e) => e.status === "active").reduce((s, e) => s + e.amount, 0);
    assert.ok(Math.abs(staked - paid - fees - open) < 1e-6, `${staked} - ${paid} - ${fees} - ${open}`);
  });
});
