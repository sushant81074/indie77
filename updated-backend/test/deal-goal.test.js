// Banker's Deal and Goal: exact maths, every way a bet can end paid to the
// paisa with the wallet agreeing, and the rules around them.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let admin;
let engine;
let dealMath;
let goalMath;
const { round2 } = require("../src/services/wallet.service");
const Round = () => app.model("games/deal/round.model");
const Bet = () => app.model("games/deal/bet.model");
const Goal = () => app.model("games/goal/round.model");

before(async () => {
  app = await startApp();
  admin = await app.makeAdmin();
  engine = require(path.join(ROOT, "src/modules/games/deal/deal.engine"));
  dealMath = require(path.join(ROOT, "src/modules/games/deal/deal.math"));
  goalMath = require(path.join(ROOT, "src/modules/games/goal/goal.math"));
});
after(async () => app.stop());

// ---- Banker's Deal helpers: move a round along its schedule ----
const latest = () => Round().findOne().sort({ round_no: -1 }).lean();
const step = async () => {
  engine.refresh();
  await engine.tick();
  await engine.tick();
};
const bettingRound = async () => {
  let round = await latest();
  if (round?.status === "settled") await Round().updateOne({ _id: round._id }, { $set: { next_at: new Date(Date.now() - 10) } });
  if (!round || round.status !== "betting") await step();
  round = await latest();
  assert.equal(round.status, "betting");
  return round;
};
const startPlay = async () => {
  const round = await latest();
  await Round().updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
  await step();
  return Round().findById(round._id).lean();
};
/** Puts the round `ms` into its schedule. */
const jumpTo = async (ms) => {
  const round = await latest();
  await Round().updateOne({ _id: round._id }, { $set: { started_at: new Date(Date.now() - ms) } });
  await step();
  return Round().findById(round._id).lean();
};

describe("Banker's Deal maths", () => {
  test("the cases average exactly 1 and the schedule has three offers", () => {
    const { CASES, PLAN, average } = dealMath;
    assert.equal(CASES.length, 12);
    assert.ok(Math.abs(average(CASES) - 1) < 1e-15);
    assert.equal(PLAN.opens.length, 11);
    assert.deepEqual(
      PLAN.offers.map((o) => o.opened),
      [4, 7, 9],
    );
  });

  test("every offer is exactly what keeping the case is worth", () => {
    // Over every featured case (all equally likely), for a fixed opening of
    // the others: the average final value of the closed cases is the offer.
    const { CASES, newLayout, offerFor } = dealMath;
    for (let trial = 0; trial < 200; trial += 1) {
      const layout = newLayout();
      for (const opened of [4, 7, 9]) {
        const open = new Set(layout.order.slice(0, opened));
        const closed = layout.values.map((v, i) => [v, i]).filter(([, i]) => !open.has(i));
        const keepWorth = (0.93 * closed.reduce((s, [v]) => s + v, 0)) / closed.length;
        assert.ok(Math.abs(offerFor(layout, opened, 0.93) - keepWorth) < 1e-12);
      }
      assert.deepEqual(
        [...layout.values].sort((a, b) => a - b),
        [...CASES].sort((a, b) => a - b),
      );
      assert.ok(!layout.order.includes(layout.featured) && layout.order.length === 11);
    }
    // A forced featured value lands in the featured case.
    for (const value of CASES) {
      const forced = newLayout(value);
      assert.equal(forced.values[forced.featured], value);
    }
  });
});

describe("Banker's Deal", () => {
  test("deal at each stage, keep to the end, clear: every payout and wallet exact", async () => {
    await bettingRound();
    const players = await Promise.all([0, 1, 2, 3, 4].map(() => app.makeUser(10000)));
    const stakes = [100, 250, 75.5, 60, 40];
    for (const [i, { token }] of players.entries()) {
      const r = await app.api("POST", "/deal/bet", { token, body: { amount: stakes[i] } });
      assert.equal(r.status, 200, JSON.stringify(r.body));
    }
    // Player 4 adds chips then clears them all.
    await app.api("POST", "/deal/bet", { token: players[4].token, body: { amount: 10 } });
    assert.equal((await app.api("POST", "/deal/clear", { token: players[4].token })).body.refund, 50);
    assert.equal(await app.balance(players[4].user._id), 10000);
    assert.equal((await app.api("POST", "/deal/admin/result", { token: admin, body: { value: 3 } })).status, 200);

    let round = await startPlay();
    assert.equal(round.status, "playing");
    assert.equal(round.values[round.featured], 3, "the admin's featured value");
    // No offer before the first stage has opened.
    assert.equal((await app.api("POST", "/deal/accept", { token: players[0].token })).status, 400);

    // Players 0, 1 and 2 deal at stages 1, 2 and 3; player 3 keeps.
    for (const [stage, offer] of dealMath.PLAN.offers.entries()) {
      round = await jumpTo(offer.from + 500);
      const { token, user } = players[stage];
      const state = await app.api("GET", "/deal/state", { token });
      assert.equal(state.body.data.round.offer.stage, stage);
      assert.equal(state.body.data.round.opened.length, offer.opened);
      const expectedOffer = dealMath.offerFor(round, offer.opened, 0.93);
      assert.ok(Math.abs(state.body.data.round.offer.value - expectedOffer) < 1e-12);
      const r = await app.api("POST", "/deal/accept", { token });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      assert.equal(r.body.data.payout, round2(stakes[stage] * expectedOffer));
      assert.equal(await app.balance(user._id), round2(10000 - stakes[stage] + r.body.data.payout));
      assert.equal((await app.api("POST", "/deal/accept", { token })).status, 400, "only once");
    }
    // Between offers: nothing to accept.
    round = await jumpTo(dealMath.PLAN.offers[0].to + 100);
    assert.equal((await app.api("POST", "/deal/accept", { token: players[3].token })).status, 400);

    // The end: the kept bet gets the featured case.
    round = await jumpTo(dealMath.PLAN.total + 50);
    assert.equal(round.status, "settled");
    const kept = await Bet().findOne({ round_no: round.round_no, user: players[3].user._id }).lean();
    assert.equal(kept.status, "settled");
    assert.equal(kept.payout, round2(60 * 0.93 * 3));
    assert.equal(await app.balance(players[3].user._id), round2(10000 - 60 + 60 * 0.93 * 3));
    // Round totals match the bets.
    const bets = await Bet()
      .find({ round_no: round.round_no, status: { $in: ["dealt", "settled"] } })
      .lean();
    assert.equal(round.bets, 4);
    assert.equal(round.staked, round2(bets.reduce((s, b) => s + b.amount, 0)));
    assert.equal(round.paid, round2(bets.reduce((s, b) => s + b.payout, 0)));
    // The public view now shows the featured value; the next round opens after the pause.
    const state = await app.api("GET", "/deal/state", { token: players[3].token });
    assert.ok(Math.abs(state.body.data.round.featured_value - 3 * 0.93) < 1e-12);
    const mine = await app.api("GET", "/deal/my-bets", { token: players[0].token });
    assert.equal(mine.body.data[0].status, "dealt");
  });

  test("rules: betting window, limits, no peeking at unopened cases, admin checks", async () => {
    const { user, token } = await app.makeUser(1000);
    await bettingRound();
    const bad = async (body) => (await app.api("POST", "/deal/bet", { token, body })).status;
    assert.equal(await bad({ amount: 5 }), 400, "minimum");
    assert.equal(await bad({ amount: 20000 }), 400, "maximum");
    assert.equal(await bad({ amount: 1.234 }), 400, "paise");
    assert.equal(await bad({ amount: 2000 }), 400, "balance");
    assert.equal((await app.api("POST", "/deal/admin/result", { token: admin, body: { value: 7 } })).status, 400, "not a case value");
    assert.equal((await app.api("POST", "/deal/admin/result", { token, body: { value: 1 } })).status, 403);
    assert.equal(await bad({ amount: 100 }), 200);
    let state = await app.api("GET", "/deal/state", { token });
    assert.equal(state.body.data.round.featured_case, null, "nothing laid out while betting");
    await startPlay();
    assert.equal(await bad({ amount: 100 }), 400, "betting closed");
    assert.equal((await app.api("POST", "/deal/clear", { token })).status, 400);
    await jumpTo(dealMath.PLAN.opens[1] + 10);
    state = await app.api("GET", "/deal/state", { token });
    const view = state.body.data.round;
    assert.equal(view.opened.length, 2, "only the cases opened so far");
    assert.equal(view.featured_value, null, "featured value hidden");
    assert.ok(!JSON.stringify(state.body).includes('"values"'), "no layout in the public state");
    assert.equal(await app.balance(user._id), 900);
    const overview = await app.api("GET", "/deal/admin/overview", { token: admin });
    assert.equal(overview.status, 200);
    assert.equal(overview.body.data.round.values.length, 12);
    await jumpTo(dealMath.PLAN.total + 50);
    const rounds = await app.api("GET", "/deal/admin/rounds", { token: admin });
    assert.ok(rounds.body.data.length >= 2);
  });

  test("parallel accepts pay once", async () => {
    const { user, token } = await app.makeUser(1000);
    await bettingRound();
    await app.api("POST", "/deal/bet", { token, body: { amount: 100 } });
    await startPlay();
    const round = await jumpTo(dealMath.PLAN.offers[0].from + 100);
    const results = await Promise.all([0, 1, 2, 3].map(() => app.api("POST", "/deal/accept", { token })));
    assert.equal(results.filter((r) => r.status === 200).length, 1);
    const offer = dealMath.offerFor(round, dealMath.PLAN.offers[0].opened, 0.93);
    assert.equal(await app.balance(user._id), round2(900 + round2(100 * offer)));
    await jumpTo(dealMath.PLAN.total + 50);
    assert.equal(await app.balance(user._id), round2(900 + round2(100 * offer)), "not paid again at the end");
  });
});

describe("Goal", () => {
  const safeRow = (defenders) => [0, 1, 2, 3].find((r) => !defenders.includes(r));
  const blockedRow = (defenders) => defenders[0];

  test("ladder maths: each kick at fair odds, edge taken once", () => {
    const { ladder, stepOdds } = goalMath;
    assert.equal(stepOdds("easy"), 4 / 3);
    assert.equal(stepOdds("medium"), 2);
    assert.equal(stepOdds("hard"), 4);
    for (const d of ["easy", "medium", "hard"]) {
      const l = ladder(d, 0.93);
      // Expected return of collecting after k columns: P(survive k) x multiplier = rtp.
      l.forEach((m, k) => assert.ok(Math.abs(m * (1 / stepOdds(d)) ** (k + 1) - 0.93) < 1e-12, `${d} ${k + 1}`));
    }
    for (let i = 0; i < 500; i += 1) {
      for (const [d, n] of Object.entries(goalMath.DIFFICULTIES)) {
        const layout = goalMath.layDefenders(d);
        assert.equal(layout.length, goalMath.COLUMNS);
        for (const col of layout) assert.ok(col.length === n && new Set(col).size === n && col.every((r) => r >= 0 && r < goalMath.ROWS));
      }
    }
  });

  test("clear columns and collect, lose to a defender, score a goal: paid exactly", async () => {
    const { user, token } = await app.makeUser(10000);
    // Collect after 3 columns on medium.
    let r = await app.api("POST", "/goal/start", { token, body: { amount: 123.45, difficulty: "medium" } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.data.defenders, null, "defenders hidden");
    let game = await Goal().findById(r.body.data._id).lean();
    assert.equal((await app.api("POST", "/goal/collect", { token })).status, 400, "nothing to collect yet");
    for (let c = 0; c < 3; c += 1) {
      r = await app.api("POST", "/goal/kick", { token, body: { row: safeRow(game.defenders[c]), column: c } });
      assert.equal(r.body.data.cleared, c + 1);
      assert.equal(r.body.data.blocked, false);
    }
    r = await app.api("POST", "/goal/collect", { token });
    assert.equal(r.body.data.payout, round2(123.45 * 0.93 * 8));
    assert.deepEqual(r.body.data.defenders, game.defenders, "revealed at the end");
    let balance = round2(10000 - 123.45 + r.body.data.payout);
    assert.equal(await app.balance(user._id), balance);

    // A defender in column 2 on hard.
    r = await app.api("POST", "/goal/start", { token, body: { amount: 50, difficulty: "hard" } });
    game = await Goal().findById(r.body.data._id).lean();
    await app.api("POST", "/goal/kick", { token, body: { row: safeRow(game.defenders[0]), column: 0 } });
    r = await app.api("POST", "/goal/kick", { token, body: { row: blockedRow(game.defenders[1]), column: 1 } });
    assert.equal(r.body.data.status, "lost");
    assert.equal(r.body.data.blocked, true);
    assert.equal(r.body.data.payout, 0);
    balance = round2(balance - 50);
    assert.equal(await app.balance(user._id), balance);

    // All six columns on easy: the goal pays by itself.
    r = await app.api("POST", "/goal/start", { token, body: { amount: 80, difficulty: "easy" } });
    game = await Goal().findById(r.body.data._id).lean();
    for (let c = 0; c < 6; c += 1) r = await app.api("POST", "/goal/kick", { token, body: { row: safeRow(game.defenders[c]), column: c } });
    assert.equal(r.body.data.status, "collected");
    assert.equal(r.body.data.payout, round2(80 * 0.93 * (4 / 3) ** 6));
    balance = round2(balance - 80 + r.body.data.payout);
    assert.equal(await app.balance(user._id), balance);
    const history = await app.api("GET", "/goal/history", { token });
    assert.equal(history.body.data.length, 3);
  });

  test("rules: one game at a time, limits, the maximum win, parallel kicks", async () => {
    const { user, token } = await app.makeUser(100000);
    const bad = async (body) => (await app.api("POST", "/goal/start", { token, body })).status;
    assert.equal(await bad({ amount: 100, difficulty: "insane" }), 400);
    assert.equal(await bad({ amount: 5, difficulty: "easy" }), 400);
    assert.equal(await bad({ amount: 1.234, difficulty: "easy" }), 400);
    assert.equal((await app.api("POST", "/goal/kick", { token, body: { row: 0, column: 0 } })).status, 400, "no game");
    assert.equal(await bad({ amount: 100, difficulty: "hard" }), 200);
    assert.equal(await bad({ amount: 100, difficulty: "easy" }), 400, "one game at a time");
    assert.equal((await app.api("POST", "/goal/kick", { token, body: { row: 9, column: 0 } })).status, 400, "bad row");
    assert.equal((await app.api("POST", "/goal/kick", { token, body: { row: 0, column: 3 } })).status, 400, "wrong column");
    const game = await Goal().findOne({ user: user._id, status: "active" }).lean();
    const kicks = await Promise.all([0, 1, 2, 3].map(() => app.api("POST", "/goal/kick", { token, body: { row: safeRow(game.defenders[0]), column: 0 } })));
    const moved = await Goal().findById(game._id).lean();
    assert.equal(moved.cleared, 1, "the same kick sent four times moves one column");
    assert.equal(kicks.filter((k) => k.status === 200).length, 1);
    await app.api("POST", "/goal/collect", { token });
    assert.equal(await app.balance(user._id), round2(100000 - 100 + round2(100 * 0.93 * 4)));

    // Maximum win: on hard with a low cap, the game pays out where the next kick would pass it.
    await app.api("PUT", "/goal/admin/config", { token: admin, body: { max_win: 2000 } });
    let r = await app.api("POST", "/goal/start", { token, body: { amount: 100, difficulty: "hard" } });
    const capped = await Goal().findById(r.body.data._id).lean();
    r = await app.api("POST", "/goal/kick", { token, body: { row: safeRow(capped.defenders[0]), column: 0 } });
    r = await app.api("POST", "/goal/kick", { token, body: { row: safeRow(capped.defenders[1]), column: 1 } });
    // 100 x 0.93 x 16 = 1488 now; the next kick (5952) passes 2000, so it was paid out.
    assert.equal(r.body.data.status, "collected");
    assert.equal(r.body.data.payout, 1488);
    await app.api("PUT", "/goal/admin/config", { token: admin, body: { max_win: 500000 } });
    const games = await app.api("GET", "/goal/admin/games", { token: admin });
    assert.equal(games.status, 200);
    assert.ok(games.body.summary.games >= 2);
  });
});
