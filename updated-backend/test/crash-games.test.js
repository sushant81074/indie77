// Crash games: betting, cash-outs (by hand and automatic), the next-round
// queue, cancelling, admin crash points and crash-now, 5X Aviator
// predictions, limits, and that every rupee is accounted for. Flights are
// driven by moving their timestamps and running the engine's step.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let engine;
let math;
let admin;
const Round = () => app.model("games/crash/round.model");

// One engine step (the test process holds the engine's lease).
const step = async () => {
  await engine.tick();
  await engine.tick();
};
const latest = (game) => Round().findOne({ game }).sort({ round_no: -1 }).lean();

// Moves the flight on: to take-off, to a multiplier, or past its crash.
const takeOff = async (game) => {
  const round = await latest(game);
  await Round().updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
  engine.refresh(game);
  await step();
  return latest(game);
};
const flyTo = async (game, multiplier) => {
  const round = await latest(game);
  await Round().updateOne({ _id: round._id }, { $set: { started_at: new Date(Date.now() - math.timeToReach(multiplier) - 30) } });
  engine.refresh(game);
  await step();
};
const crashOut = async (game) => {
  const round = await latest(game);
  await Round().updateOne({ _id: round._id }, { $set: { started_at: new Date(Date.now() - math.timeToReach(round.crash_point) - 50) } });
  engine.refresh(game);
  await step();
  return Round().findById(round._id).lean();
};
// After a crash: skip the pause and open the next round.
const nextRound = async (game) => {
  const round = await latest(game);
  await Round().updateOne({ _id: round._id }, { $set: { crashed_at: new Date(Date.now() - 10000) } });
  engine.refresh(game);
  await step();
  return latest(game);
};

before(async () => {
  app = await startApp();
  engine = require(path.join(ROOT, "src/modules/games/crash/crash.engine"));
  math = require(path.join(ROOT, "src/modules/games/crash/crash.math"));
  admin = await app.makeAdmin();
});
after(async () => app.stop());

describe("crash games", () => {
  test("the engine opens a round for every game with nobody playing", async () => {
    await step();
    for (const game of ["jetx", "aviatorx", "blastoff", "crashroyale", "aviator5x", "cricketx"]) {
      const round = await latest(game);
      assert.ok(round, game);
      assert.equal(round.status, "betting");
    }
  });

  test("bets, auto cash-out, manual cash-out and the crash settle to the rupee", async () => {
    const { user, token } = await app.makeUser(10000);
    let r = await app.api("POST", "/crash/jetx/bet", { token, body: { amount: 100, slot: 1, autoCashout: 2 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    r = await app.api("POST", "/crash/jetx/bet", { token, body: { amount: 50, slot: 2 } });
    assert.equal(r.status, 200);
    r = await app.api("POST", "/crash/jetx/bet", { token, body: { amount: 50, slot: 2 } });
    assert.equal(r.status, 400, "one bet per panel per round");
    assert.equal(await app.balance(user._id), 9850);

    r = await app.api("POST", "/crash/admin/jetx/next-crash", { token: admin, body: { crashPoint: 3 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal((await latest("jetx")).crash_point, 3, "applies to the round still taking bets");

    const flying = await takeOff("jetx");
    assert.equal(flying.status, "flying");
    await flyTo("jetx", 2.5);
    const state = await app.api("GET", "/crash/jetx/state", { token });
    const auto = state.body.data.mine.find((b) => b.slot === 1);
    assert.equal(auto.status, "won");
    assert.equal(auto.cashout_at, 2);
    assert.equal(auto.payout, 200);
    assert.equal(state.body.data.round.crash_point, null, "players don't see the crash point in flight");

    const manual = state.body.data.mine.find((b) => b.slot === 2);
    r = await app.api("POST", "/crash/jetx/cashout", { token, body: { betId: manual._id } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.ok(r.body.data.cashout_at >= 2.5 && r.body.data.cashout_at < 3, String(r.body.data.cashout_at));
    const manualPayout = r.body.data.payout;
    r = await app.api("POST", "/crash/jetx/cashout", { token, body: { betId: manual._id } });
    assert.equal(r.status, 400, "cash out once");

    const crashed = await crashOut("jetx");
    assert.equal(crashed.status, "crashed");
    assert.equal(crashed.crash_point, 3);
    assert.equal(crashed.staked, 150);
    assert.equal(crashed.paid, 200 + manualPayout);
    assert.equal(await app.balance(user._id), 9850 + 200 + manualPayout);
  });

  test("a bet without a cash-out is lost at the crash; too-late cash-outs are refused", async () => {
    const game = "blastoff";
    const { user, token } = await app.makeUser(1000);
    await app.api("POST", `/crash/admin/${game}/next-crash`, { token: admin, body: { crashPoint: 1.5 } });
    const placed = await app.api("POST", `/crash/${game}/bet`, { token, body: { amount: 100, slot: 1 } });
    await takeOff(game);
    const round = await latest(game);
    // Past the crash time, before the engine has noticed.
    await Round().updateOne({ _id: round._id }, { $set: { started_at: new Date(Date.now() - math.timeToReach(1.5) - 500) } });
    const late = await app.api("POST", `/crash/${game}/cashout`, { token, body: { betId: placed.body.data._id } });
    assert.equal(late.status, 400);
    engine.refresh(game);
    await step();
    assert.equal(await app.balance(user._id), 900);
  });

  test("bets made in flight join the next round and can be cancelled before it starts", async () => {
    const game = "aviatorx";
    const { user, token } = await app.makeUser(1000);
    await takeOff(game);
    const flying = await latest(game);
    let r = await app.api("POST", `/crash/${game}/bet`, { token, body: { amount: 100, slot: 1 } });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.round_no, flying.round_no + 1);
    assert.match(r.body.message, /next round/);
    r = await app.api("POST", `/crash/${game}/bet`, { token, body: { amount: 100, slot: 2 } });
    assert.equal(await app.balance(user._id), 800);
    r = await app.api("POST", `/crash/${game}/cancel`, { token, body: { betId: r.body.data._id } });
    assert.equal(r.status, 200);
    assert.equal(await app.balance(user._id), 900, "refunded");

    await crashOut(game);
    const next = await nextRound(game);
    assert.equal(next.round_no, flying.round_no + 1);
    const state = await app.api("GET", `/crash/${game}/state`, { token });
    assert.ok(
      state.body.data.bets.some((b) => b.amount === 100),
      "the queued bet is on the new round",
    );
    await takeOff(game);
    const cancel = await app.api("POST", `/crash/${game}/cancel`, { token, body: { betId: state.body.data.mine[0]._id } });
    assert.equal(cancel.status, 400, "no cancelling after take-off");
  });

  test("admin crash-now ends the flight at its current multiplier", async () => {
    const game = "blastoff";
    const { token } = await app.makeUser(1000);
    await crashOut(game).catch(() => {});
    let round = await latest(game);
    if (round.status !== "betting") round = await nextRound(game);
    await app.api("POST", `/crash/admin/${game}/next-crash`, { token: admin, body: { crashPoint: 50 } });
    await app.api("POST", `/crash/${game}/bet`, { token, body: { amount: 100, slot: 1 } });
    await takeOff(game);
    await flyTo(game, 1.8);
    const r = await app.api("POST", `/crash/admin/${game}/crash-now`, { token: admin });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    await step();
    const ended = await latest(game);
    assert.equal(ended.status, "crashed");
    assert.ok(ended.crash_point >= 1.8 && ended.crash_point < 2.5, String(ended.crash_point));
    assert.equal(ended.paid, 0);
  });

  test("a queued crash point is used once, then flights are random again", async () => {
    const game = "crashroyale";
    await takeOff(game);
    let r = await app.api("POST", `/crash/admin/${game}/next-crash`, { token: admin, body: { crashPoint: 7.77 } });
    assert.equal(r.status, 200);
    await crashOut(game);
    const next = await nextRound(game);
    assert.equal(next.crash_point, 7.77);
    assert.equal(next.set_by_admin, true);
    r = await app.api("GET", "/crash/admin/overview", { token: admin });
    assert.equal(r.body.data.find((g) => g.key === game).next_crash, null);
  });

  test("5X Aviator settles over/under predictions at their exact odds", async () => {
    const game = "aviator5x";
    const { user, token } = await app.makeUser(1000);
    let round = await latest(game);
    if (round.status !== "betting") round = await nextRound(game);
    await app.api("POST", `/crash/admin/${game}/next-crash`, { token: admin, body: { crashPoint: 1.5 } });
    let r = await app.api("POST", `/crash/${game}/bet`, { token, body: { amount: 100, slot: 1, side: "under", target: 2 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const underOdds = r.body.data.prediction.odds;
    assert.ok(Math.abs(underOdds - 0.93 / (1 - 0.93 / 2)) < 1e-9);
    r = await app.api("POST", `/crash/${game}/bet`, { token, body: { amount: 100, slot: 2, side: "over", target: 2 } });
    assert.equal(r.body.data.prediction.odds, 2, "over pays exactly the target at the default return");
    r = await app.api("POST", `/crash/${game}/cashout`, { token, body: { betId: r.body.data._id } });
    assert.equal(r.status, 400, "no cash-out on predictions");
    await takeOff(game);
    await crashOut(game);
    const expected = Math.round(100 * underOdds * 100) / 100;
    assert.equal(await app.balance(user._id), 800 + expected);
  });

  test("limits and bad bets are refused", async () => {
    const { token } = await app.makeUser(100000);
    const bad = async (game, body) => (await app.api("POST", `/crash/${game}/bet`, { token, body })).status;
    assert.equal(await bad("jetx", { amount: 5, slot: 1 }), 400, "below minimum");
    assert.equal(await bad("jetx", { amount: 50000, slot: 1 }), 400, "above maximum");
    assert.equal(await bad("jetx", { amount: 10.555, slot: 1 }), 400, "paise only");
    assert.equal(await bad("jetx", { amount: 10, slot: 3 }), 400, "slot");
    assert.equal(await bad("jetx", { amount: 10, slot: 1, autoCashout: 1 }), 400, "auto below 2");
    assert.equal(await bad("jetx", { amount: 10, slot: 1, autoCashout: 1.99 }), 400, "2.00x is the lowest auto cash-out");
    assert.equal(await bad("aviator5x", { amount: 10, slot: 1, side: "sideways", target: 2 }), 400);
    assert.equal(await bad("aviator5x", { amount: 10, slot: 1, side: "under", target: 50 }), 400, "under 50x pays under 1.01x");
    assert.equal((await app.api("POST", "/crash/nogame/bet", { token, body: { amount: 10 } })).status, 404);

    let r = await app.api("PUT", "/crash/admin/jetx/config", { token: admin, body: { max_win: 500 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    r = await app.api("POST", "/crash/jetx/bet", { token, body: { amount: 100, slot: 1, autoCashout: 50 } });
    assert.equal(r.body.data.auto_cashout, 5, "cashes out by the maximum win");
    assert.equal(await bad("jetx", { amount: 1000, slot: 2 }), 400, "can't even reach 1.01x under the cap");
    await app.api("PUT", "/crash/admin/jetx/config", { token: admin, body: { max_win: 500000, enabled: false } });
    assert.equal(await bad("jetx", { amount: 10, slot: 2 }), 400, "closed");
    r = await app.api("PUT", "/crash/admin/jetx/config", { token: admin, body: { rtp: 1.2 } });
    assert.equal(r.status, 400, "RTP above 99%");
    await app.api("PUT", "/crash/admin/jetx/config", { token: admin, body: { enabled: true } });
  });

  test("parallel bets never overdraw", async () => {
    const { user, token } = await app.makeUser(250);
    const all = await Promise.all(
      [1, 2, 1, 2, 1, 2].map((slot, i) => app.api("POST", `/crash/${["jetx", "blastoff", "aviatorx"][i % 3]}/bet`, { token, body: { amount: 100, slot } })),
    );
    assert.equal(all.filter((r) => r.status === 200).length, 2);
    assert.equal(await app.balance(user._id), 50);
  });

  test("admin rounds and round bets list", async () => {
    let r = await app.api("GET", "/crash/admin/jetx/rounds?page=1&limit=5", { token: admin });
    assert.equal(r.status, 200);
    assert.ok(r.body.data.length >= 1);
    r = await app.api("GET", `/crash/admin/jetx/rounds/${r.body.data[0].round_no}/bets`, { token: admin });
    assert.equal(r.status, 200);
    const { token } = await app.makeUser(100);
    assert.equal((await app.api("GET", "/crash/admin/overview", { token })).status, 403, "players can't use admin tools");
  });
});
