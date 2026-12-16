// Fury Stairs, Boom Basket, Rocket Dice, Dice, Hot Mines, Vortex, Goal
// Penalty and Battle Cricket: exact returns first (every bet and every
// way of playing returns exactly the RTP), then each through the API with
// the wallet checked to the paisa.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");
const { round2 } = require("../src/services/wallet.service");

let app;
let games;
let tables;
const RTP = 0.93;
const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const Play = () => app.model("games/arcade/play.model");

before(async () => {
  app = await startApp();
  games = require(path.join(ROOT, "src/modules/games/arcade/arcade.games")).ARCADE_GAMES;
  tables = require(path.join(ROOT, "src/modules/games/table/table.games"));
});
after(async () => app.stop());

describe("new games: exact maths", () => {
  test("towers: collecting after any row returns exactly the RTP", () => {
    for (const key of ["furystairs", "boombasket"]) {
      const g = games[key];
      for (const traps of Object.values(g.info(RTP).levels)) {
        let reach = 1;
        g.rows.forEach((n, i) => {
          reach *= (n - traps) / n;
          assert.ok(close(reach * g.multiplierAfter(traps, i + 1, RTP), RTP), `${key} ${traps} row ${i + 1}`);
        });
      }
      // Traps are placed per row, as many as the level says.
      const { state } = g.start({ level: Object.keys(g.info(RTP).levels).at(-1) });
      state.layout.forEach((row, i) => assert.equal(row.length, state.traps, `row ${i}`));
      assert.ok(g.start({ level: "nope" }).error);
    }
  });

  test("Rocket Dice and Dice: every number and side pays rtp / its chance", () => {
    const rd = games.rocketdice;
    for (const side of ["over", "under"]) {
      for (let n = 1; n <= 6; n += 1) {
        let wins = 0;
        for (let die = 1; die <= 6; die += 1) if (rd.settle({ number: n, side }, { die }, RTP).won) wins += 1;
        if (wins) assert.ok(close((wins / 6) * rd.maxMultiplier({ number: n, side }, RTP), RTP), `rocket ${side} ${n}`);
        else assert.ok(rd.validate({ number: n, side }).error);
      }
    }
    const d = games.dice;
    for (const side of ["over", "under"]) {
      for (const n of [2, 30, 50, 98]) {
        let wins = 0;
        for (let roll = 1; roll <= 100; roll += 1) if (d.settle({ number: n, side }, { roll }, RTP).won) wins += 1;
        assert.ok(close((wins / 100) * d.maxMultiplier({ number: n, side }, RTP), RTP), `dice ${side} ${n}`);
      }
    }
    assert.ok(close(d.maxMultiplier({ number: 30, side: "under" }, RTP), RTP / 0.29));
  });

  test("Vortex: every spin from every position returns exactly the RTP", () => {
    const v = games.vortex;
    for (let w = 0; w <= 3; w += 1) {
      for (let e = 0; e <= 5; e += 1) {
        for (let f = 0; f <= 7; f += 1) {
          const { pays, p, loss } = v.odds({ w, e, f }, RTP);
          // What a Skull takes off the bank counts against the spin.
          assert.ok(close(p.water * pays.water + p.earth * pays.earth + p.fire * pays.fire - p.skull * loss, RTP), `${w} ${e} ${f}`);
          assert.ok(close(Object.values(p).reduce((a, b) => a + b, 0), 1) && Object.values(p).every((x) => x > 0));
        }
      }
    }
    // The rules of each symbol.
    const s = { w: 3, e: 5, f: 7 };
    assert.deepEqual(v.spinFrom(s, RTP, "water"), { symbol: "water", state: s, bank: 0, now: 7.5, bonus: null });
    assert.equal(v.spinFrom(s, RTP, "earth").now, 21);
    const bonus = v.spinFrom(s, RTP, "fire");
    assert.ok([100, 200, 300, 400, 500].includes(bonus.now) && bonus.state.f === 0);
    const skull = v.spinFrom(s, RTP, "skull");
    assert.deepEqual(skull.state, { w: 2, e: 4, f: 6 });
    assert.equal(skull.bank, -(10.5 + 45 + 205), "the bank loses the three last sectors");
    assert.equal(v.spinFrom({ w: 1, e: 0, f: 2 }, RTP, "skull").bank, -(1.6 + 13));
    assert.deepEqual(v.spinFrom({ w: 0, e: 0, f: 0 }, RTP, "skull"), { symbol: "skull", state: { w: 0, e: 0, f: 0 }, bank: -0, now: 0, bonus: null });
    assert.equal(v.spinFrom({ w: 1, e: 0, f: 0 }, RTP, "water").bank, 5.0);
    assert.equal(v.spinFrom({ w: 0, e: 0, f: 2 }, RTP, "fire").bank, 28.5);
    assert.equal(v.spinFrom({ w: 0, e: 0, f: 0 }, RTP, "wind").bank, 0);
  });

  test("Goal Penalty and Battle Cricket: each bet pays rtp / its chance", () => {
    const g = tables.oddsFor("goalpenalty", RTP);
    for (const k of ["goal", "save", "out"]) assert.ok(close(g[k], RTP * 3));
    const c = tables.oddsFor("battlecricket", RTP);
    const chance = tables.TABLE_GAMES.battlecricket.CHANCE;
    assert.ok(close(Object.values(chance).reduce((a, b) => a + b, 0), 1));
    for (const k of Object.keys(chance)) assert.ok(close(chance[k] * c[k], RTP), k);
    assert.ok(c.w > c.r6 && c.r6 > c.r4 && c.r4 > c.r1);
  });
});

describe("new games through the API", () => {
  test("Fury Stairs and Boom Basket: climb, collect or fall", async () => {
    for (const [key, level] of [
      ["furystairs", "3"],
      ["boombasket", "medium"],
    ]) {
      const g = games[key];
      const { user, token } = await app.makeUser(10000);
      let r = await app.api("POST", `/arcade/${key}/start`, { token, body: { amount: 100, level } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      const row = await Play().findById(r.body.data._id).lean();
      // Two safe rows (the layout is known here), then collect.
      for (let i = 0; i < 2; i += 1) {
        const safe = Array.from({ length: g.rows[i] }, (_, t) => t).find((t) => !row.state.layout[i].includes(t));
        r = await app.api("POST", `/arcade/${key}/act`, { token, body: { step: i, tile: safe } });
        assert.equal(r.body.data.status, "active", JSON.stringify(r.body));
      }
      r = await app.api("POST", `/arcade/${key}/collect`, { token });
      const payout = round2(100 * g.multiplierAfter(row.state.traps, 2, RTP));
      assert.equal(r.body.data.payout, payout);
      assert.equal(await app.balance(user._id), round2(9900 + payout));
      // A trap loses.
      r = await app.api("POST", `/arcade/${key}/start`, { token, body: { amount: 100, level } });
      const row2 = await Play().findById(r.body.data._id).lean();
      r = await app.api("POST", `/arcade/${key}/act`, { token, body: { step: 0, tile: row2.state.layout[0][0] } });
      assert.equal(r.body.data.status, "lost");
      assert.deepEqual(r.body.data.layout, row2.state.layout, "the board is shown when it ends");
    }
  });

  test("Rocket Dice, Dice and Hot Mines in one click / step", async () => {
    const { user, token } = await app.makeUser(100000);
    let balance = 100000;
    for (const [key, body] of [
      ["rocketdice", (i) => ({ number: 2 + (i % 4), side: i % 2 ? "over" : "under" })],
      ["dice", (i) => ({ number: [30, 50, 75][i % 3], side: i % 2 ? "over" : "under" })],
    ]) {
      for (let i = 0; i < 12; i += 1) {
        const r = await app.api("POST", `/arcade/${key}/play`, { token, body: { amount: 20, ...body(i) } });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        const again = games[key].settle(games[key].validate(body(i)).params, r.body.data.draw, RTP);
        assert.equal(r.body.data.payout, round2(20 * again.multiplier));
        balance = round2(balance - 20 + r.body.data.payout);
      }
    }
    assert.equal((await app.api("POST", "/arcade/rocketdice/play", { token, body: { amount: 20, number: 6, side: "over" } })).status, 400);
    let r = await app.api("POST", "/arcade/hotmines/start", { token, body: { amount: 50, mines: 2 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const row = await Play().findById(r.body.data._id).lean();
    const safe = Array.from({ length: 25 }, (_, t) => t).find((t) => !row.state.layout.includes(t));
    await app.api("POST", "/arcade/hotmines/act", { token, body: { step: 0, tile: safe } });
    r = await app.api("POST", "/arcade/hotmines/collect", { token });
    assert.equal(r.body.data.payout, round2(50 * games.hotmines.multiplierAfter(2, 1, RTP)));
    balance = round2(balance - 50 + r.body.data.payout);
    assert.equal(await app.balance(user._id), balance);
  });

  test("Vortex: each spin is a stake, full circles pay at once, the bank at cash out", async () => {
    const { user, token } = await app.makeUser(10000);
    let r = await app.api("POST", "/arcade/vortex/start", { token, body: { amount: 10 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    let staked = 10;
    // Fill Water to its last sector, then spin with Water forced next: x7.5 at once.
    await Play().updateOne({ _id: r.body.data._id }, { $set: { "state.w": 3, "state.bank": 5 } });
    for (let i = 0; i < 6; i += 1) {
      r = await app.api("POST", "/arcade/vortex/act", { token, body: { step: i, spin: true } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      if (i > 0) staked += 10;
      assert.equal(r.body.data.amount, staked, "every spin after the first is a stake");
    }
    const d = r.body.data;
    const instant = round2(10 * d.paid_now);
    r = await app.api("POST", "/arcade/vortex/collect", { token });
    assert.equal(r.body.data.status, "collected");
    const bank = round2(10 * r.body.data.bank);
    assert.equal(await app.balance(user._id), round2(10000 - staked + instant + bank));
    assert.equal(r.body.data.payout, round2(bank + instant), "the game's total includes what was paid at once");
  });

  test("Goal Penalty and Battle Cricket: timed tables settled by the engine", async () => {
    const engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
    await engine.tick();
    await engine.tick();
    const { user, token } = await app.makeUser(1000);
    for (const [key, bet] of [
      ["goalpenalty", "save"],
      ["battlecricket", "r4"],
    ]) {
      const r = await app.api("POST", `/tables/${key}/bet`, { token, body: { key: bet, amount: 100 } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
    }
    const Round = app.model("games/table/round.model");
    let expected = 800;
    for (const [key, bet] of [
      ["goalpenalty", "save"],
      ["battlecricket", "r4"],
    ]) {
      const round = await Round.findOne({ game: key }).sort({ round_no: -1 }).lean();
      await Round.updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
      engine.refresh(key);
      await engine.tick();
      await engine.tick();
      const settled = await Round.findById(round._id).lean();
      if (settled.result.outcome === bet) expected += round2(100 * tables.oddsFor(key, RTP)[bet]);
    }
    assert.equal(await app.balance(user._id), round2(expected));
  });
});
