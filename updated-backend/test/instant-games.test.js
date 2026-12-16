// Lines and Hi-Lo: payouts at the exact odds, wallet accounting over many
// bets, rule checks and admin settings.
const assert = require("node:assert/strict");
const { after, before, describe, test } = require("node:test");

const { startApp } = require("./helpers");

let app;
let admin;
const { round2 } = require("../src/services/wallet.service");

before(async () => {
  app = await startApp();
  admin = await app.makeAdmin();
});
after(async () => app.stop());

describe("Lines", () => {
  test("200 bets pay rtp / chance exactly and the wallet agrees", async () => {
    const { user, token } = await app.makeUser(100000);
    let staked = 0;
    let paid = 0;
    let wins = 0;
    for (let i = 0; i < 200; i += 1) {
      const targets = [[50], [30, 60], [20, 40, 60]][i % 3];
      const amount = 10 + (i % 5);
      const r = await app.api("POST", "/lines/bet", { token, body: { amount, targets } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      const { values, won, payout, multiplier } = r.body.data;
      const chance = targets.reduce((p, t) => p * ((101 - t) / 100), 1);
      assert.ok(Math.abs(multiplier - 0.93 / chance) < 1e-9);
      assert.equal(
        won,
        values.every((v, j) => v >= targets[j]),
      );
      assert.ok(values.every((v) => v >= 1 && v <= 100));
      assert.equal(payout, won ? round2(amount * multiplier) : 0);
      staked += amount;
      paid += payout;
      wins += won ? 1 : 0;
    }
    assert.ok(wins > 0, "some wins");
    assert.equal(await app.balance(user._id), round2(100000 - staked + paid));
    const history = await app.api("GET", "/lines/history?limit=5", { token });
    assert.equal(history.body.data.length, 5);
  });

  test("rules are enforced", async () => {
    const { token } = await app.makeUser(10000);
    const bad = async (body) => (await app.api("POST", "/lines/bet", { token, body })).status;
    assert.equal(await bad({ amount: 10, targets: [] }), 400, "no lines");
    assert.equal(await bad({ amount: 10, targets: [50, 50, 50, 50] }), 400, "four lines");
    assert.equal(await bad({ amount: 10, targets: [1] }), 400, "target 1");
    assert.equal(await bad({ amount: 10, targets: [99] }), 400, "target 99");
    assert.equal(await bad({ amount: 10, targets: [2] }), 400, "payout under 1.05x");
    assert.equal(await bad({ amount: 10, targets: [98, 98, 98] }), 400, "payout over 5000x");
    assert.equal(await bad({ amount: 10, targets: [50.5] }), 400, "whole numbers");
    assert.equal(await bad({ amount: 5, targets: [50] }), 400, "minimum bet");
  });

  test("admin settings change the odds and can close the game", async () => {
    const { token } = await app.makeUser(10000);
    let r = await app.api("PUT", "/lines/admin/config", { token: admin, body: { rtp: 0.95 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    r = await app.api("POST", "/lines/bet", { token, body: { amount: 10, targets: [50] } });
    assert.ok(Math.abs(r.body.data.multiplier - 0.95 / 0.51) < 1e-9);
    await app.api("PUT", "/lines/admin/config", { token: admin, body: { rtp: 0.93, enabled: false } });
    r = await app.api("POST", "/lines/bet", { token, body: { amount: 10, targets: [50] } });
    assert.equal(r.status, 400);
    await app.api("PUT", "/lines/admin/config", { token: admin, body: { enabled: true } });
    r = await app.api("GET", "/lines/admin/bets?page=1&limit=3", { token: admin });
    assert.equal(r.status, 200);
    assert.ok(r.body.summary.bets >= 200);
    assert.equal((await app.api("PUT", "/lines/admin/config", { token: admin, body: { min_bet: 500, max_bet: 100 } })).status, 400);
  });
});

describe("Hi-Lo", () => {
  test("a game: start, guess, collect or lose, with exact odds and wallet accounting", async () => {
    const { user, token } = await app.makeUser(100000);
    let staked = 0;
    let paid = 0;
    for (let i = 0; i < 120; i += 1) {
      const dealt = await app.api("GET", "/hilo/deal", { token });
      let r = await app.api("POST", "/hilo/start", { token, body: { amount: 100, card: dealt.body.data.card } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      staked += 100;
      let game = r.body.data;
      // Guess red, then (sometimes) the likelier of higher/lower, then collect.
      for (let guess = 0; guess < 1 + (i % 3) && game.status === "active"; guess += 1) {
        const offers = game.offers;
        const likelier = ["higher", "lower"].filter((c) => offers[c].available).sort((a, b) => offers[b].chance - offers[a].chance)[0] ?? "black";
        const choice = guess === 0 ? "red" : likelier;
        const before = game.multiplier;
        const offer = offers[choice];
        r = await app.api("POST", "/hilo/guess", { token, body: { choice } });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        game = r.body.data;
        if (r.body.data.last.won) {
          const expected = guess === 0 ? 0.93 / offer.chance : before / offer.chance;
          assert.ok(Math.abs(game.multiplier - expected) < 1e-9);
        } else {
          assert.equal(game.status, "lost");
        }
      }
      if (game.status === "active") {
        r = await app.api("POST", "/hilo/collect", { token });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        game = r.body.data;
      }
      paid += game.payout;
      if (game.status === "collected") assert.equal(game.payout, round2(100 * game.multiplier));
    }
    assert.equal(await app.balance(user._id), round2(100000 - staked + paid));
  });

  test("all four guesses are open on every card, even ones paying just over 1x (lower on a Queen)", () => {
    const hilo = require("../src/modules/games/hilo/hilo.math");
    for (let rank = 1; rank <= 13; rank += 1) {
      const first = hilo.offers({ card: { rank, suit: "spades" }, multiplier: 0, first: true, rtp: 0.93 });
      for (const choice of hilo.CHOICES) assert.equal(first[choice].available, true, `${choice} on rank ${rank}`);
    }
    const queen = hilo.offers({ card: { rank: 12, suit: "clubs" }, multiplier: 0, first: true, rtp: 0.93 });
    assert.ok(Math.abs(queen.lower.multiplier - (0.93 * 13) / 12) < 1e-12);
    // Ace: higher means strictly higher; King: lower means strictly lower.
    const ace = { rank: 1, suit: "hearts" };
    const king = { rank: 13, suit: "spades" };
    const at = (rank) => ({ rank, suit: "clubs" });
    assert.equal(hilo.offers({ card: ace, multiplier: 0, first: true, rtp: 0.93 }).higher.strict, true);
    assert.equal(hilo.chanceOf("higher", ace), 12 / 13);
    assert.equal(hilo.correct("higher", ace, at(2)), true);
    assert.equal(hilo.correct("higher", ace, at(1)), false, "another Ace loses a strict higher");
    assert.equal(hilo.correct("lower", ace, at(1)), true, "lower or same on an Ace is an Ace");
    assert.equal(hilo.chanceOf("lower", king), 12 / 13);
    assert.equal(hilo.correct("lower", king, at(12)), true);
    assert.equal(hilo.correct("lower", king, at(13)), false, "another King loses a strict lower");
    assert.equal(hilo.correct("higher", king, at(13)), true);
    assert.equal(hilo.offers({ card: at(7), multiplier: 0, first: true, rtp: 0.93 }).higher.strict, false);
    // Every card's outcomes split exactly: higher and lower chances cover all
    // ranks, overlapping only on "same" when both include it.
    for (let rank = 1; rank <= 13; rank += 1) {
      const card = at(rank);
      for (const choice of ["higher", "lower"]) {
        const wins = Array.from({ length: 13 }, (_, i) => hilo.correct(choice, card, at(i + 1))).filter(Boolean).length;
        assert.equal(wins / 13, hilo.chanceOf(choice, card), `${choice} on ${rank}`);
      }
    }
    // A first guess that would pay under 1x (very low RTP) is still refused.
    assert.equal(hilo.offers({ card: { rank: 12, suit: "clubs" }, multiplier: 0, first: true, rtp: 0.9 }).lower.available, false);
  });

  test("rules: one game at a time, collect needs a right guess, skips run out, Ace offers strict higher", async () => {
    const { token } = await app.makeUser(10000);
    let r = await app.api("POST", "/hilo/start", { token, body: { amount: 100, card: { rank: 1, suit: "hearts" } } });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.offers.higher.available, true, "on an Ace, higher (strictly) is offered");
    assert.equal(r.body.data.offers.higher.strict, true);
    assert.equal((await app.api("POST", "/hilo/start", { token, body: { amount: 100, card: { rank: 5, suit: "spades" } } })).status, 400, "one game at a time");
    assert.equal((await app.api("POST", "/hilo/collect", { token })).status, 400, "nothing to collect yet");
    for (let i = 0; i < 5; i += 1) assert.equal((await app.api("POST", "/hilo/skip", { token })).status, 200);
    assert.equal((await app.api("POST", "/hilo/skip", { token })).status, 400, "five skips");
    assert.equal((await app.api("POST", "/hilo/guess", { token, body: { choice: "sideways" } })).status, 400);
    const active = await app.api("GET", "/hilo/active", { token });
    assert.equal(active.body.data.status, "active", "resumable");
    const bad = await app.api("POST", "/hilo/start", { token: (await app.makeUser(1000)).token, body: { amount: 100, card: { rank: 14, suit: "hearts" } } });
    assert.equal(bad.status, 400, "real cards only");
  });

  test("admin sees finished games with the return paid", async () => {
    const r = await app.api("GET", "/hilo/admin/games?page=1&limit=5", { token: admin });
    assert.equal(r.status, 200);
    assert.ok(r.body.summary.games >= 120);
    assert.ok(r.body.summary.rtp > 0);
  });
});
