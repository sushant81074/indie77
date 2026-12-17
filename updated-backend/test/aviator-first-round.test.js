// A new client's database is empty: Aviator must open its first round itself,
// fly it, and go on to the next one.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let state;
let redis;
before(async () => {
  app = await startApp();
  state = require(path.join(ROOT, "src/modules/games/aviator/aviator.state"));
  redis = require(path.join(ROOT, "src/core/redis"));
});
after(async () => app.stop());

const Play = () => app.model("games/aviator/play.model");
const Round = () => app.model("games/aviator/total-bets.model");
const until = async (check) => {
  for (let i = 0; i < 100; i += 1) {
    if (await check()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
};

test("with no round in the database, Aviator opens round 1 and plays on", async () => {
  await Play().deleteMany({});
  await Round().deleteMany({});
  // Two ticks at once (a slow database) still make one round.
  await Promise.all([state.cronTick(), state.cronTick()]);
  const games = await Play().find().lean();
  assert.equal(games.length, 1);
  assert.equal(games[0].gameId, "1");
  assert.equal(games[0].gameStage, "waiting");
  assert.ok(games[0].gameFlyRange >= 1);
  assert.equal(await Round().countDocuments({ gameId: 1 }), 1);

  // Betting time over: it takes off, and after the crash round 2 opens.
  await Play().updateOne({}, { gameTime: new Date(Date.now() - 60_000) });
  await state.cronTick();
  assert.equal((await Play().findOne().lean()).gameStage, "play");
  assert.equal(await redis.getKey(state.KEYS.stage), "play");
  await redis.setKey(state.KEYS.flewAway, true);
  assert.ok(await until(async () => (await Play().findOne().lean()).gameId === "2"), "round 2 opened");
});

test("with old rounds but no current one, it carries on from the last number", async () => {
  await Play().deleteMany({});
  await Round().create({ gameId: 70 });
  await state.cronTick();
  assert.equal((await Play().findOne().lean()).gameId, "71");
});
