// Chicken Road, Fruit Tower, Tiki Quest, Magic Idol, Forest Arrow, Popcorn,
// Lucky Spin, Bozó Brasileiro, Magic Dice, Rock Paper Scissors and Lucky
// Ball: exact returns first, then through the API with the wallet checked.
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

describe("batch 3: exact maths", () => {
  test("Chicken Road: cashing out after any lane returns exactly the RTP", () => {
    const g = games.chickenroad;
    for (const [level, { lanes, hit }] of Object.entries(g.LEVELS)) {
      for (let k = 1; k <= lanes; k += 1) assert.ok(close((1 - hit) ** k * g.multiplierAfter(level, k, RTP), RTP), `${level} ${k}`);
      assert.ok(g.multiplierAfter(level, 1, RTP) > 1, `${level} first lane pays more than the stake`);
    }
    assert.deepEqual(Object.values(g.LEVELS).map((l) => l.lanes), [30, 25, 22, 18]);
  });

  test("Fruit Tower: 4/3/2/1 fruits of 5 by level, exact at every level", () => {
    const g = games.fruittower;
    const traps = [1, 1, 1, 1, 2, 2, 2, 3, 3, 4];
    let p = 1;
    for (let k = 1; k <= 10; k += 1) {
      p *= (5 - traps[k - 1]) / 5;
      assert.ok(close(p * g.multiplierAfter(traps, k, RTP), RTP), `level ${k}`);
    }
    const { state } = g.start({});
    state.layout.forEach((row, i) => assert.equal(row.length, traps[i]));
  });

  test("Tiki Quest: 1 Tiki pays x2.79, 2 Tiki x1.395, both exact", () => {
    const g = games.tikiquest;
    for (const coins of [1, 2]) {
      let total = 0;
      for (let one = 0; one < 3; one += 1)
        for (let empty = 0; empty < 3; empty += 1)
          for (let pick = 0; pick < 3; pick += 1) total += g.settle({ coins, pick }, { one, empty }, RTP).multiplier;
      assert.ok(close(total / 27, RTP), `${coins} coins`);
    }
    assert.ok(close(g.maxMultiplier({ coins: 1 }, RTP), 2.79));
  });

  test("Magic Idol: numbers x9.30, every group x1.86, colours as the original", () => {
    const g = games.magicidol;
    for (const bet of ["n1", "n10", "low", "high", "odd", "even", "yellow", "orange"]) {
      let total = 0;
      for (let n = 1; n <= 10; n += 1) total += g.settle({ bet }, { number: n }, RTP).multiplier;
      assert.ok(close(total / 10, RTP), bet);
    }
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((n) => g.colourOf(n) === "yellow"), [1, 2, 4, 6, 7]);
    assert.ok(g.validate({ bet: "n11" }).error);
  });

  test("Forest Arrow: one arrow returns exactly the RTP at each difficulty", () => {
    const g = games.forestarrow;
    for (const level of Object.keys(g.LEVELS)) {
      const p = g.chances(level, RTP);
      const ev = p.reduce((s, q, i) => s + q * g.LEVELS[level][i][0], 0);
      assert.ok(close(ev, RTP), level);
      assert.ok(p.reduce((s, q) => s + q, 0) < 1);
    }
    const r = g.settle({ level: "easy", arrows: 3 }, { seed: [0.001, 0.999, 0.5, 0, 0, 0, 0, 0, 0, 0] }, RTP);
    assert.equal(r.rings.length, 3);
    assert.equal(r.rings[1], -1);
  });

  test("Popcorn: every corn returns exactly the RTP for every cups and risk", () => {
    const g = games.popcorn;
    for (const cups of [1, 2, 3, 4, 5])
      for (const risk of ["low", "medium", "high"]) {
        const p = g.chances(cups, risk, RTP);
        assert.ok(close(p.reduce((s, q, i) => s + q * g.CUPS[cups][risk][i], 0), RTP), `${cups} ${risk}`);
        assert.ok(p.reduce((s, q) => s + q, 0) < 1);
      }
    assert.deepEqual(g.CUPS[3].medium, [3, 2, 4]);
  });

  test("Lucky Spin: the eight prizes return exactly the RTP", () => {
    const g = games.luckyspin;
    const p = g.chances(RTP);
    assert.ok(close(p.reduce((s, q) => s + q, 0), 1));
    assert.ok(close(p.reduce((s, q, i) => s + q * g.PRIZES[i], 0), RTP));
    assert.ok(p.every((q) => q > 0));
  });

  test("Bozó: white bets pay by matches and return exactly the RTP; the rest rtp / chance", () => {
    const g = tables.TABLE_GAMES.bozo;
    const odds = tables.oddsFor("bozo", RTP);
    const ev = Object.fromEntries(g.bets.map((b) => [b.key, 0]));
    for (let a = 1; a <= 6; a += 1)
      for (let b = 1; b <= 6; b += 1)
        for (let c = 1; c <= 6; c += 1) {
          const r = { dice: [a, b, c], total: a + b + c };
          for (const bet of g.bets) if (g.settle(bet.key, r) === "win") ev[bet.key] += (odds[bet.key] * g.payFactor(bet.key, r)) / 216;
        }
    for (const [key, v] of Object.entries(ev)) assert.ok(close(v, RTP), `${key} ${v}`);
    assert.ok(Math.abs(odds.w1 - 2.02) < 0.01);
    assert.ok(close(odds.r3, RTP * 6));
    assert.ok(close(odds.small, RTP * 2));
  });

  test("Magic Dice: ranges and any set of totals pay rtp / exact chance", () => {
    const g = tables.TABLE_GAMES.magicdice;
    assert.equal(Object.values(g.WAYS).reduce((s, w) => s + w, 0), 6 ** 5);
    const sumAll = ["r5", "r10", "r15", "r21", "r26"].reduce((s, k) => s + g.chanceOf(k), 0);
    assert.ok(close(sumAll, 1));
    for (const key of ["r5", "r15", "s-6.9.15.20", "s-30"]) {
      const odds = tables.oddsOf("magicdice", key, RTP);
      let ev = 0;
      for (const [s, w] of Object.entries(g.WAYS)) if (g.settle(key, { total: Number(s) }) === "win") ev += (w / 6 ** 5) * odds;
      assert.ok(close(ev, RTP), key);
    }
    assert.ok(close(tables.oddsOf("magicdice", "s-30", RTP), RTP * 7776));
    for (const bad of ["s-4", "s-31", "s-9.6", "s-6.6", "x"]) assert.equal(tables.isBet("magicdice", bad), false, bad);
  });

  test("Rock Paper Scissors: win x2.29, tie half back, exactly the RTP", () => {
    const odds = tables.oddsFor("rps", RTP);
    for (const move of ["rock", "paper", "scissors"]) {
      assert.ok(close(odds[move], (RTP - 1 / 6) * 3));
      assert.ok(close(odds[move] / 3 + 0.5 / 3, RTP));
    }
    const g = tables.TABLE_GAMES.rps;
    assert.equal(g.settle("rock", { house: "scissors" }), "win");
    assert.equal(g.settle("rock", { house: "rock" }), "half");
    assert.equal(g.settle("rock", { house: "paper" }), "lose");
  });

  test("Lucky Ball: numbers x9.30, 0/5 x4.65, 1-4 and 6-9 x2.325", () => {
    const odds = tables.oddsFor("luckyball", RTP);
    assert.ok(close(odds.n7, RTP * 10));
    assert.ok(close(odds.five, RTP * 5));
    assert.ok(close(odds.low, RTP / 0.4));
    assert.ok(close(odds.high, RTP / 0.4));
  });
});

describe("batch 3 through the API", () => {
  test("single-click games settle and pay to the paisa", async () => {
    const { user, token } = await app.makeUser(100000);
    let balance = 100000;
    const plays = [
      ["tikiquest", (i) => ({ coins: 1 + (i % 2), pick: i % 3 })],
      ["magicidol", (i) => ({ bet: ["n3", "odd", "yellow", "high"][i % 4] })],
      ["forestarrow", (i) => ({ level: ["easy", "medium", "hard"][i % 3], arrows: 1 + (i % 4) })],
      ["popcorn", (i) => ({ cups: 1 + (i % 5), corns: 1 + ((i + 2) % 5), risk: ["low", "medium", "high"][i % 3] })],
      ["luckyspin", (i) => ({ times: i % 2 ? 30 : 1 })],
    ];
    for (const [key, body] of plays) {
      for (let i = 0; i < 9; i += 1) {
        const amount = key === "luckyspin" && i % 2 ? 300 : 20;
        const r = await app.api("POST", `/arcade/${key}/play`, { token, body: { amount, ...body(i) } });
        assert.equal(r.status, 200, `${key} ${JSON.stringify(r.body)}`);
        const again = games[key].settle(games[key].validate(body(i)).params, r.body.data.draw, RTP);
        assert.equal(r.body.data.payout, round2(amount * again.multiplier));
        balance = round2(balance - amount + r.body.data.payout);
      }
    }
    assert.equal(await app.balance(user._id), balance);
  });

  test("Chicken Road and Fruit Tower: start, step, collect", async () => {
    const { user, token } = await app.makeUser(1000);
    let balance = 1000;
    for (const [key, body, move] of [
      ["chickenroad", { level: "easy" }, () => ({})],
      ["fruittower", {}, () => ({ tile: 0 })],
    ]) {
      let r = await app.api("POST", `/arcade/${key}/start`, { token, body: { amount: 10, ...body } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      balance -= 10;
      r = await app.api("POST", `/arcade/${key}/act`, { token, body: { step: 0, ...move() } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      if (r.body.data.status === "active") {
        const win = r.body.data.win;
        r = await app.api("POST", `/arcade/${key}/collect`, { token });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        balance = round2(balance + win);
      }
    }
    assert.equal(await app.balance(user._id), round2(balance));
  });

  test("Bozó, Magic Dice, Rock Paper Scissors and Lucky Ball: shared rounds settled by the engine", async () => {
    const engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
    await engine.tick();
    await engine.tick();
    const { user, token } = await app.makeUser(2000);
    const plan = [
      ["bozo", "w3"],
      ["bozo", "small"],
      ["magicdice", "s-15.16.17.18"],
      ["rps", "rock"],
      ["luckyball", "five"],
    ];
    for (const [key, bet] of plan) {
      const r = await app.api("POST", `/tables/${key}/bet`, { token, body: { key: bet, amount: 100 } });
      assert.equal(r.status, 200, `${key} ${JSON.stringify(r.body)}`);
    }
    const Round = app.model("games/table/round.model");
    let expected = 1500;
    const settledOf = {};
    for (const key of ["bozo", "magicdice", "rps", "luckyball"]) {
      const round = await Round.findOne({ game: key }).sort({ round_no: -1 }).lean();
      await Round.updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
      engine.refresh(key);
      await engine.tick();
      await engine.tick();
      settledOf[key] = (await Round.findById(round._id).lean()).result;
    }
    for (const [key, bet] of plan) {
      const game = tables.TABLE_GAMES[key];
      const r = settledOf[key];
      const outcome = game.settle(bet, r);
      const odds = tables.oddsOf(key, bet, RTP);
      const factor = outcome === "win" && game.payFactor ? game.payFactor(bet, r) : 1;
      expected += round2(100 * tables.returnMultiplier(outcome, odds) * factor);
    }
    assert.equal(await app.balance(user._id), round2(expected));
  });
});
