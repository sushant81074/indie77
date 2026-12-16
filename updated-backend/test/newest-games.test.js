// Twist, Fast Fielder, Lucky Digits, Spin Strike, Double Roll and Sugar
// Daddy: exact returns first, then each through the API with the wallet
// checked to the paisa.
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

before(async () => {
  app = await startApp();
  games = require(path.join(ROOT, "src/modules/games/arcade/arcade.games")).ARCADE_GAMES;
  tables = require(path.join(ROOT, "src/modules/games/table/table.games"));
});
after(async () => app.stop());

describe("newest games: exact maths", () => {
  test("Twist is Vortex in a new skin: the same odds from every position", () => {
    const { twist, vortex } = games;
    assert.equal(twist.kind, "steps");
    for (let w = 0; w <= 3; w += 1)
      for (let e = 0; e <= 5; e += 1)
        for (let f = 0; f <= 7; f += 1) {
          const { pays, p, loss } = twist.odds({ w, e, f }, RTP);
          const ev = p.water * pays.water + p.earth * pays.earth + p.fire * pays.fire - p.skull * loss;
          assert.ok(close(ev, RTP), `${w}/${e}/${f}`);
          assert.deepEqual(p, vortex.odds({ w, e, f }, RTP).p);
        }
  });

  test("Fast Fielder: Under and Over at any line return exactly the RTP", () => {
    const g = games.fastfielder;
    for (const line of [5, 12.3, 50, 77.7, 95]) {
      for (const side of ["under", "over"]) {
        const params = g.validate({ line, side }).params;
        let wins = 0;
        for (let i = 0; i < 10000; i += 1) if (g.settle(params, { hit: i / 100 }, RTP).won) wins += 1;
        assert.ok(close((wins / 10000) * g.maxMultiplier(params, RTP), RTP), `${side} ${line}`);
      }
    }
    assert.ok(close(g.maxMultiplier({ line: 50, side: "over" }, RTP), 1.86));
    assert.ok(g.validate({ line: 4.9, side: "under" }).error);
    assert.ok(g.validate({ line: 50.05, side: "under" }).error);
    assert.ok(g.validate({ line: 50, side: "middle" }).error);
  });

  test("Lucky Digits: High and Low at any payout return exactly the RTP", () => {
    const g = games.luckydigits;
    for (const payout of [1.01, 1.5, 2, 9.99, 37.5, 100]) {
      for (const side of ["high", "low"]) {
        const params = g.validate({ payout, side }).params;
        let wins = 0;
        for (let n = 0; n < g.SPAN; n += 1) if (g.settle(params, { number: n }, RTP).won) wins += 1;
        const pay = g.maxMultiplier(params, RTP);
        assert.ok(close((wins / g.SPAN) * pay, RTP), `${side} ${payout}`);
        assert.ok(Math.abs(pay - payout) / payout < 0.006, `pays about x${payout}`);
      }
    }
    // The original's example at 2.00: Lower than k / Higher than 99999-k.
    assert.equal(g.winners(2, RTP), 46500);
    assert.ok(g.validate({ payout: 1, side: "low" }).error);
    assert.ok(g.validate({ payout: 101, side: "high" }).error);
  });

  test("Spin Strike and Double Roll: 7/7/1 pockets, each colour pays rtp / its chance", () => {
    for (const [key, jackpot, a, b] of [
      ["spinstrike", "yellow", "blue", "green"],
      ["doubleroll", "green", "red", "black"],
    ]) {
      const g = tables.TABLE_GAMES[key];
      const odds = tables.oddsFor(key, RTP);
      assert.ok(close(odds[jackpot], RTP * 15));
      assert.ok(close(odds[a], (RTP * 15) / 7));
      assert.ok(close(odds[b], (RTP * 15) / 7));
      const count = { [jackpot]: 0, [a]: 0, [b]: 0 };
      for (let n = 0; n < 15; n += 1) count[g.colourOf(n)] += 1;
      assert.deepEqual(count, { [jackpot]: 1, [a]: 7, [b]: 7 });
      assert.equal(new Set(g.ORDER).size, 15);
    }
  });
});

describe("newest games through the API", () => {
  test("Fast Fielder and Lucky Digits in one click", async () => {
    const { user, token } = await app.makeUser(100000);
    let balance = 100000;
    for (const [key, body] of [
      ["fastfielder", (i) => ({ line: [25.5, 50, 80][i % 3], side: i % 2 ? "over" : "under" })],
      ["luckydigits", (i) => ({ payout: [1.5, 2, 5][i % 3], side: i % 2 ? "high" : "low" })],
    ]) {
      for (let i = 0; i < 12; i += 1) {
        const r = await app.api("POST", `/arcade/${key}/play`, { token, body: { amount: 20, ...body(i) } });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        const again = games[key].settle(games[key].validate(body(i)).params, r.body.data.draw, RTP);
        assert.equal(r.body.data.payout, round2(20 * again.multiplier));
        balance = round2(balance - 20 + r.body.data.payout);
      }
    }
    assert.equal(await app.balance(user._id), balance);
    assert.equal((await app.api("POST", "/arcade/fastfielder/play", { token, body: { amount: 20, line: 99, side: "over" } })).status, 400);
  });

  test("Twist plays like Vortex through the API", async () => {
    const { user, token } = await app.makeUser(1000);
    let r = await app.api("POST", "/arcade/twist/start", { token, body: { amount: 10 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    for (let i = 0; i < 3; i += 1) {
      r = await app.api("POST", "/arcade/twist/act", { token, body: { step: i, spin: true } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
    }
    const instant = round2(10 * r.body.data.paid_now);
    r = await app.api("POST", "/arcade/twist/collect", { token });
    const bank = round2(10 * (r.body.data.bank ?? 0));
    assert.equal(await app.balance(user._id), round2(1000 - 30 + instant + bank));
  });

  test("Spin Strike and Double Roll: timed tables settled by the engine", async () => {
    const engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
    await engine.tick();
    await engine.tick();
    const { user, token } = await app.makeUser(1000);
    const plan = [
      ["spinstrike", "yellow"],
      ["doubleroll", "red"],
    ];
    for (const [key, bet] of plan) {
      const r = await app.api("POST", `/tables/${key}/bet`, { token, body: { key: bet, amount: 100 } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
    }
    const Round = app.model("games/table/round.model");
    let expected = 800;
    for (const [key, bet] of plan) {
      const round = await Round.findOne({ game: key }).sort({ round_no: -1 }).lean();
      await Round.updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
      engine.refresh(key);
      await engine.tick();
      await engine.tick();
      const settled = await Round.findById(round._id).lean();
      assert.ok(settled.result.pocket >= 0 && settled.result.pocket <= 14);
      if (settled.result.colour === bet) expected += round2(100 * tables.oddsFor(key, RTP)[bet]);
    }
    assert.equal(await app.balance(user._id), round2(expected));
  });

  test("Sugar Daddy runs as a crash game with two bets", async () => {
    const { token } = await app.makeUser(1000);
    const state = await app.api("GET", "/crash/sugardaddy/state", { token });
    assert.equal(state.status, 200, JSON.stringify(state.body));
    assert.equal(state.body.data.config.name, "Sugar Daddy");
    assert.equal(state.body.data.config.mode, "cashout");
  });
});
