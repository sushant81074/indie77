// Card tables: exact probabilities, every game played through the engine
// with each main result forced, payouts and refunds to the rupee, and the
// rules around betting, clearing, limits and admin settings.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let engine;
let games;
let admin;
const Round = () => app.model("games/table/round.model");
const { round2 } = require("../src/services/wallet.service");

const latest = (game) => Round().findOne({ game }).sort({ round_no: -1 }).lean();
const step = async () => {
  await engine.tick();
  await engine.tick();
};
// Ends betting now and lets the engine deal and settle.
const closeBetting = async (game) => {
  const round = await latest(game);
  await Round().updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
  engine.refresh(game);
  await step();
  return Round().findById(round._id).lean();
};
// Skips the reveal so the next round opens.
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
  app = await startApp();
  engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
  games = require(path.join(ROOT, "src/modules/games/table/table.games"));
  admin = await app.makeAdmin();
});
after(async () => app.stop());

describe("card table maths", () => {
  test("probabilities match the rules", () => {
    const { TABLE_GAMES } = games;
    const close = (a, b, eps = 1e-12) => Math.abs(a - b) < eps;
    const dt = TABLE_GAMES.dragontiger.probabilities();
    assert.ok(close(dt.tie.win, 3 / 51));
    assert.ok(close(dt.dragon.win, dt.tiger.win) && close(dt.dragon.half, 3 / 51));
    assert.ok(close(dt.dragon_odd.win, 7 / 13) && close(dt.dragon_red.win, 0.5));
    const dtl = TABLE_GAMES.dtl.probabilities();
    for (const hand of ["dragon", "tiger", "lion"]) assert.ok(close(dtl[hand].win, 1 / 3));
    const ab = TABLE_GAMES.andarbahar.probabilities();
    assert.ok(close(ab.andar.win + ab.bahar.win, 1));
    const ranges = ["1_5", "6_10", "11_15", "16_25", "26_30", "31_35", "36_40", "41_49"].reduce((sum, r) => sum + ab[`cards_${r}`].win, 0);
    assert.ok(close(ranges, 1));
    const bac = TABLE_GAMES.baccarat.probabilities();
    assert.ok(close(bac.player.win + bac.banker.win + bac.tie.win, 1, 1e-9));
    // Published endless-shoe figures.
    assert.ok(Math.abs(bac.banker.win - 0.4584) < 5e-4 && Math.abs(bac.player.win - 0.4462) < 5e-4 && Math.abs(bac.tie.win - 0.0954) < 5e-4);
    const bj = TABLE_GAMES.blackjack.probabilities();
    assert.ok(close(bj.player.win + bj.dealer.win + bj.push.win, 1, 1e-9));
    assert.ok(close(bj.player_bj.win, 8 / 169));
    const tp = TABLE_GAMES.teenpatti.probabilities();
    assert.ok(close(tp.a.win * 2 + tp.tie.win, 1));
    assert.ok(close(tp.a_pairplus.win, 5660 / 22100));
    // The new tables, against hand-counted fractions.
    const l7 = TABLE_GAMES.lucky7.probabilities();
    assert.ok(close(l7.low.win, 6 / 13) && close(l7.high.win, 6 / 13) && close(l7.seven.win, 1 / 13));
    assert.ok(close(l7.odd.win, 7 / 13) && close(l7.red.win, 0.5) && close(l7.line4.win, 3 / 13));
    const ud = TABLE_GAMES.updown7.probabilities();
    assert.ok(close(ud.down.win + ud.seven.win + ud.up.win, 1) && close(ud.picture.win, 3 / 13) && close(ud.spades.win, 0.25));
    const aaa = TABLE_GAMES.aaa.probabilities();
    assert.ok(close(aaa.amar.win, 6 / 13) && close(aaa.akbar.win, 4 / 13) && close(aaa.anthony.win, 3 / 13));
    const rb = TABLE_GAMES.redblack.probabilities();
    assert.ok(close(rb.red.win, 0.5) && close(rb.black.win, 0.5));
    assert.ok(close(rb.all_red.win, (26 * 25 * 24) / (52 * 51 * 50)));
    assert.ok(close(rb.suited.win, (12 / 51) * (11 / 50)));
    assert.ok(close(rb.pair.win, 1 - (48 / 51) * (44 / 50)));
    const mf = TABLE_GAMES.muflis.probabilities();
    assert.ok(close(mf.a.win, tp.a.win) && close(mf.tie.win, tp.tie.win) && close(mf.a_highcard.win, 16440 / 22100));
  });

  test("Muflis: the lowest hand wins", () => {
    const { muflis, teenpatti } = games.TABLE_GAMES;
    const cards = (...list) => list.map(([rank, suit]) => ({ rank, suit }));
    const score = (hand) => teenpatti.evaluate(hand).score;
    const low = cards([5, "spades"], [3, "hearts"], [2, "clubs"]);
    const trail = cards([1, "spades"], [1, "hearts"], [1, "clubs"]);
    const pair = cards([9, "spades"], [9, "hearts"], [4, "clubs"]);
    assert.ok(score(low) < score(trail), "5-3-2 beats a trail of aces");
    assert.ok(score(low) < score(pair), "high card beats a pair");
    // Every deal names the lower-scoring hand as the winner.
    for (let i = 0; i < 2000; i += 1) {
      const r = muflis.deal();
      const a = score(r.cards.a);
      const b = score(r.cards.b);
      assert.equal(r.winner, a < b ? "a" : b < a ? "b" : "tie");
      assert.equal(muflis.settle("a_highcard", r), r.classes.a === 0 ? "win" : "lose");
    }
  });
  test("the stored Teen Patti counts match a full recount of all 407,170,400 deals", () => {
    const counts = games.TABLE_GAMES.teenpatti.countHands();
    assert.deepEqual(counts, { deals: 407170400, aWins: 203359936, ties: 450528, pairPlusHands: 5660 });
  });

  test("every bet returns exactly the RTP and pays more than its stake", () => {
    for (const [key, game] of Object.entries(games.TABLE_GAMES)) {
      // Fixed payouts (Baccarat Live) are checked against the shoe in their own test.
      if (game.fixedOdds) continue;
      const p = game.probabilities();
      const odds = games.oddsFor(key, 0.93);
      for (const bet of game.bets) {
        // Tiered wins (Bozó's white row) are checked in their own test.
        if ((game.maxFactor?.(bet.key) ?? 1) > 1) continue;
        const expected = p[bet.key].win * odds[bet.key] + p[bet.key].push + p[bet.key].half / 2;
        assert.ok(Math.abs(expected - 0.93) < 1e-12, `${key} ${bet.key}`);
        assert.ok(odds[bet.key] > 1.01, `${key} ${bet.key} pays ${odds[bet.key]}`);
      }
    }
  });

  test("Teen Patti ranks hands in the right order", () => {
    const { evaluate } = games.TABLE_GAMES.teenpatti;
    const hand = (...cards) => evaluate(cards.map(([rank, suit]) => ({ rank, suit })));
    const trail = hand([2, "spades"], [2, "hearts"], [2, "clubs"]);
    const pureAKQ = hand([1, "hearts"], [13, "hearts"], [12, "hearts"]);
    const pureA23 = hand([1, "clubs"], [2, "clubs"], [3, "clubs"]);
    const pureKQJ = hand([13, "spades"], [12, "spades"], [11, "spades"]);
    const seq = hand([4, "spades"], [5, "hearts"], [6, "clubs"]);
    const colour = hand([2, "hearts"], [7, "hearts"], [9, "hearts"]);
    const pair = hand([5, "spades"], [5, "hearts"], [9, "clubs"]);
    const high = hand([1, "spades"], [9, "hearts"], [4, "clubs"]);
    const order = [trail, pureAKQ, pureA23, pureKQJ, seq, colour, pair, high].map((h) => h.score);
    for (let i = 1; i < order.length; i += 1) assert.ok(order[i - 1] > order[i], `position ${i}`);
    assert.equal(hand([5, "spades"], [5, "clubs"], [9, "hearts"]).score, pair.score, "same hand in other suits ties");
  });
});

describe("card tables", () => {
  test("the engine opens a round for every table", async () => {
    await step();
    for (const game of Object.keys(games.TABLE_GAMES)) {
      const round = await latest(game);
      assert.ok(round && round.status === "betting", game);
    }
  });

  for (const [key, outcomes] of Object.entries({
    dragontiger: ["dragon", "tiger", "tie"],
    dtl: ["dragon", "tiger", "lion"],
    andarbahar: ["andar", "bahar"],
    teenpatti: ["a", "b", "tie"],
    baccarat: ["player", "banker", "tie"],
    blackjack: ["player", "dealer", "push"],
    lucky7: ["low", "seven", "high"],
    muflis: ["a", "b", "tie"],
    aaa: ["amar", "akbar", "anthony"],
    updown7: ["down", "seven", "up"],
    redblack: ["red", "black"],
  })) {
    test(`${key}: forced results settle every bet by the rules`, async () => {
      const game = games.TABLE_GAMES[key];
      for (const outcome of outcomes) {
        const { user, token } = await app.makeUser(100000);
        const round = await bettingRound(key);
        let r = await app.api("POST", `/tables/admin/${key}/result`, { token: admin, body: { outcome } });
        assert.equal(r.status, 200, JSON.stringify(r.body));
        const placed = [];
        for (const bet of game.bets) {
          r = await app.api("POST", `/tables/${key}/bet`, { token, body: { key: bet.key, amount: 10 } });
          assert.equal(r.status, 200, `${bet.key}: ${JSON.stringify(r.body)}`);
          placed.push(r.body.data);
        }
        await app.api("POST", `/tables/${key}/bet`, { token, body: { key: game.bets[0].key, amount: 15 } });
        const settled = await closeBetting(key);
        assert.equal(settled.status, "settled");
        assert.equal(settled.round_no, round.round_no);
        assert.ok(game.outcomes.find((o) => o.key === outcome).test(settled.result), `${outcome} forced`);
        // Each bet's payout by the rules, and the wallet.
        const state = await app.api("GET", `/tables/${key}/state`, { token });
        let expectedBalance = 100000;
        for (const { key: betKey, odds } of placed) {
          const mine = state.body.data.mine.find((b) => b.key === betKey && b.round_no === round.round_no);
          const verdict = game.settle(betKey, settled.result);
          const multiplier = games.returnMultiplier(verdict, odds);
          assert.equal(mine.payout, round2(mine.amount * multiplier), `${betKey} ${verdict}`);
          expectedBalance += mine.payout - mine.amount;
        }
        assert.equal(await app.balance(user._id), round2(expectedBalance), `${key} ${outcome} wallet`);
        await nextRound(key);
      }
    });
  }

  test("Dragon Tiger: a tie gives back half of Dragon and Tiger bets", async () => {
    const { user, token } = await app.makeUser(1000);
    await bettingRound("dragontiger");
    await app.api("POST", "/tables/admin/dragontiger/result", { token: admin, body: { outcome: "tie" } });
    await app.api("POST", "/tables/dragontiger/bet", { token, body: { key: "dragon", amount: 100 } });
    await app.api("POST", "/tables/dragontiger/bet", { token, body: { key: "tiger", amount: 100 } });
    await closeBetting("dragontiger");
    assert.equal(await app.balance(user._id), 900, "800 left + 50 + 50");
  });

  test("clearing, betting after close, limits and admin checks", async () => {
    const { user, token } = await app.makeUser(5000);
    const key = "baccarat";
    await bettingRound(key);
    let r = await app.api("POST", `/tables/${key}/bet`, { token, body: { key: "player", amount: 100 } });
    await app.api("POST", `/tables/${key}/bet`, { token, body: { key: "tie", amount: 50 } });
    assert.equal(await app.balance(user._id), 4850);
    r = await app.api("POST", `/tables/${key}/clear`, { token });
    assert.equal(r.body.refund, 150);
    assert.equal(await app.balance(user._id), 5000);

    const bad = async (body, game = key) => (await app.api("POST", `/tables/${game}/bet`, { token, body })).status;
    assert.equal(await bad({ key: "nope", amount: 10 }), 400);
    assert.equal(await bad({ key: "player", amount: 5 }), 400, "minimum");
    assert.equal(await bad({ key: "player", amount: 20000 }), 400, "maximum");
    assert.equal(await bad({ key: "player", amount: 1.234 }), 400, "paise");
    assert.equal((await app.api("POST", "/tables/nogame/bet", { token, body: { key: "x", amount: 10 } })).status, 404);
    r = await app.api("PUT", `/tables/admin/${key}/config`, { token: admin, body: { max_win: 500 } });
    assert.equal(r.status, 200);
    assert.equal(await bad({ key: "tie", amount: 100 }), 400, "100 x 9.75 passes the 500 max win");
    await app.api("PUT", `/tables/admin/${key}/config`, { token: admin, body: { max_win: 500000 } });
    assert.equal((await app.api("PUT", `/tables/admin/${key}/config`, { token: admin, body: { rtp: 0.5 } })).status, 400, "a win would pay under the stake");
    assert.equal((await app.api("POST", `/tables/admin/${key}/result`, { token: admin, body: { outcome: "dragon" } })).status, 400, "not a baccarat result");

    await closeBetting(key);
    assert.equal(await bad({ key: "player", amount: 10 }), 400, "betting closed");
    assert.equal((await app.api("POST", `/tables/admin/${key}/result`, { token: admin, body: { outcome: "player" } })).status, 400, "no round taking bets");
    const players = await app.api("GET", "/tables/admin/overview", { token });
    assert.equal(players.status, 403);
  });

  test("parallel chips never overdraw", async () => {
    const { user, token } = await app.makeUser(100);
    await bettingRound("dtl");
    const all = await Promise.all(
      ["dragon", "tiger", "lion", "dragon_red", "tiger_red"].map((k) => app.api("POST", "/tables/dtl/bet", { token, body: { key: k, amount: 40 } })),
    );
    assert.equal(all.filter((r) => r.status === 200).length, 2);
    assert.equal(await app.balance(user._id), 20);
  });

  test("admin overview, rounds and round bets", async () => {
    let r = await app.api("GET", "/tables/admin/overview", { token: admin });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.length, Object.keys(games.TABLE_GAMES).length);
    r = await app.api("GET", "/tables/admin/teenpatti/rounds?page=1&limit=5", { token: admin });
    assert.ok(r.body.data.length >= 3);
    r = await app.api("GET", `/tables/admin/teenpatti/rounds/${r.body.data[0].round_no}/bets`, { token: admin });
    assert.equal(r.status, 200);
    assert.ok(r.body.data.length >= 5);
  });
});
