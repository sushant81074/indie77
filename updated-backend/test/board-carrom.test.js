// Carrom: the physics (the opening layout, determinism, everything staying
// on the board, the striker's place), every rule on crafted shot results
// (another shot after your own coin, the other colour staying down, fouls
// and owed penalties, the queen pending / covered / back, the last-coin rule,
// the win); then games: shots through the API, timeouts, leaving, time up.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let physics;
let engine;
let Match;

before(async () => {
  app = await startApp();
  physics = require(path.join(ROOT, "src/modules/games/board/carrom.physics"));
  engine = require(path.join(ROOT, "src/modules/games/board/carrom.engine"));
  Match = app.model("games/board/match.model");
});
after(async () => app.stop());

/** A shot result: `down` ids fell (in order); `striker` fell. */
const sim = (pieces, down = [], striker = false) => ({
  pieces: pieces.map((p) => (down.includes(p.id) ? { ...p, pocketed: true } : p)),
  fallen: down.map((id) => ({ id, kind: pieces.find((p) => p.id === id).kind, t: 0.5 })),
  strikerDown: striker,
});
const base = () => ({ pieces: physics.startPieces(), queen: { state: "board", by: null }, due: [0, 0], shots: 0 });
const W = (cs) => cs.pieces.filter((p) => p.kind === "white").map((p) => p.id);
const B = (cs) => cs.pieces.filter((p) => p.kind === "black").map((p) => p.id);

describe("Carrom physics", () => {
  test("the opening: nine white, nine black, the queen in the centre, nothing overlapping", () => {
    const ps = physics.startPieces();
    assert.equal(ps.filter((p) => p.kind === "white").length, 9);
    assert.equal(ps.filter((p) => p.kind === "black").length, 9);
    const q = ps.find((p) => p.kind === "queen");
    assert.deepEqual([q.x, q.y], [37, 37]);
    for (let i = 0; i < ps.length; i += 1) for (let j = i + 1; j < ps.length; j += 1) assert.ok(Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y) >= physics.COIN_R * 2);
  });

  test("a shot is deterministic, stops, and leaves everything on the board; the striker can't sit on a coin", () => {
    const ps = physics.startPieces();
    const a = physics.simulate(ps, 0, { pos: 0.4, angle: 80, power: 1 });
    const b = physics.simulate(ps, 0, { pos: 0.4, angle: 80, power: 1 });
    assert.deepEqual(a.pieces, b.pieces);
    assert.ok(a.duration > 0.3 && a.duration < 10);
    for (const p of a.pieces) if (!p.pocketed) assert.ok(p.x >= 0 && p.x <= 74 && p.y >= 0 && p.y <= 74);
    const blocked = [{ id: "w", kind: "white", x: physics.BASE_MIN + 0.5 * (physics.BASE_MAX - physics.BASE_MIN), y: physics.BASE_Y }];
    assert.ok(physics.simulate(blocked, 0, { pos: 0.5, angle: 90, power: 0.5 }).error);
  });

  test("a coin in front of a pocket goes in when shot straight at it", () => {
    const lone = [{ id: "w1", kind: "white", x: 8, y: 8 }];
    let potted = false;
    for (let pos = 0; pos <= 0.3 && !potted; pos += 0.01) {
      const s = physics.placeStriker(lone, 0, pos);
      // Aim through the coin at the top-left pocket.
      const ang = (Math.atan2(s.y - 8, 8 - s.x) * 180) / Math.PI;
      potted = physics.simulate(lone, 0, { pos, angle: ang, power: 0.5 }).fallen.length === 1;
    }
    assert.ok(potted);
  });
});

describe("Carrom rules", () => {
  test("your own coin: shoot again; the other colour: it stays down and your turn ends", () => {
    let cs = base();
    let r = engine.applyShot(cs, 0, sim(cs.pieces, [W(cs)[0]]));
    assert.equal(r.again, true);
    r = engine.applyShot(cs, 0, sim(cs.pieces, [B(cs)[0]]));
    assert.equal(r.again, false);
    assert.equal(r.cs.pieces.find((p) => p.id === B(cs)[0]).pocketed, true);
  });

  test("a foul: the striker falls; your coins from the shot come back plus a penalty coin (owed if you have none)", () => {
    let cs = base();
    // Owed: nothing pocketed yet.
    let r = engine.applyShot(cs, 0, sim(cs.pieces, [], true));
    assert.deepEqual(r.cs.due, [1, 0]);
    assert.equal(r.again, false);
    // Paid with the next white that falls.
    const w = W(cs);
    r = engine.applyShot(r.cs, 0, sim(r.cs.pieces, [w[0]]));
    assert.equal(r.cs.pieces.find((p) => p.id === w[0]).pocketed, false, "the owed coin goes back");
    assert.deepEqual(r.cs.due, [0, 0]);
    // With coins down: the shot's own coin back and one penalty coin.
    cs = base();
    cs.pieces = cs.pieces.map((p) => (p.id === w[1] || p.id === w[2] ? { ...p, pocketed: true } : p));
    r = engine.applyShot(cs, 0, sim(cs.pieces, [w[3]], true));
    const down = r.cs.pieces.filter((p) => p.kind === "white" && p.pocketed).length;
    assert.equal(down, 1, "w3 back, one of w1/w2 back");
  });

  test("the queen: alone she waits for a cover; covered next shot, or back to the centre; with your coin she's covered at once", () => {
    let cs = base();
    let r = engine.applyShot(cs, 0, sim(cs.pieces, ["Q"]));
    assert.deepEqual(r.cs.queen, { state: "pending", by: 0 });
    assert.equal(r.again, true);
    const covered = engine.applyShot(r.cs, 0, sim(r.cs.pieces, [W(cs)[0]]));
    assert.deepEqual(covered.cs.queen, { state: "covered", by: 0 });
    const missed = engine.applyShot(r.cs, 0, sim(r.cs.pieces, []));
    assert.deepEqual(missed.cs.queen, { state: "board", by: null });
    assert.equal(missed.cs.pieces.find((p) => p.id === "Q").pocketed, false);
    const together = engine.applyShot(cs, 1, sim(cs.pieces, ["Q", B(cs)[0]]));
    assert.deepEqual(together.cs.queen, { state: "covered", by: 1 });
  });

  test("no finishing before the queen is covered; with her covered, the last coin wins", () => {
    const cs = base();
    const w = W(cs);
    cs.pieces = cs.pieces.map((p) => (w.slice(0, 8).includes(p.id) ? { ...p, pocketed: true } : p));
    let r = engine.applyShot(cs, 0, sim(cs.pieces, [w[8]]));
    assert.equal(r.cs.pieces.find((p) => p.id === w[8]).pocketed, false, "the last white comes back");
    assert.equal(r.winner, null);
    assert.equal(r.again, false);
    cs.queen = { state: "covered", by: 1 };
    r = engine.applyShot(cs, 0, sim(cs.pieces, [w[8]]));
    assert.equal(r.winner, 0);
  });
});

const lobby = async (token) => (await app.api("GET", "/board/carrom/lobby", { token })).body.data;
const duel = async (name = "Duel 10") => {
  const a = await app.makeUser(1000);
  const b = await app.makeUser(1000);
  const t = (await lobby(a.token)).tables.find((x) => x.name === name);
  await app.api("POST", "/board/carrom/join", { token: a.token, body: { table: t.id } });
  const res = await app.api("POST", "/board/carrom/join", { token: b.token, body: { table: t.id } });
  const id = res.body.data.id;
  await Match.updateOne({ _id: id }, { $set: { started_at: new Date(Date.now() - 10000) } });
  const m = await Match.findById(id).lean();
  assert.equal(m.status, "playing");
  return { id, users: m.players.map((p) => [a, b].find((u) => String(u.user._id) === String(p.user))) };
};
const move = (token, id, body) => app.api("POST", `/board/carrom/match/${id}/move`, { token, body });

describe("Carrom games", () => {
  test("shots through the API: only the player to shoot; the replay frames go to both; turns pass", async () => {
    const { id, users } = await duel();
    assert.match((await move(users[1].token, id, { pos: 0.5, angle: 90, power: 0.8 })).body.message, /isn't your turn/);
    assert.match((await move(users[0].token, id, { pos: 2, angle: 90, power: 0.8 })).body.message, /Aim the striker/);
    const r = await move(users[0].token, id, { pos: 0.5, angle: 90, power: 0.9 });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const view = (await app.api("GET", `/board/carrom/match/${id}`, { token: users[1].token })).body.data;
    assert.equal(view.last_shot.no, 1);
    assert.ok(view.last_shot.frames.length > 5);
    const m = await Match.findById(id).lean();
    const mine = (m.cs.last_shot.fallen ?? []).some((f) => f.kind === "white" || f.kind === "queen") && !m.cs.last_shot.striker_down;
    assert.equal(m.turn, mine ? 0 : 1);
  });

  test("a timed-out turn is played gently and counts; three and you lose; leaving loses: the other wins the pool", async () => {
    let { id, users } = await duel();
    for (let k = 0; k < 8; k += 1) {
      const m = await Match.findById(id).lean();
      if (m.status !== "playing") break;
      await Match.updateOne({ _id: id }, { $set: { turn_ends_at: new Date(Date.now() - 1) } });
      await engine.sweep();
    }
    let m = await Match.findById(id).lean();
    assert.equal(m.status, "finished");
    const loser = m.players.findIndex((p) => p.state === "removed");
    assert.ok(loser >= 0);
    assert.equal(m.players[1 - loser].payout, 18);
    ({ id, users } = await duel());
    await app.api("POST", `/board/carrom/match/${id}/leave`, { token: users[1].token });
    m = await Match.findById(id).lean();
    assert.equal(m.status, "finished");
    assert.equal(m.players[0].payout, 18);
    assert.equal(await app.balance(users[0].user._id), 1008);
  });

  test("time up: more coins pocketed wins (a covered queen counts 3); level players share", async () => {
    const { id } = await duel("Duel 50");
    const m = await Match.findById(id).lean();
    const cs = m.cs;
    const w = cs.pieces.filter((p) => p.kind === "white").slice(0, 3).map((p) => p.id);
    const b = cs.pieces.filter((p) => p.kind === "black").slice(0, 5).map((p) => p.id);
    const pieces = cs.pieces.map((p) => (w.includes(p.id) || b.includes(p.id) || p.id === "Q" ? { ...p, pocketed: true } : p));
    // White 3 + covered queen 3 = 6 v black 5.
    const players = m.players.map((p) => ({ ...p }));
    const out = engine.outcome({ ...m, cs: { ...cs, pieces, queen: { state: "covered", by: 0 } } }, players);
    assert.deepEqual(players.map((p) => p.payout), [90, 0]);
    assert.equal(out.fee, 10);
    const level = m.players.map((p) => ({ ...p }));
    engine.outcome({ ...m, cs: { ...cs, pieces: cs.pieces.map((p) => (w.includes(p.id) || b.slice(0, 3).includes(p.id) ? { ...p, pocketed: true } : p)) } }, level);
    assert.deepEqual(level.map((p) => p.payout), [45, 45]);
  });
});
