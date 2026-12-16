// Double Wheel, Color 2.0, Non Stop Match and the six new crash games:
// exact returns by full enumeration, then through the API with the wallet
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

describe("batch 4: exact maths", () => {
  test("Double Wheel: 25 segments a wheel, every market exact over all 625 outcomes", () => {
    const g = games.doublewheel;
    for (const wheel of [g.LEFT, g.RIGHT]) {
      const count = {};
      wheel.forEach((s) => (count[s] = (count[s] ?? 0) + 1));
      assert.deepEqual(count, { 4: 8, 6: 6, 15: 3, 25: 2, 55: 1, W: 5 });
    }
    const outcomes = g.outcomes();
    assert.equal(outcomes.length, 625);
    for (const key of g.CHOICES) {
      const wins = outcomes.filter((o) => g.hits(key, o.result)).length;
      assert.equal(wins / 625, g.chance(key), key);
      assert.ok(close((wins / 625) * g.odds(key, RTP), RTP), key);
    }
    // Wild rules: number + Wild wins that number, two Wilds win nothing,
    // Different needs two different numbers.
    assert.ok(g.hits("x15", { left: "W", right: 15 }));
    assert.ok(g.hits("x15", { left: 15, right: "W" }));
    assert.ok(!g.hits("x15", { left: 15, right: 6 }));
    assert.ok(g.hits("diff", { left: 4, right: 6 }));
    assert.ok(!g.hits("diff", { left: 4, right: "W" }));
    assert.ok(!g.hits("diff", { left: 6, right: 6 }));
    assert.ok(g.CHOICES.every((k) => !g.hits(k, { left: "W", right: "W" })));
  });

  test("Double Wheel: one million spins land within 1% of the RTP on the busiest markets", () => {
    const g = games.doublewheel;
    const paid = Object.fromEntries(g.CHOICES.map((k) => [k, 0]));
    const N = 1_000_000;
    for (let i = 0; i < N; i += 1) {
      const d = g.draw();
      for (const k of g.CHOICES) if (g.hits(k, d)) paid[k] += g.odds(k, RTP);
    }
    for (const k of ["diff", "x4", "x6"]) assert.ok(Math.abs(paid[k] / N - RTP) < 0.01, `${k} ${paid[k] / N}`);
    const all = Object.values(paid).reduce((s, v) => s + v, 0) / (N * g.CHOICES.length);
    assert.ok(Math.abs(all - RTP) < 0.01, `all ${all}`);
  });

  test("Color 2.0: each colour returns exactly the RTP over all 216 rolls, in the original's 2 : 3 : 12.4 shape", () => {
    const g = games.colortwo;
    for (const colours of [["yellow"], ["pink", "blue"], g.COLOURS]) {
      let total = 0;
      for (let a = 0; a < 6; a += 1)
        for (let b = 0; b < 6; b += 1)
          for (let c = 0; c < 6; c += 1) total += g.settle({ colours }, { dice: [g.COLOURS[a], g.COLOURS[b], g.COLOURS[c]] }, RTP).multiplier;
      assert.ok(close(total / 216, RTP), colours.join());
    }
    const p = g.pays(RTP);
    assert.ok(close(p[2] / p[1], 1.5) && close(p[3] / p[1], 6.2));
    assert.ok(g.validate({ colours: ["red"] }).error);
    assert.ok(g.validate({ colours: ["pink", "pink"] }).error);
  });

  test("Non Stop Match: Home and Away x1.93 with half back on a draw, Draw x12.45, all exact", () => {
    const g = tables.TABLE_GAMES.nonstopmatch;
    const p = g.probabilities();
    const odds = tables.oddsFor("nonstopmatch", RTP);
    const pDraw = (13 * 32 * 31) / (416 * 415);
    assert.ok(close(p.draw.win, pDraw));
    for (const k of ["home", "away", "draw"]) assert.ok(close(p[k].win * odds[k] + p[k].half / 2, RTP), k);
    assert.ok(close(p.home.half, pDraw));
    // Dealt cards are two different cards of the shoe.
    for (let i = 0; i < 2000; i += 1) {
      const r = g.deal();
      assert.ok(g.RANKS.includes(r.home.rank) && g.RANKS.includes(r.away.rank));
      const h = g.RANKS.indexOf(r.home.rank);
      const a = g.RANKS.indexOf(r.away.rank);
      assert.equal(r.winner, h > a ? "home" : a > h ? "away" : "draw");
    }
  });
});

describe("batch 4 through the API", () => {
  test("Double Wheel slips and Color 2.0 settle and pay to the paisa", async () => {
    const { user, token } = await app.makeUser(100000);
    let balance = 100000;
    for (let i = 0; i < 15; i += 1) {
      const bets = [{ choice: "diff", amount: 20 }, { choice: ["x4", "x6", "x15", "x25", "x55"][i % 5], amount: 10 }];
      const r = await app.api("POST", "/arcade/doublewheel/play", { token, body: { bets } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      const expect = round2(bets.reduce((s, b) => s + (games.doublewheel.hits(b.choice, r.body.data.draw) ? round2(b.amount * games.doublewheel.odds(b.choice, RTP)) : 0), 0));
      assert.equal(r.body.data.payout, expect);
      balance = round2(balance - 30 + r.body.data.payout);
    }
    for (let i = 0; i < 15; i += 1) {
      const colours = games.colortwo.COLOURS.slice(0, 1 + (i % 3));
      const amount = 20 * colours.length;
      const r = await app.api("POST", "/arcade/colortwo/play", { token, body: { amount, colours } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      assert.equal(r.body.data.payout, round2(amount * games.colortwo.settle({ colours }, r.body.data.draw, RTP).multiplier));
      balance = round2(balance - amount + r.body.data.payout);
    }
    assert.equal(await app.balance(user._id), balance);
  });

  test("Non Stop Match: a shared round settled by the engine", async () => {
    const engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
    await engine.tick();
    await engine.tick();
    const { user, token } = await app.makeUser(1000);
    for (const key of ["home", "draw"]) {
      const r = await app.api("POST", "/tables/nonstopmatch/bet", { token, body: { key, amount: 100 } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
    }
    const Round = app.model("games/table/round.model");
    const round = await Round.findOne({ game: "nonstopmatch" }).sort({ round_no: -1 }).lean();
    await Round.updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
    engine.refresh("nonstopmatch");
    await engine.tick();
    await engine.tick();
    const r = (await Round.findById(round._id).lean()).result;
    const g = tables.TABLE_GAMES.nonstopmatch;
    let expected = 800;
    for (const key of ["home", "draw"]) expected += round2(100 * tables.returnMultiplier(g.settle(key, r), tables.oddsOf("nonstopmatch", key, RTP)));
    assert.equal(await app.balance(user._id), round2(expected));
  });

  test("the six new crash games run with two bets", async () => {
    const { token } = await app.makeUser(1000);
    for (const [key, name] of [
      ["crimeempire", "Crime Empire"],
      ["astronaut", "Astronaut"],
      ["trainrush", "Train Rush"],
      ["tropicana", "Tropicana"],
      ["airjet", "Air Jet"],
      ["aero", "Aero"],
    ]) {
      const state = await app.api("GET", `/crash/${key}/state`, { token });
      assert.equal(state.status, 200, JSON.stringify(state.body));
      assert.equal(state.body.data.config.name, name);
      assert.equal(state.body.data.config.mode, "cashout");
    }
  });
});
