// Market Rush: two lines, Back and Lay, fly in the same round from 1.00x at
// the same rate, each crashing at its own point. A player backs either or
// both from each of two panels (four bets a round); each line's crash
// settles only its own bets, the other line flies on, and the round ends
// once both are down. Flights are driven by moving their timestamps.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

const GAME = "marketrush";
let app;
let engine;
let math;
let admin;
const Round = () => app.model("games/crash/round.model");
const Bet = () => app.model("games/crash/bet.model");

const step = async () => {
  await engine.tick();
  await engine.tick();
};
const latest = () => Round().findOne({ game: GAME }).sort({ round_no: -1 }).lean();
const takeOff = async () => {
  const round = await latest();
  await Round().updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10) } });
  engine.refresh(GAME);
  await step();
  return latest();
};
/** Puts the flight at `multiplier` (both lines rise together). */
const flyTo = async (multiplier) => {
  const round = await latest();
  await Round().updateOne({ _id: round._id }, { $set: { started_at: new Date(Date.now() - math.timeToReach(multiplier) - 30) } });
  engine.refresh(GAME);
  await step();
  return latest();
};
const nextRound = async () => {
  const round = await latest();
  await Round().updateOne({ _id: round._id }, { $set: { crashed_at: new Date(Date.now() - 10000) } });
  engine.refresh(GAME);
  await step();
  return latest();
};
/** A fresh round taking bets, with these crash points. */
const freshRound = async (a, b) => {
  let round = await latest();
  // Ends whatever round is open (both lines at 1.00x) and opens the next.
  if (round.status === "betting") round = await takeOff();
  if (round.status === "flying") {
    await Round().updateOne({ _id: round._id }, { $set: { crash_point: 1, crash_point_b: 1 } });
    engine.refresh(GAME);
    await step();
  }
  round = await nextRound();
  await Round().updateOne({ _id: round._id }, { $set: { crash_point: a, crash_point_b: b } });
  engine.refresh(GAME);
  return latest();
};
const bet = (token, body) => app.api("POST", `/crash/${GAME}/bet`, { token, body });
const cashout = (token, betId) => app.api("POST", `/crash/${GAME}/cashout`, { token, body: { betId } });

before(async () => {
  app = await startApp();
  engine = require(path.join(ROOT, "src/modules/games/crash/crash.engine"));
  math = require(path.join(ROOT, "src/modules/games/crash/crash.math"));
  admin = await app.makeAdmin();
  await step();
});
after(async () => app.stop());

describe("Market Rush", () => {
  test("each round draws a crash point for each line, at most 1000x, hidden until that line crashes", async () => {
    const round = await latest();
    assert.ok(round.crash_point >= 1 && round.crash_point <= 1000);
    assert.ok(round.crash_point_b >= 1 && round.crash_point_b <= 1000);
    const { token } = await app.makeUser(100);
    const state = (await app.api("GET", `/crash/${GAME}/state`, { token })).body.data;
    assert.equal(state.round.dual, true);
    assert.equal(state.round.crash_point, null);
    assert.equal(state.round.crash_point_b, null);
    // The cap keeps every line's return at the RTP up to 1000x.
    assert.equal(math.crashPoint(0.96, 0.999999, 1000), 1000);
  });

  test("four bets a round: Back and Lay on each of two panels; a line is required", async () => {
    await freshRound(5, 5);
    const { user, token } = await app.makeUser(1000);
    assert.match((await bet(token, { amount: 10, slot: 1 })).body.message, /Back or Lay/);
    for (const slot of [1, 2]) for (const line of ["a", "b"]) assert.equal((await bet(token, { amount: 10, slot, line })).status, 200);
    const again = await bet(token, { amount: 10, slot: 1, line: "a" });
    assert.match(again.body.message, /already backs Back/);
    assert.equal(await app.balance(user._id), 960);
    const mine = (await app.api("GET", `/crash/${GAME}/state`, { token })).body.data.mine;
    assert.deepEqual(mine.map((b) => `${b.slot}${b.line}`).sort(), ["1a", "1b", "2a", "2b"]);
  });

  test("the lines crash on their own: Lay crashing settles only Lay; Back flies on and can still be collected", async () => {
    await freshRound(6, 2);
    const { user, token } = await app.makeUser(1000);
    const back = (await bet(token, { amount: 100, slot: 1, line: "a" })).body.data;
    const lay = (await bet(token, { amount: 100, slot: 1, line: "b" })).body.data;
    const autoLay = (await bet(token, { amount: 50, slot: 2, line: "b", autoCashout: 2 })).body.data;
    await takeOff();
    // Past Lay's 2.00x: Lay is down, Back is not.
    let round = await flyTo(3);
    assert.equal(round.status, "flying");
    assert.equal(round.b_crashed, true);
    assert.equal(round.a_crashed, false);
    const bets = new Map((await Bet().find({ user: user._id }).lean()).map((b) => [String(b._id), b]));
    assert.equal(bets.get(lay._id).status, "lost");
    // The auto collect at exactly the crash point is paid.
    assert.equal(bets.get(autoLay._id).status, "won");
    assert.equal(bets.get(autoLay._id).payout, 100);
    assert.equal(bets.get(back._id).status, "active");
    const state = (await app.api("GET", `/crash/${GAME}/state`, { token })).body.data;
    assert.equal(state.round.crash_point_b, 2);
    assert.equal(state.round.crash_point, null);
    assert.equal(state.round.b_crashed, true);
    // Collecting the crashed line is refused; the flying one pays.
    assert.match((await cashout(token, lay._id)).body.message, /./);
    const won = await cashout(token, back._id);
    assert.equal(won.status, 200, JSON.stringify(won.body));
    assert.ok(won.body.data.cashout_at >= 3 && won.body.data.cashout_at < 6);
    // Back crashes too: the round is over.
    round = await flyTo(7);
    assert.equal(round.status, "crashed");
    assert.equal(round.a_crashed, true);
    assert.equal(round.staked, 250);
    assert.equal(await app.balance(user._id), 1000 - 250 + 100 + won.body.data.payout);
  });

  test("both lines can crash at 1.00x: every bet loses; history shows both results", async () => {
    await freshRound(1, 1);
    const { user, token } = await app.makeUser(100);
    await bet(token, { amount: 20, slot: 1, line: "a" });
    await bet(token, { amount: 20, slot: 1, line: "b" });
    await takeOff();
    await step();
    const round = await latest();
    assert.equal(round.status, "crashed");
    assert.equal(await app.balance(user._id), 60);
    await nextRound();
    const state = (await app.api("GET", `/crash/${GAME}/state`, { token })).body.data;
    assert.deepEqual(
      { a: state.history[0].crash_point, b: state.history[0].crash_point_b },
      { a: 1, b: 1 }
    );
    const mine = (await app.api("GET", `/crash/${GAME}/my-bets`, { token })).body.data;
    assert.ok(mine.every((b) => b.status === "lost" && b.crash_point === 1));
  });

  test("the admin sets each line's crash point and can crash one line now", async () => {
    await freshRound(50, 50);
    const lay = await app.api("POST", `/crash/admin/${GAME}/next-crash`, { token: admin, body: { crashPoint: 3.5, line: "b" } });
    assert.equal(lay.status, 200, JSON.stringify(lay.body));
    assert.match(lay.body.message, /Lay line/);
    let round = await latest();
    assert.equal(round.crash_point_b, 3.5);
    assert.equal(round.crash_point, 50);
    const tooHigh = await app.api("POST", `/crash/admin/${GAME}/next-crash`, { token: admin, body: { crashPoint: 2000 } });
    assert.match(tooHigh.body.message, /1000x/);
    await takeOff();
    await flyTo(1.5);
    const now = await app.api("POST", `/crash/admin/${GAME}/crash-now`, { token: admin, body: { line: "a" } });
    assert.equal(now.status, 200, JSON.stringify(now.body));
    await step();
    round = await latest();
    assert.equal(round.a_crashed, true);
    assert.equal(round.b_crashed, false);
    const overview = (await app.api("GET", "/crash/admin/overview", { token: admin })).body.data.find((g) => g.key === GAME);
    assert.equal(overview.round.crash_point_b, 3.5);
  });
});
