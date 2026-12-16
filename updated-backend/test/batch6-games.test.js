// Big Small, Cricket Wheel, Fish Prawn Crab, Poker King, Dream Wheel,
// Striker, Speed Loto, Zombie Run and Snakes & Ladders: every bet returns
// exactly the RTP, then plays through the API settle to the paisa.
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

/** Expected return of `bet` over weighted results, with the game's pay factor. */
const tableReturn = (key, bet, results) => {
  const g = tables.TABLE_GAMES[key];
  const odds = tables.oddsOf(key, bet, RTP);
  let total = 0;
  let weight = 0;
  for (const { result, w = 1 } of results) {
    weight += w;
    const outcome = g.settle(bet, result);
    const factor = outcome === "win" && g.payFactor ? g.payFactor(bet, result) : 1;
    total += w * tables.returnMultiplier(outcome, odds) * factor;
  }
  return total / weight;
};

describe("batch 6: exact maths", () => {
  test("Big Small: Small and Big each x1.86 over all 216 rolls", () => {
    const results = [];
    for (let a = 1; a <= 6; a += 1) for (let b = 1; b <= 6; b += 1) for (let c = 1; c <= 6; c += 1) results.push({ result: { winner: a + b + c <= 10 ? "small" : "big" } });
    for (const bet of ["small", "big"]) {
      assert.ok(close(tableReturn("bigsmall", bet, results), RTP), bet);
      assert.ok(close(tables.oddsOf("bigsmall", bet, RTP), RTP * 2));
    }
  });

  test("Cricket Wheel: 21 run segments (0x6, 1x5, 2x4, 3x3, 4x2, 6x1), every bet exact", () => {
    const g = tables.TABLE_GAMES.cricketwheel;
    assert.equal(g.ORDER.length, 21);
    assert.deepEqual(g.COUNTS, { zero: 6, one: 5, two: 4, three: 3, four: 2, six: 1 });
    for (const [shot, n] of Object.entries(g.COUNTS)) assert.equal(g.ORDER.filter((s) => s === shot).length, n, shot);
    const results = g.ORDER.map((shot) => ({ result: { shot } }));
    for (const b of g.bets) assert.ok(close(tableReturn("cricketwheel", b.key, results), RTP), b.key);
  });

  test("Fish Prawn Crab: 21 bets, singles paid by matches and pairs, all exact", () => {
    const g = tables.TABLE_GAMES.fishprawncrab;
    assert.equal(g.bets.length, 21);
    const results = [];
    for (const a of g.SYMBOLS) for (const b of g.SYMBOLS) for (const c of g.SYMBOLS) results.push({ result: { dice: [a, b, c] } });
    for (const b of g.bets) assert.ok(close(tableReturn("fishprawncrab", b.key, results), RTP), b.key);
    const odds = tables.oddsOf("fishprawncrab", "s-fish", RTP);
    assert.ok(close(odds * g.payFactor("s-fish", { dice: ["fish", "fish", "fish"] }), 2 * odds));
  });

  test("Poker King: card, rank, suit and team bets exact", () => {
    const g = tables.TABLE_GAMES.pokerking;
    assert.equal(new Set(g.ORDER).size, 12);
    const results = g.ORDER.map((card) => ({ result: { card, rank: card[0], suit: card[1], team: card[1] === "h" || card[1] === "d" ? "red" : "blue" } }));
    for (const b of g.bets) assert.ok(close(tableReturn("pokerking", b.key, results), RTP), b.key);
    assert.ok(close(tables.oddsOf("pokerking", "c-Ks", RTP), RTP * 12));
  });

  test("Dream Wheel: sweets with the boost and Bonus with both bonus wheels, all exact", () => {
    const g = tables.TABLE_GAMES.dreamwheel;
    assert.equal(g.ORDER.length, 30);
    assert.equal(g.BONUS_ONE.length, 30);
    assert.equal(g.BONUS_ONE.filter((v) => v == null).length, 3);
    assert.equal(g.BONUS_TWO.length, 30);
    // Every combination: sector x boosted sweet x boost x first wheel x second wheel.
    const results = [];
    const sweets = ["lolly", "donut", "cupcake", "star"];
    for (let seg = 0; seg < 30; seg += 1)
      for (const symbol of sweets)
        for (const [k, w] of g.BOOSTS) {
          if (g.ORDER[seg] !== "bonus") results.push({ result: g.resultOf(seg, { symbol, k }, 0, 0), w: w * 30 * 30 });
          else for (let one = 0; one < 30; one += 1) for (let two = 0; two < 30; two += 1) results.push({ result: g.resultOf(seg, { symbol, k }, one, two), w });
        }
    for (const b of g.bets) assert.ok(close(tableReturn("dreamwheel", b.key, results), RTP), b.key);
    // At 93% the bonus wheels pay just what they show.
    assert.ok(close(tables.oddsOf("dreamwheel", "bonus", RTP) * g.payFactor("bonus", { bonus: { value: 100 } }), 100));
  });

  test("Striker: a single click; any range exact over the 1,000 tenths; wide ranges refused", () => {
    const g = games.striker;
    assert.equal(g.kind, "single");
    for (const [from, to] of [[1, 1], [40, 60], [99, 100], [1, 95], [6, 6], [100, 100]]) {
      const params = g.validate({ from, to }).params;
      let wins = 0;
      let paid = 0;
      for (let t = 1; t <= 1000; t += 1) {
        const s = g.settle(params, { tenths: t, number: t / 10 }, RTP);
        if (s.won) wins += 1;
        paid += s.multiplier;
      }
      assert.equal(wins, (to - from + 1) * 10, `${from}-${to}`);
      assert.ok(close(paid / 1000, RTP), `${from}-${to}`);
    }
    // 40.0 loses 41-60, 40.1 wins it; 100.0 wins 100-100.
    assert.equal(g.settle({ from: 41, to: 60 }, { tenths: 400 }, RTP).won, false);
    assert.equal(g.settle({ from: 41, to: 60 }, { tenths: 401 }, RTP).won, true);
    assert.equal(g.settle({ from: 100, to: 100 }, { tenths: 1000 }, RTP).won, true);
    for (const body of [{ from: 1, to: 96 }, { from: 0, to: 5 }, { from: 7, to: 6 }, { from: 1.5, to: 3 }]) assert.ok(g.validate(body).error, JSON.stringify(body));
  });

  test("7 Up 7 Down: two dice, Down 15/36, Seven 6/36, Up 15/36, each exact", () => {
    const results = [];
    for (let a = 1; a <= 6; a += 1) for (let b = 1; b <= 6; b += 1) results.push({ result: { winner: a + b < 7 ? "down" : a + b > 7 ? "up" : "seven" } });
    for (const bet of ["down", "seven", "up"]) assert.ok(close(tableReturn("sevenupdown", bet, results), RTP), bet);
    assert.ok(close(tables.oddsOf("sevenupdown", "seven", RTP), RTP * 6));
  });

  test("Speed Loto: sums over all C(37,6) draws; Low, Middle and High exact", () => {
    const g = tables.TABLE_GAMES.speedloto;
    assert.equal(g.TOTAL, 2324784);
    const results = [...g.WAYS.entries()].map(([sum, w]) => ({ result: { band: g.bandOf(sum) }, w }));
    for (const b of g.bets) assert.ok(close(tableReturn("speedloto", b.key, results), RTP), b.key);
    assert.equal(Math.min(...g.WAYS.keys()), 15);
    assert.equal(Math.max(...g.WAYS.keys()), 201);
  });

  test("Zombie Run: cashing out after any tile returns exactly the RTP", () => {
    const g = games.zombierun;
    for (const [level, { tiles, hit }] of Object.entries(g.LEVELS))
      for (let k = 1; k <= tiles; k += 1) assert.ok(close((1 - hit) ** k * g.multiplierAfter(level, k, RTP), RTP), `${level} ${k}`);
  });

  test("Snakes & Ladders: every roll keeps the expected value, so any stopping rule returns the RTP", () => {
    const g = games.snakesladders;
    // Value of standing on a square = average over the next roll's squares.
    for (let s = 0; s < g.SIZE; s += 1) {
      if (g.isSnake(s) || g.LADDERS[s]) continue;
      let avg = 0;
      for (let d = 1; d <= 6; d += 1) {
        const t = Math.min(g.SIZE, s + d);
        avg += g.isSnake(t) ? 0 : g.multiplierAt(g.landOn(t), RTP);
      }
      const here = s === 0 ? RTP : g.multiplierAt(s, RTP);
      assert.ok(close(avg / 6, here), `square ${s}`);
    }
    // Exact enumeration of "roll until square >= 20, then collect".
    const value = (s) => {
      if (s >= 20 || s === g.SIZE) return g.multiplierAt(s, RTP);
      let v = 0;
      for (let d = 1; d <= 6; d += 1) {
        const t = Math.min(g.SIZE, s + d);
        v += g.isSnake(t) ? 0 : value(g.landOn(t));
      }
      return v / 6;
    };
    assert.ok(close(value(0), RTP));
    // A snake ends the run, a ladder carries the piece up.
    const random = require(path.join(ROOT, "src/core/random"));
    const real = random.integer;
    try {
      random.integer = () => 4;
      let state = g.start({}).state;
      const up = g.act(state);
      assert.equal(up.state.square, 14);
      assert.equal(up.state.rolls[0].ladder, 4);
      random.integer = () => 2;
      const bit = g.act(up.state);
      assert.equal(bit.lost, true);
      assert.equal(bit.state.bitten, 16);
      state = { square: 33, rolls: [], bitten: null };
      random.integer = () => 6;
      assert.equal(g.act(state).done, true);
    } finally {
      random.integer = real;
    }
  });
});

describe("batch 6 through the API", () => {
  test("Striker: one click plays and pays to the paisa", async () => {
    const { user, token } = await app.makeUser(1000);
    let balance = 1000;
    for (const [from, to] of [[1, 50], [40, 60], [7, 7], [1, 95]]) {
      const r = await app.api("POST", "/arcade/striker/play", { token, body: { amount: 20, from, to } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      assert.equal(r.body.data.payout, round2(20 * games.striker.settle({ from, to }, r.body.data.draw, RTP).multiplier));
      balance = round2(balance - 20 + r.body.data.payout);
    }
    const bad = await app.api("POST", "/arcade/striker/play", { token, body: { amount: 20, from: 1, to: 100 } });
    assert.equal(bad.status, 400);
    assert.equal(await app.balance(user._id), balance);
  });

  test("Zombie Run and Snakes & Ladders: start, step, collect", async () => {
    const { user, token } = await app.makeUser(1000);
    let balance = 1000;
    for (const [key, body] of [
      ["zombierun", { level: "easy" }],
      ["snakesladders", {}],
    ])
      for (let i = 0; i < 4; i += 1) {
        let r = await app.api("POST", `/arcade/${key}/start`, { token, body: { amount: 10, ...body } });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        balance -= 10;
        r = await app.api("POST", `/arcade/${key}/act`, { token, body: { step: 0 } });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        if (r.body.data.status === "active") {
          const win = r.body.data.win;
          r = await app.api("POST", `/arcade/${key}/collect`, { token });
          assert.equal(r.status, 200, JSON.stringify(r.body));
          balance = round2(balance + win);
        } else balance = round2(balance + (r.body.data.payout ?? 0));
      }
    assert.equal(await app.balance(user._id), round2(balance));
  });

  test("the seven new shared rounds settle to the paisa", async () => {
    const engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
    await engine.tick();
    await engine.tick();
    const { user, token } = await app.makeUser(5000);
    const plan = [
      ["bigsmall", "big"],
      ["cricketwheel", "six"],
      ["cricketwheel", "zero"],
      ["fishprawncrab", "s-crab"],
      ["fishprawncrab", "p-fish-tiger"],
      ["pokerking", "red"],
      ["dreamwheel", "lolly"],
      ["dreamwheel", "bonus"],
      ["speedloto", "low"],
      ["sevenupdown", "seven"],
      ["sevenupdown", "up"],
    ];
    for (const [key, bet] of plan) {
      const r = await app.api("POST", `/tables/${key}/bet`, { token, body: { key: bet, amount: 100 } });
      assert.equal(r.status, 200, `${key} ${JSON.stringify(r.body)}`);
    }
    const Round = app.model("games/table/round.model");
    const keys = [...new Set(plan.map(([k]) => k))];
    const rounds = {};
    for (const key of keys) {
      rounds[key] = await Round.findOne({ game: key }).sort({ round_no: -1 }).lean();
      await Round.updateOne({ _id: rounds[key]._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
      engine.refresh(key);
    }
    await engine.tick();
    await engine.tick();
    let expected = 5000 - 100 * plan.length;
    for (const [key, bet] of plan) {
      const r = (await Round.findById(rounds[key]._id).lean()).result;
      const g = tables.TABLE_GAMES[key];
      const outcome = g.settle(bet, r);
      const factor = outcome === "win" && g.payFactor ? g.payFactor(bet, r) : 1;
      expected += round2(100 * tables.returnMultiplier(outcome, tables.oddsOf(key, bet, RTP)) * factor);
    }
    assert.equal(await app.balance(user._id), round2(expected));
  });

  test("results stay hidden while a round takes bets", async () => {
    const { token } = await app.makeUser(100);
    for (const key of ["dreamwheel", "cricketwheel", "speedloto", "fishprawncrab"]) {
      const r = await app.api("GET", `/tables/${key}/state`, { token });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      const round = r.body.data.round;
      if (round?.status === "betting") assert.equal(round.result ?? null, null, key);
    }
  });
});

describe("batch 6: the admin can set every result of every new shared round", () => {
  const Round = () => app.model("games/table/round.model");
  let engine;
  let admin;
  const latest = (game) => Round().findOne({ game }).sort({ round_no: -1 }).lean();
  const step = async () => {
    await engine.tick();
    await engine.tick();
  };
  const closeBetting = async (game) => {
    const round = await latest(game);
    await Round().updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
    engine.refresh(game);
    await step();
    return Round().findById(round._id).lean();
  };
  const nextRound = async (game) => {
    const round = await latest(game);
    if (round?.status === "settled") await Round().updateOne({ _id: round._id }, { $set: { next_at: new Date(Date.now() - 10) } });
    engine.refresh(game);
    await step();
    return latest(game);
  };
  const bettingRound = async (game) => {
    let round = await latest(game);
    if (!round || round.status !== "betting") round = await nextRound(game);
    return round;
  };
  before(async () => {
    engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
    admin = await app.makeAdmin();
  });

  for (const key of ["colorspin", "bigsmall", "cricketwheel", "fishprawncrab", "pokerking", "dreamwheel", "speedloto", "sevenupdown"]) {
    test(`${key}: each forced result is dealt and every bet settles to the paisa`, async () => {
      const game = tables.TABLE_GAMES[key];
      for (const outcome of game.outcomes) {
        const { user, token } = await app.makeUser(100000);
        const round = await bettingRound(key);
        let r = await app.api("POST", `/tables/admin/${key}/result`, { token: admin, body: { outcome: outcome.key } });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        // Up to six of the bets, spread over the list.
        const picks = game.bets.filter((_, i) => i % Math.max(1, Math.floor(game.bets.length / 6)) === 0).slice(0, 6);
        for (const bet of picks) {
          r = await app.api("POST", `/tables/${key}/bet`, { token, body: { key: bet.key, amount: 10 } });
          assert.equal(r.status, 200, `${bet.key}: ${JSON.stringify(r.body)}`);
        }
        const settled = await closeBetting(key);
        assert.equal(settled.round_no, round.round_no);
        assert.ok(outcome.test(settled.result), `${key} ${outcome.key} forced`);
        let expected = 100000;
        for (const bet of picks) {
          const verdict = game.settle(bet.key, settled.result);
          const factor = verdict === "win" && game.payFactor ? game.payFactor(bet.key, settled.result) : 1;
          expected += round2(10 * tables.returnMultiplier(verdict, tables.oddsOf(key, bet.key, RTP)) * factor) - 10;
        }
        assert.equal(await app.balance(user._id), round2(expected), `${key} ${outcome.key} wallet`);
        await nextRound(key);
      }
    });
  }
});
