// The admin's Aviator crash point: it lands on the round it was meant for,
// even when set in the gap between a crash and the next round opening, and
// can't be set below what players have already seen.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let admin;
let state;
let redis;
before(async () => {
  app = await startApp();
  admin = await app.makeAdmin();
  state = require(path.join(ROOT, "src/modules/games/aviator/aviator.state"));
  redis = require(path.join(ROOT, "src/core/redis"));
});
after(async () => app.stop());

const Play = () => app.model("games/aviator/play.model");
const setPoint = (endRange) => app.api("POST", "/aviator/admin/set-plane-range-manually", { token: admin, body: { endRange } });

test("a crash point set just after a crash applies to the next round", async () => {
  await Play().deleteMany({});
  await Play().create({ gameId: 50, gameStage: "play", gameTime: new Date(), gameFlyRange: 1.5 });
  await redis.setKey(state.KEYS.gameId, 50);
  await redis.setKey(state.KEYS.stage, "waiting"); // crashed; round 51 not open yet
  await redis.setKey(state.KEYS.manualTarget, "");

  const r = await setPoint(2.5);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.match(r.body.message, /Round 51 will crash at 2.5×/);

  await state.openNextRound();
  assert.equal(Number(await redis.getKey(state.KEYS.gameId)), 51);
  assert.equal(Number(await redis.getKey(state.KEYS.endRange)), 2.5, "kept when the round opened");

  // Take-off uses it.
  await Play().updateOne({}, { gameTime: new Date(Date.now() - 60_000) });
  await state.cronTick();
  assert.equal(Number(await redis.getKey(state.KEYS.endRange)), 2.5);
  await redis.setKey(state.KEYS.flewAway, true); // end the flight...
  // ...and let the game open round 52 (5 s later) before the next test.
  for (let i = 0; i < 80 && Number(await redis.getKey(state.KEYS.gameId)) !== 52; i += 1) await new Promise((r) => setTimeout(r, 100));
  assert.equal(Number(await redis.getKey(state.KEYS.gameId)), 52);
  assert.equal(await redis.getKey(state.KEYS.manualTarget), "", "used once, then cleared");
});

test("a crash point for an earlier round is not carried over", async () => {
  await Play().deleteMany({});
  await Play().create({ gameId: 60, gameStage: "play", gameTime: new Date(), gameFlyRange: 3 });
  await redis.setKey(state.KEYS.gameId, 60);
  await redis.setKey(state.KEYS.manualTarget, 7);
  await redis.setKey(state.KEYS.manualFor, 60); // used by round 60
  await state.openNextRound();
  assert.equal(await redis.getKey(state.KEYS.manualTarget), "");
  assert.notEqual(Number(await redis.getKey(state.KEYS.endRange)), 7);
});

test("mid-flight, a point below the multiplier players saw is refused", async () => {
  await redis.setKey(state.KEYS.stage, "play");
  await redis.setKey(state.KEYS.multiplier, 3.1);
  const low = await setPoint(2.5);
  assert.equal(low.status, 400);
  assert.match(low.body.message, /already at 3.10×/);
  const high = await setPoint(4);
  assert.equal(high.status, 200, JSON.stringify(high.body));
  assert.equal(Number(await redis.getKey(state.KEYS.endRange)), 4);
  await redis.setKey(state.KEYS.stage, "waiting");
});

test("a flight whose loop stopped is resumed, and a missing next round is opened", async () => {
  // A round left "in the air" with no flight loop (as after the database
  // dropped out mid-flight): the next tick resumes it.
  await Play().deleteMany({});
  await Play().create({ gameId: 70, gameStage: "play", gameTime: new Date(), gameFlyRange: 2 });
  await redis.setKey(state.KEYS.gameId, 70);
  await redis.setKey(state.KEYS.stage, "play");
  await redis.setKey(state.KEYS.multiplier, 1.5);
  await redis.setKey(state.KEYS.endRange, 1.55);
  await redis.setKey(state.KEYS.flewAway, false);
  await state.cronTick();
  // It flies on to its crash point, then the next round opens by itself.
  for (let i = 0; i < 100 && Number(await redis.getKey(state.KEYS.gameId)) !== 71; i += 1) await new Promise((r) => setTimeout(r, 100));
  assert.equal(Number(await redis.getKey(state.KEYS.gameId)), 71, "flight finished and the next round opened");
  assert.equal((await Play().findOne().lean()).gameStage, "waiting");

  // Crashed but no next round scheduled (the opener failed): the tick opens it.
  await Play().updateOne({}, { gameStage: "play" });
  await redis.setKey(state.KEYS.stage, "waiting");
  await state.cronTick();
  for (let i = 0; i < 80 && Number(await redis.getKey(state.KEYS.gameId)) !== 72; i += 1) await new Promise((r) => setTimeout(r, 100));
  assert.equal(Number(await redis.getKey(state.KEYS.gameId)), 72);
});

test("a bet can be cancelled before take-off (refunded, then can't be cashed out), not after", async () => {
  await Play().deleteMany({});
  await Play().create({ gameId: 80, gameStage: "waiting", gameTime: new Date(), gameFlyRange: 3 });
  await redis.setKey(state.KEYS.gameId, 80);
  await redis.setKey(state.KEYS.stage, "waiting");
  const { user, token } = await app.makeUser(1000);
  const bet = (body) => app.api("POST", "/aviator/betting", { token, body });

  let r = await bet({ type: "bet", betAmount: 100 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await app.balance(user._id), 900);
  r = await bet({ type: "cancel", betAmount: 100 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await app.balance(user._id), 1000, "stake refunded");
  r = await bet({ type: "cancel", betAmount: 100 });
  assert.equal(r.status, 404, "nothing left to cancel");

  // In the air: no cancel; the cancelled bet can't be cashed out either.
  await bet({ type: "bet", betAmount: 50 });
  await Play().updateOne({}, { gameStage: "play" });
  await redis.setKey(state.KEYS.stage, "play");
  await redis.setKey(state.KEYS.cashoutAllowed, true);
  await redis.setKey(state.KEYS.multiplier, 2);
  r = await bet({ type: "cancel", betAmount: 50 });
  assert.equal(r.status, 400);
  r = await bet({ type: "cashout", betAmount: 100, multiplyNumbers: 1.5 });
  assert.equal(r.status, 404, "the cancelled ₹100 bet stays cancelled");
  r = await bet({ type: "cashout", betAmount: 50, multiplyNumbers: 1.5 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await app.balance(user._id), 1025, "950 + 50 × 1.5");
  await redis.setKey(state.KEYS.stage, "waiting");
});

test("auto cash-out: 2.00x at least, paid by the flight at its multiplier (by bet id, not amount)", async () => {
  // Round 90 opens with a 2.5x crash point set by the admin.
  await Play().deleteMany({});
  await Play().create({ gameId: 89, gameStage: "play", gameTime: new Date(), gameFlyRange: 1 });
  await redis.setKey(state.KEYS.gameId, 89);
  await redis.setKey(state.KEYS.stage, "waiting");
  await redis.setKey(state.KEYS.manualTarget, "");
  assert.equal((await setPoint(2.5)).status, 200);
  await state.openNextRound();
  assert.equal(Number(await redis.getKey(state.KEYS.gameId)), 90);
  const { user, token } = await app.makeUser(1000);
  const bet = (body) => app.api("POST", "/aviator/betting", { token, body });

  let r = await bet({ type: "bet", betAmount: 100, autoCashout: 1.5 });
  assert.equal(r.status, 400, "below 2.00x");
  assert.match(r.body.message, /2\.00x/);
  r = await bet({ type: "bet", betAmount: 100, autoCashout: 2 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const low = r.body.data._id;
  r = await bet({ type: "bet", betAmount: 100, autoCashout: 9 });
  const high = r.body.data._id;
  r = await bet({ type: "bet", betAmount: 100 }); // same amount, by hand
  const manual = r.body.data._id;
  assert.equal(await app.balance(user._id), 700);

  // Cancel by id takes back exactly that bet.
  r = await bet({ type: "cancel", betAmount: 100, betId: manual });
  assert.equal(r.status, 200);
  assert.equal(String(r.body.data._id), String(manual));
  assert.equal(await app.balance(user._id), 800);

  // Fly to 2.5x: the 2.00x auto is paid at 2.00x, the 9.00x one is lost.
  await Play().updateOne({}, { gameTime: new Date(Date.now() - 60_000) });
  await state.cronTick();
  for (let i = 0; i < 400 && (await redis.getKey(state.KEYS.stage)) === "play"; i += 1) await new Promise((res) => setTimeout(res, 100));
  assert.notEqual(await redis.getKey(state.KEYS.stage), "play", "the flight ended");

  const Bet = app.model("games/aviator/bet.model");
  const won = await Bet.findById(low).lean();
  assert.equal(won.cahsoutBeforeFlewAway, true);
  assert.equal(won.multiplyNumber, 2);
  assert.equal(won.winingAmount, 200);
  assert.equal((await Bet.findById(high).lean()).cahsoutBeforeFlewAway, false);
  assert.equal(await app.balance(user._id), 1000, "800 + 100 x 2.00");
});
