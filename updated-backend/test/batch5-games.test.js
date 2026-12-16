// Mini Roulette, Flash Roulette, Robo Dice, Baccarat Royale, Penalty
// Roulette, Six or Out, Heads & Tails XY and Color Spin: every bet returns
// exactly the RTP over all outcomes, then a few plays through the API.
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

const slipExact = (g) => {
  const outcomes = g.outcomes();
  const total = outcomes.reduce((s, o) => s + o.w, 0);
  for (const c of g.choices(RTP)) {
    const p = outcomes.filter((o) => g.hits(c.key, o.result)).reduce((s, o) => s + o.w, 0) / total;
    assert.ok(close(p * g.odds(c.key, RTP), RTP), `${g.key} ${c.key}`);
  }
};

describe("batch 5: exact maths", () => {
  test("Mini Roulette: 12 numbers, every bet on the table exact", () => {
    const g = games.miniroulette;
    slipExact(g);
    assert.ok(close(g.odds("n-7", RTP), RTP * 12));
    assert.ok(close(g.odds("red", RTP), RTP * 2));
    assert.equal(g.choices(RTP).filter((c) => c.group === "corner").length, 5);
  });

  test("Flash Roulette: 13 slots (0-12), every bet exact; 0 loses outside bets", () => {
    const g = games.flashroulette;
    slipExact(g);
    for (const k of ["red", "black", "odd", "even"]) assert.equal(g.hits(k, { number: 0 }), false, k);
    assert.deepEqual(g.info().order, [0, 8, 7, 3, 11, 1, 9, 5, 4, 10, 6, 12, 2]);
    for (const n of [1, 3, 5, 8, 10, 12]) assert.equal(g.info().colours[n], "red", n);
    assert.ok(close(g.odds("n-0", RTP), RTP * 13));
    assert.ok(close(g.odds("n-0.1.2.3", RTP), (RTP * 13) / 4));
  });

  test("Penalty Roulette: 26 outcomes, every box exact", () => {
    const g = games.penaltyroulette;
    slipExact(g);
    assert.equal(g.BLUE.length, 12);
    assert.ok(close(g.odds("miss", RTP), RTP * 26));
    assert.equal(g.hits("odd", { outcome: "save" }), false);
  });

  test("Baccarat Royale: Player, Banker and Tie each exact (a tie loses Player and Banker)", () => {
    const g = games.baccaratroyale;
    const p = require(path.join(ROOT, "src/modules/games/table/games/baccarat")).probabilities();
    for (const k of ["player", "banker", "tie"]) {
      const win = k === "tie" ? p.tie.win : p[k].win;
      assert.ok(close(win * g.odds(k, RTP), RTP), k);
    }
    assert.equal(g.hits("player", { winner: "tie" }), false);
  });

  test("Robo Dice: Under and Over cover exactly the chance chosen, both exact", () => {
    const g = games.robodice;
    for (const ways of [20, 333, 500, 950])
      for (const side of ["under", "over"]) {
        const params = g.validate({ side, ways }).params;
        let wins = 0;
        for (let n = 0; n < g.SPAN; n += 1) if (g.settle(params, { number: n }, RTP).won) wins += 1;
        assert.equal(wins, ways);
        assert.ok(close((wins / g.SPAN) * g.maxMultiplier(params, RTP), RTP));
      }
    assert.ok(g.validate({ side: "under", ways: 960 }).error);
  });

  test("Heads & Tails XY: x1.86, exact", () => {
    const g = games.headstails;
    let total = 0;
    for (const side of ["heads", "tails"]) total += g.settle({ call: "heads" }, { side }, RTP).multiplier;
    assert.ok(close(total / 2, RTP));
  });

  test("Six or Out: cashing out after any six returns exactly the RTP", () => {
    const g = games.sixorout;
    const { choose } = require(path.join(ROOT, "src/modules/games/arcade/exact"));
    for (const wickets of [1, 3, 10, 24])
      for (let k = 1; k <= 25 - wickets; k += 1) assert.ok(close((choose(25 - wickets, k) / choose(25, k)) * g.multiplierAfter(wickets, k, RTP), RTP), `${wickets} ${k}`);
  });

  test("Color Spin: 54 segments (26/17/10/1), each colour exact", () => {
    const g = tables.TABLE_GAMES.colorspin;
    assert.deepEqual(g.COUNTS, { blue: 26, red: 17, green: 10, yellow: 1 });
    assert.equal(g.ORDER.length, 54);
    const odds = tables.oddsFor("colorspin", RTP);
    for (const [c, n] of Object.entries(g.COUNTS)) assert.ok(close((n / 54) * odds[c], RTP), c);
  });
});

describe("batch 5 through the API", () => {
  test("roulette slips, Robo Dice, Baccarat Royale and Heads & Tails pay to the paisa", async () => {
    const { user, token } = await app.makeUser(50000);
    let balance = 50000;
    const slips = [
      ["miniroulette", [{ choice: "red", amount: 20 }, { choice: "n-7", amount: 10 }]],
      ["flashroulette", [{ choice: "n-0.1.2.3", amount: 20 }, { choice: "odd", amount: 10 }]],
      ["penaltyroulette", [{ choice: "blue", amount: 20 }, { choice: "save", amount: 10 }]],
      ["baccaratroyale", [{ choice: "player", amount: 20 }, { choice: "tie", amount: 10 }]],
    ];
    for (const [key, bets] of slips)
      for (let i = 0; i < 6; i += 1) {
        const r = await app.api("POST", `/arcade/${key}/play`, { token, body: { bets } });
        assert.equal(r.status, 200, `${key} ${JSON.stringify(r.body)}`);
        const g = games[key];
        const expect = round2(bets.reduce((s, b) => s + (g.hits(b.choice, r.body.data.draw) ? round2(b.amount * g.odds(b.choice, RTP)) : 0), 0));
        assert.equal(r.body.data.payout, expect, key);
        balance = round2(balance - 30 + r.body.data.payout);
      }
    for (const [key, body] of [
      ["robodice", { side: "over", ways: 400 }],
      ["headstails", { call: "tails" }],
    ])
      for (let i = 0; i < 6; i += 1) {
        const r = await app.api("POST", `/arcade/${key}/play`, { token, body: { amount: 20, ...body } });
        assert.equal(r.status, 200, `${key} ${JSON.stringify(r.body)}`);
        assert.equal(r.body.data.payout, round2(20 * games[key].settle(games[key].validate(body).params, r.body.data.draw, RTP).multiplier));
        balance = round2(balance - 20 + r.body.data.payout);
      }
    assert.equal(await app.balance(user._id), balance);
  });
});
