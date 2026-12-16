// Multiplayer Snakes & Ladders: matchmaking with paid seats, turns and their
// timers, leaving, the end of a match and its payouts, the game switch and
// the admin's tables, with every rupee accounted for.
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
let Table;

before(async () => {
  app = await startApp();
  admin = await app.makeAdmin();
  engine = require(path.join(ROOT, "src/modules/games/board/board.engine"));
  rules = require(path.join(ROOT, "src/modules/games/board/snakes.rules"));
  Match = app.model("games/board/match.model");
  Entry = app.model("games/board/entry.model");
  Table = app.model("games/board/table.model");
});
after(async () => app.stop());

const lobby = async (token) => (await app.api("GET", "/board/snakes/lobby", { token })).body.data;
const tableNamed = async (token, name) => (await lobby(token)).tables.find((t) => t.name === name);
const join = (token, table) => app.api("POST", "/board/snakes/join", { token, body: { table } });
const state = async (token, id) => (await app.api("GET", `/board/snakes/match/${id}`, { token })).body.data;
const roll = (token, id) => app.api("POST", `/board/snakes/match/${id}/roll`, { token });
const leave = (token, id) => app.api("POST", `/board/snakes/match/${id}/leave`, { token });
/** Skips the start countdown. */
const ready = (id) => Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
/** Makes the current turn's time run out, then runs the clock. */
const expireTurn = async (id) => {
  await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
  await engine.sweep();
};
/** Two players at a 2-seat table: the started match and both tokens. */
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

describe("rules", () => {
  test("a roll climbs ladders, slides down snakes, needs 100 exactly and stops at a third 6", () => {
    for (const [foot, top] of Object.entries(rules.LADDERS)) assert.ok(top > foot);
    for (const [head, tail] of Object.entries(rules.SNAKES)) assert.ok(tail < head);
    assert.deepEqual(rules.applyRoll(0, 3), { from: 0, to: 3, end: 22, via: "ladder", wasted: false, again: false, lost: false });
    assert.equal(rules.applyRoll(15, 2).end, 4);
    assert.equal(rules.applyRoll(97, 4).wasted, true);
    assert.equal(rules.applyRoll(96, 4).end, 100);
    assert.equal(rules.applyRoll(40, 6).again, true);
    assert.equal(rules.applyRoll(40, 6, 2).lost, true);
    assert.equal(rules.applyRoll(40, 6, 2).end, 40);
  });
});

describe("Snakes & Ladders Live", () => {
  test("the lobby lists the tables with their prizes: the pool less the platform's fee", async () => {
    const { token } = await app.makeUser(100);
    const data = await lobby(token);
    assert.ok(data.tables.length >= 6);
    const starter = data.tables.find((t) => t.name === "Starter");
    assert.deepEqual([starter.entry, starter.seats, starter.fee_pct], [10, 2, 10]);
    assert.deepEqual(starter.prizes, [18]);
    assert.deepEqual(data.tables.find((t) => t.name === "Top Two 100").prizes, [252, 108]);
    assert.equal(data.board.size, 100);
    assert.equal(data.current, null);
  });

  test("two players at a table are matched; the entries are taken and the match starts", async () => {
    const { a, b, id } = await pair();
    assert.equal(await app.balance(a.user._id), 990);
    assert.equal(await app.balance(b.user._id), 990);
    const view = await state(a.token, id);
    assert.equal(view.status, "playing");
    assert.equal(view.players.length, 2);
    assert.ok(view.players.every((p) => p.paid && p.pos === 0));
    assert.deepEqual(view.players.map((p) => p.color), ["red", "yellow"]);
    const seats = [view.my_seat, (await state(b.token, id)).my_seat].sort();
    assert.deepEqual(seats, [0, 1]);
    // Joining again only returns the same match.
    assert.equal((await join(a.token, view.table)).body.data.id, id);
    assert.equal(await app.balance(a.user._id), 990);
    assert.equal(await Entry.countDocuments({ match: id, status: "active" }), 2);
    // The lobby shows the player back to their match.
    assert.equal((await lobby(a.token)).current.id, id);
  });

  test("only the player whose turn it is rolls, and a turn is played once", async () => {
    const { players, id } = await pair();
    const m = await Match.findById(id).lean();
    const mover = tokenAt(players, m.turn, m);
    const other = tokenAt(players, 1 - m.turn, m);
    const refused = await roll(other, id);
    assert.equal(refused.status, 400);
    assert.match(refused.body.message, /your turn/);
    // Two taps at once: the turn counter lets one through (plus one more only if it rolled a 6).
    const [x, y] = await Promise.all([roll(mover, id), roll(mover, id)]);
    const ok = [x, y].filter((r) => r.status === 200);
    assert.ok(ok.length >= 1);
    const after = await Match.findById(id).lean();
    assert.equal(after.log.length, ok.length);
    assert.equal(after.turn_no, m.turn_no + ok.length);
    if (ok.length === 2) assert.equal(after.log[0].die, 6);
    const move = after.log[0];
    assert.deepEqual(rules.applyRoll(0, move.die, 0), { from: move.from, to: move.to, end: move.end, via: move.via, wasted: move.wasted, again: move.again, lost: move.lost });
  });

  test("a match played to 100 pays the winner the prize; the platform keeps the fee", async () => {
    const { a, b, players, id } = await pair("Classic 50");
    let view = await state(a.token, id);
    for (let i = 0; i < 2000 && view.status === "playing"; i += 1) {
      const m = await Match.findById(id).lean();
      const r = await roll(tokenAt(players, m.turn, m), id);
      assert.equal(r.status, 200, JSON.stringify(r.body));
      view = r.body.data;
    }
    assert.equal(view.status, "finished");
    assert.equal(view.reason, "finished");
    const done = await Match.findById(id).lean();
    const winner = done.players.find((p) => p.rank === 1);
    const loser = done.players.find((p) => p.rank === 2);
    assert.equal(winner.pos, 100);
    assert.equal(winner.payout, 90);
    assert.equal(loser.payout, 0);
    assert.deepEqual([done.pot, done.paid_out, done.fee], [100, 90, 10]);
    const balances = [await app.balance(a.user._id), await app.balance(b.user._id)].sort((x, y) => x - y);
    assert.deepEqual(balances, [950, 1040]);
    assert.deepEqual((await Entry.find({ match: id }).lean()).map((e) => e.status).sort(), ["lost", "won"]);
    assert.equal((await roll(a.token, id)).status, 400, "no rolls after the end");
  });

  test("when a turn runs out the server rolls; too many misses and the player is out, so the other wins", async () => {
    const { players, id } = await pair();
    let m = await Match.findById(id).lean();
    const sleeper = m.turn;
    for (let miss = 1; miss < m.max_missed; miss += 1) {
      await Match.updateOne({ _id: id }, { $set: { turn: sleeper, [`players.${sleeper}.sixes`]: 0 } });
      await expireTurn(id);
      m = await Match.findById(id).lean();
      assert.equal(m.players[sleeper].missed, miss);
      assert.equal(m.log.at(-1).auto, true);
    }
    await Match.updateOne({ _id: id }, { $set: { turn: sleeper } });
    await expireTurn(id);
    m = await Match.findById(id).lean();
    assert.equal(m.players[sleeper].state, "removed");
    assert.equal(m.status, "finished");
    assert.equal(m.reason, "last_player");
    assert.equal(m.players[1 - sleeper].rank, 1);
    assert.equal(m.players[1 - sleeper].payout, 18);
    // Rolling yourself resets the count.
    const fresh = await pair();
    let f = await Match.findById(fresh.id).lean();
    const seat = f.turn;
    await expireTurn(fresh.id);
    await Match.updateOne({ _id: fresh.id }, { $set: { turn: seat, [`players.${seat}.sixes`]: 0 } });
    assert.equal((await roll(tokenAt(fresh.players, seat, f), fresh.id)).status, 200);
    f = await Match.findById(fresh.id).lean();
    assert.equal(f.players[seat].missed, 0);
    void players;
  });

  test("leaving a match in play forfeits the entry; the one left wins", async () => {
    const { a, b, id } = await pair("Quick 25");
    const r = await leave(a.token, id);
    assert.equal(r.status, 200);
    assert.equal(r.body.data.status, "finished");
    assert.equal(await app.balance(a.user._id), 975);
    assert.equal(await app.balance(b.user._id), 1020);
    const m = await Match.findById(id).lean();
    assert.equal(m.players.find((p) => String(p.user) === String(a.user._id)).state, "left");
    assert.equal(m.fee, 5);
  });

  test("leaving before the start returns the entry; a match that doesn't fill is called off and refunded", async () => {
    const a = await app.makeUser(500);
    const b = await app.makeUser(500);
    const table = await tableNamed(a.token, "Family 10");
    const joined = await join(a.token, table.id);
    await join(b.token, table.id);
    assert.equal(joined.body.data.status, "waiting");
    assert.equal(await app.balance(a.user._id), 490);
    const left = await leave(a.token, joined.body.data.id);
    assert.equal(left.status, 200);
    assert.equal(await app.balance(a.user._id), 500);
    assert.equal((await Match.findById(joined.body.data.id).lean()).players.length, 1);
    // Nobody else comes: the wait runs out.
    await Match.updateOne({ _id: joined.body.data.id }, { $set: { wait_until: new Date(Date.now() - 1) } });
    await engine.sweep();
    const m = await Match.findById(joined.body.data.id).lean();
    assert.equal(m.status, "cancelled");
    assert.equal(m.reason, "not_filled");
    assert.equal(await app.balance(b.user._id), 500);
    assert.deepEqual((await Entry.find({ match: m._id }).lean()).map((e) => e.status), ["refunded", "refunded"]);
  });

  test("a player without the entry is refused and leaves no seat behind", async () => {
    const poor = await app.makeUser(5);
    const table = await tableNamed(poor.token, "Starter");
    const r = await join(poor.token, table.id);
    assert.equal(r.status, 400);
    assert.equal(r.body.code, "BALANCE");
    assert.equal(await Match.countDocuments({ "players.user": poor.user._id }), 0);
    assert.equal(await app.balance(poor.user._id), 5);
  });

  test("when time is up the furthest along wins, the first there on a tie", async () => {
    const { a, b, id } = await pair();
    const m = await Match.findById(id).lean();
    const early = new Date(Date.now() - 60000);
    const late = new Date(Date.now() - 30000);
    // Both on 64; seat 1 got there first.
    await Match.updateOne(
      { _id: id },
      { $set: { "players.0.pos": 64, "players.0.reached_at": late, "players.1.pos": 64, "players.1.reached_at": early, ends_at: new Date(Date.now() - 1) } },
    );
    await engine.sweep();
    const done = await Match.findById(id).lean();
    assert.equal(done.reason, "time");
    assert.equal(done.players[1].rank, 1);
    assert.equal(done.players[1].payout, 18);
    assert.equal(done.players[0].payout, 0);
    void a;
    void b;
    void m;
  });

  test("four seats, two prizes: places nobody can take add their share to the winner's", async () => {
    const users = await Promise.all([1, 2, 3, 4].map(() => app.makeUser(1000)));
    const table = await tableNamed(users[0].token, "Top Two 100");
    let id;
    for (const u of users) id = (await join(u.token, table.id)).body.data.id;
    await ready(id);
    assert.equal((await Match.findById(id).lean()).status, "playing");
    // One finishes first (place 1: 70%), then two leave and one is left racing (place 2: 30%).
    await Match.updateOne({ _id: id }, { $set: { "players.0.pos": 100, "players.0.state": "finished", "players.0.rank": 1 } });
    await leave(users[1].token, id);
    await leave(users[2].token, id);
    const done = await Match.findById(id).lean();
    assert.equal(done.status, "finished");
    assert.equal(done.reason, "last_player");
    assert.deepEqual(done.players.map((p) => p.payout), [252, 0, 0, 108]);
    assert.equal(done.fee, 40);
    // Nobody finished and three left: the last one takes the whole prize.
    const more = await Promise.all([1, 2, 3, 4].map(() => app.makeUser(1000)));
    let id2;
    for (const u of more) id2 = (await join(u.token, table.id)).body.data.id;
    await ready(id2);
    for (const u of more.slice(0, 3)) await leave(u.token, id2);
    const solo = await Match.findById(id2).lean();
    assert.deepEqual(solo.players.map((p) => p.payout), [0, 0, 0, 360]);
    assert.equal(await app.balance(more[3].user._id), 1260);
  });

  test("switching the game off calls off open matches with refunds and refuses new ones", async () => {
    const { a, b, id } = await pair();
    const waiting = await app.makeUser(100);
    const table = await tableNamed(waiting.token, "Pro 100");
    await join(waiting.token, table.id);
    const off = await app.api("PUT", "/game-switch/admin/snakesladderslive", { token: admin, body: { on: false, reason: "test" } });
    assert.equal(off.status, 200, JSON.stringify(off.body));
    assert.equal((await Match.findById(id).lean()).status, "cancelled");
    assert.equal(await app.balance(a.user._id), 1000);
    assert.equal(await app.balance(b.user._id), 1000);
    assert.equal(await app.balance(waiting.user._id), 100);
    const refused = await join(a.token, table.id);
    assert.equal(refused.body.code, "GAME_OFF");
    await app.api("PUT", "/game-switch/admin/snakesladderslive", { token: admin, body: { on: true } });
    assert.equal((await join(waiting.token, table.id)).status, 200);
  });

  test("the admin sets up tables, sees the matches with their fees, and can call one off", async () => {
    const tables = await app.api("GET", "/board/admin/snakes/tables", { token: admin });
    assert.equal(tables.status, 200);
    const bad = await app.api("POST", "/board/admin/snakes/tables", { token: admin, body: { name: "Bad", entry: 20, seats: 2, prizes: [0.5, 0.5] } });
    assert.equal(bad.status, 400);
    const made = await app.api("POST", "/board/admin/snakes/tables", { token: admin, body: { name: "Duel 1000", entry: 1000, seats: 2, fee_pct: 8 } });
    assert.equal(made.status, 200, JSON.stringify(made.body));
    assert.deepEqual(made.body.data.prizes, [1840]);
    const edited = await app.api("PUT", `/board/admin/snakes/tables/${made.body.data.id}`, { token: admin, body: { enabled: false } });
    assert.equal(edited.body.data.enabled, false);
    const u = await app.makeUser(5000);
    assert.equal((await join(u.token, made.body.data.id)).status, 400, "a closed table takes no players");

    const { a, id } = await pair();
    const list = await app.api("GET", "/board/admin/snakes/matches?status=live", { token: admin });
    assert.ok(list.body.data.some((m) => m.id === id));
    assert.ok(list.body.summary.finished >= 1);
    assert.ok(list.body.summary.fees > 0);
    const cancelled = await app.api("POST", `/board/admin/snakes/matches/${id}/cancel`, { token: admin });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.refunds.length, 2);
    assert.equal(await app.balance(a.user._id), 1000);
    const detail = await app.api("GET", `/board/admin/snakes/matches/${id}`, { token: admin });
    assert.equal(detail.body.data.status, "cancelled");
    assert.ok(Array.isArray(detail.body.data.log));
  });

  test("the player's history lists their matches", async () => {
    const { a, id } = await pair();
    await leave(a.token, id);
    const h = await app.api("GET", "/board/snakes/history", { token: a.token });
    assert.equal(h.status, 200);
    assert.equal(h.body.data[0].match, id);
    assert.equal(h.body.data[0].status, "lost");
  });

  test("every rupee is accounted for: players lose exactly the fees kept", async () => {
    const entries = await Entry.find({}).lean();
    const staked = entries.filter((e) => e.status !== "refunded").reduce((s, e) => s + e.amount, 0);
    const paid = entries.reduce((s, e) => s + e.payout, 0);
    const fees = (await Match.find({ status: "finished" }).lean()).reduce((s, m) => s + m.fee, 0);
    const open = entries.filter((e) => e.status === "active").reduce((s, e) => s + e.amount, 0);
    assert.ok(Math.abs(staked - paid - fees - open) < 1e-6, `${staked} - ${paid} - ${fees} - ${open}`);
    void Table;
  });
});
