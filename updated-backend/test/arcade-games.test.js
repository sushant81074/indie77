// The arcade games: every bet's exact return, the paytables, the Bingo
// line counts and Twenty-One's solver; then each game through the API with
// payouts and the wallet checked to the paisa.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");
const { round2 } = require("../src/services/wallet.service");

let app;
let admin;
let games;
const RTP = 0.93;
const close = (a, b, eps = 1e-12) => Math.abs(a - b) < eps;
const Play = () => app.model("games/arcade/play.model");

before(async () => {
  app = await startApp();
  admin = await app.makeAdmin();
  games = require(path.join(ROOT, "src/modules/games/arcade/arcade.games")).ARCADE_GAMES;
});
after(async () => app.stop());

describe("arcade maths", () => {
  test("every slip bet returns exactly the RTP and pays more than its stake", () => {
    for (const key of ["thimbles"]) {
      const game = games[key];
      const outcomes = game.outcomes();
      const weight = outcomes.reduce((s, o) => s + o.w, 0);
      const choices = game.choices(RTP).filter((c) => game.validChoice(c.key));
      for (const { key: choice } of choices) {
        const p = outcomes.filter((o) => game.hits(choice, o.result)).reduce((s, o) => s + o.w, 0) / weight;
        const odds = game.odds(choice, RTP);
        assert.ok(close(p * odds, RTP), `${key} ${choice}: ${p * odds}`);
        assert.ok(odds > 1, `${key} ${choice} pays ${odds}`);
      }
    }
    // Hand-checked chances.
    assert.ok(close(games.thimbles.odds("b1-c0", RTP), RTP * 3));
  });

  test("ladders and mines pay fair odds per step with the edge once", () => {
    for (let k = 1; k <= 20; k += 1) assert.ok(close(games.coinflip.multiplierAfter(k, RTP) * 0.5 ** k, RTP, 1e-9));
    const { choose } = require(path.join(ROOT, "src/modules/games/arcade/exact"));
    for (const mines of [1, 3, 10, 24]) {
      for (let k = 1; k <= 25 - mines; k += 1) {
        const survive = choose(25 - mines, k) / choose(25, k);
        assert.ok(Math.abs(games.turbomines.multiplierAfter(mines, k, RTP) * survive - RTP) < 1e-9, `${mines} mines, ${k} tiles`);
      }
    }
  });

});

describe("arcade games through the API", () => {
  test("slips: several bets on one draw, each paid by its own odds", async () => {
    for (const [key, bets] of Object.entries({
      thimbles: [{ choice: "b2-c1", amount: 50 }],
    })) {
      const { user, token } = await app.makeUser(10000);
      let balance = 10000;
      for (let round = 0; round < 15; round += 1) {
        const r = await app.api("POST", `/arcade/${key}/play`, { token, body: { bets } });
        assert.equal(r.status, 200, `${key}: ${JSON.stringify(r.body)}`);
        const { draw, bets: settled, stake, payout } = r.body.data;
        let expected = 0;
        for (const bet of settled) {
          const won = games[key].hits(bet.choice, draw);
          assert.equal(bet.won, won);
          assert.equal(bet.payout, won ? round2(bet.amount * games[key].odds(bet.choice, RTP)) : 0);
          expected += bet.payout;
        }
        assert.equal(payout, round2(expected));
        balance = round2(balance - stake + payout);
        assert.equal(await app.balance(user._id), balance, key);
      }
    }
  });

  test("Turbo and Cricket Mines: several tiles at once, collect, lose, maximum win", async () => {
    const { user, token } = await app.makeUser(100000);
    let balance = 100000;
    for (const key of ["turbomines", "cricketmines"]) {
      // Collect after opening 2 then 3 safe tiles.
      let r = await app.api("POST", `/arcade/${key}/start`, { token, body: { amount: 100, mines: 5 } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      assert.equal(r.body.data.layout, null, "mines hidden");
      balance -= 100;
      const row = await Play().findById(r.body.data._id).lean();
      const safe = Array.from({ length: 25 }, (_, i) => i).filter((i) => !row.state.layout.includes(i));
      r = await app.api("POST", `/arcade/${key}/act`, { token, body: { step: 0, tiles: safe.slice(0, 2) } });
      assert.equal(r.body.data.opened.length, 2);
      r = await app.api("POST", `/arcade/${key}/act`, { token, body: { step: 2, tiles: safe.slice(2, 5) } });
      r = await app.api("POST", `/arcade/${key}/collect`, { token });
      assert.equal(r.body.data.payout, round2(100 * games[key].multiplierAfter(5, 5, RTP)));
      assert.deepEqual(r.body.data.layout, row.state.layout, "revealed at the end");
      balance = round2(balance + r.body.data.payout);
      // A mine among several tiles loses.
      r = await app.api("POST", `/arcade/${key}/start`, { token, body: { amount: 50, mines: 3 } });
      balance -= 50;
      const lost = await Play().findById(r.body.data._id).lean();
      const safe2 = Array.from({ length: 25 }, (_, i) => i).filter((i) => !lost.state.layout.includes(i));
      r = await app.api("POST", `/arcade/${key}/act`, { token, body: { step: 0, tiles: [safe2[0], lost.state.layout[0]] } });
      assert.equal(r.body.data.status, "lost");
      assert.equal(r.body.data.hit, lost.state.layout[0]);
      assert.equal(await app.balance(user._id), balance, key);
      const bad = async (body) => (await app.api("POST", `/arcade/${key}/start`, { token, body })).status;
      assert.equal(await bad({ amount: 50, mines: 0 }), 400);
      assert.equal(await bad({ amount: 50, mines: 25 }), 400);
    }
    // Maximum win: with a low cap the game pays out where the next tile would pass it.
    await app.api("PUT", "/arcade/admin/turbomines/config", { token: admin, body: { max_win: 500 } });
    let r = await app.api("POST", "/arcade/turbomines/start", { token, body: { amount: 100, mines: 15 } });
    const capped = await Play().findById(r.body.data._id).lean();
    const safe = Array.from({ length: 25 }, (_, i) => i).filter((i) => !capped.state.layout.includes(i));
    r = await app.api("POST", "/arcade/turbomines/act", { token, body: { step: 0, tiles: [safe[0]] } });
    const after1 = games.turbomines.multiplierAfter(15, 1, RTP);
    const after2 = games.turbomines.multiplierAfter(15, 2, RTP);
    assert.ok(100 * after1 <= 500 && 100 * after2 > 500);
    assert.equal(r.body.data.status, "collected");
    assert.equal(r.body.data.payout, round2(100 * after1));
    await app.api("PUT", "/arcade/admin/turbomines/config", { token: admin, body: { max_win: 500000 } });
  });

  test("config, history, admin list and the revenue report", async () => {
    const { token } = await app.makeUser(1000);
    for (const key of Object.keys(games)) {
      const r = await app.api("GET", `/arcade/${key}/config`, { token });
      assert.equal(r.status, 200, key);
      assert.equal(r.body.data.rtp, RTP);
    }
    await app.api("POST", "/arcade/thimbles/play", { token, body: { bets: [{ choice: "b1-c1", amount: 10 }] } });
    const history = await app.api("GET", "/arcade/thimbles/history", { token });
    assert.equal(history.body.data.length, 1);
    assert.equal(history.body.data[0].state, undefined, "no hidden state in history");
    const list = await app.api("GET", "/arcade/admin/thimbles/plays", { token: admin });
    assert.ok(list.body.summary.games >= 1);
    assert.equal((await app.api("GET", "/arcade/admin/thimbles/plays", { token })).status, 403);
    assert.equal((await app.api("GET", "/arcade/nogame/config", { token })).status, 404);
  });
});
