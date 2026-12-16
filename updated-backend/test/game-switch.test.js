// The admin's on/off switch: switching a game off refuses new moves and
// refunds every open bet in full (crash flights, card tables, step games,
// the older round games), with a statement line; bets are never both paid
// and refunded; switching back on reopens the game.
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
let admin;
let crashEngine;
let tableEngine;
const step = async (engine) => {
  await engine.tick();
  await engine.tick();
};
const Txn = () => app.model("wallet-transaction.model");
const switchTo = (game, on, reason) => app.api("PUT", `/game-switch/admin/${game}`, { token: admin, body: { on, reason } });

before(async () => {
  app = await startApp();
  admin = await app.makeAdmin();
  crashEngine = require(path.join(ROOT, "src/modules/games/crash/crash.engine"));
  tableEngine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
});
after(async () => app.stop());

describe("game switch", () => {
  test("lists every game, on by default; players see the same", async () => {
    const r = await app.api("GET", "/game-switch/admin", { token: admin });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const keys = r.body.data.map((g) => g.key);
    for (const key of ["aviator", "jetx", "rider", "balloonx", "findthestone", "dragontiger", "bankersdeal", "win-go", "k3", "mines", "keno", "plinko", "roulette"]) assert.ok(keys.includes(key), key);
    assert.ok(r.body.data.every((g) => g.on));
    const { token } = await app.makeUser(100);
    const open = await app.api("GET", "/game-switch", { token });
    assert.equal(open.body.data.jetx, true);
    assert.equal((await app.api("PUT", "/game-switch/admin/jetx", { token, body: { on: false } })).status, 403, "players can't switch games");
  });

  test("crash: a flight in the air is voided and its open bets refunded", async () => {
    const Round = app.model("games/crash/round.model");
    await step(crashEngine);
    const { user, token } = await app.makeUser(1000);
    let r = await app.api("POST", "/crash/jetx/bet", { token, body: { amount: 100, slot: 1 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    r = await app.api("POST", "/crash/jetx/bet", { token, body: { amount: 40, slot: 2 } });
    assert.equal(await app.balance(user._id), 860);
    // Take off.
    const round = await Round.findOne({ game: "jetx" }).sort({ round_no: -1 }).lean();
    await Round.updateOne({ _id: round._id }, { $set: { betting_ends_at: new Date(Date.now() - 10), crash_point: 50 } });
    crashEngine.refresh("jetx");
    await step(crashEngine);
    assert.equal((await Round.findById(round._id)).status, "flying");

    r = await switchTo("jetx", false, "Payout glitch");
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(r.body.data.refunded, { count: 2, amount: 140, players: 1 });
    assert.match(r.body.message, /Refunded 2 open bets/);
    assert.equal(await app.balance(user._id), 1000, "both stakes back");
    assert.equal((await Round.findById(round._id)).status, "void");

    const lines = await Txn().find({ user_id: user._id, transaction_type: "game_refund" }).lean();
    assert.equal(lines.length, 2);
    assert.match(lines[0].note, /JetX had an issue and is down/);
    assert.match(lines[0].note, /Sorry for the inconvenience/);
    assert.equal(lines[0].game, "jetx");
    const statement = await app.api("GET", "/user/wallet-transactions", { token });
    assert.ok(JSON.stringify(statement.body).includes("had an issue"), "the player's statement shows the note");

    // Off: no bets, no cash-outs, no new rounds.
    const bet = await app.api("POST", "/crash/jetx/bet", { token, body: { amount: 10, slot: 1 } });
    assert.equal(bet.status, 400);
    assert.equal(bet.body.code, "GAME_OFF");
    await step(crashEngine);
    assert.equal((await Round.findOne({ game: "jetx" }).sort({ round_no: -1 })).round_no, round.round_no, "no new round while off");

    // Back on: a new round opens and bets are taken.
    assert.equal((await switchTo("jetx", true)).status, 200);
    await Round.updateOne({ _id: round._id }, { $set: { updatedAt: new Date(Date.now() - 10000) } }, { timestamps: false });
    crashEngine.refresh("jetx");
    await step(crashEngine);
    const next = await Round.findOne({ game: "jetx" }).sort({ round_no: -1 }).lean();
    assert.equal(next.round_no, round.round_no + 1);
    assert.equal((await app.api("POST", "/crash/jetx/bet", { token, body: { amount: 10, slot: 1 } })).status, 200);
  });

  test("step games: a game in progress is refunded and can't be continued", async () => {
    const { user, token } = await app.makeUser(500);
    let r = await app.api("POST", "/arcade/mines/start", { token, body: { amount: 120, mines: 3 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const play = await app.model("games/arcade/play.model").findById(r.body.data._id).lean();
    const safe = Array.from({ length: 25 }, (_, i) => i).find((i) => !play.state.layout.includes(i));
    r = await app.api("POST", "/arcade/mines/act", { token, body: { step: 0, tile: safe } });
    assert.equal(r.body.data.status, "active");
    const goal = await app.api("POST", "/goal/start", { token, body: { amount: 80, difficulty: "easy" } });
    assert.equal(goal.status, 200, JSON.stringify(goal.body));
    assert.equal(await app.balance(user._id), 300);

    assert.equal((await switchTo("mines", false)).body.data.refunded.amount, 120);
    assert.equal((await switchTo("goal", false)).body.data.refunded.amount, 80);
    assert.equal(await app.balance(user._id), 500);
    assert.equal((await app.model("games/arcade/play.model").findById(play._id)).status, "refunded");
    for (const [url, body] of [
      ["/arcade/mines/act", { step: 1, tile: 0 }],
      ["/arcade/mines/collect", {}],
      ["/arcade/mines/start", { amount: 10, mines: 3 }],
      ["/goal/collect", {}],
    ]) {
      const res = await app.api("POST", url, { token, body });
      assert.equal(res.status, 400, url);
      assert.equal(res.body.code, "GAME_OFF", url);
    }
    // Other games are unaffected.
    assert.equal((await app.api("POST", "/arcade/coinflip/start", { token, body: { amount: 10 } })).status, 200);
    await switchTo("mines", true);
    await switchTo("goal", true);
    assert.equal((await app.api("POST", "/arcade/mines/start", { token, body: { amount: 10, mines: 3 } })).status, 200);
  });

  test("card tables: open bets on the round refunded; closing from settings refunds too", async () => {
    await step(tableEngine);
    const { user, token } = await app.makeUser(1000);
    let r = await app.api("POST", "/tables/dragontiger/bet", { token, body: { key: "dragon", amount: 100 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    r = await app.api("POST", "/tables/baccarat/bet", { token, body: { key: "player", amount: 50 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(await app.balance(user._id), 850);
    // Switch off one table; the other is closed through its settings (the same refund).
    assert.equal((await switchTo("dragontiger", false)).body.data.refunded.amount, 100);
    r = await app.api("PUT", "/tables/admin/baccarat/config", { token: admin, body: { enabled: false } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(await app.balance(user._id), 1000);
    // The engine closes the open rounds without dealing or paying them.
    const Round = app.model("games/table/round.model");
    for (const game of ["dragontiger", "baccarat"]) tableEngine.refresh(game);
    await step(tableEngine);
    for (const game of ["dragontiger", "baccarat"]) {
      const round = await Round.findOne({ game }).sort({ round_no: -1 }).lean();
      assert.equal(round.status, "closed", `${game}: closed, not dealt`);
      assert.equal(round.result, null);
    }
    assert.equal(await app.balance(user._id), 1000, "refunded bets are never also paid");
    // Back on: a new round opens for bets.
    const before = (await Round.findOne({ game: "dragontiger" }).sort({ round_no: -1 }).lean()).round_no;
    await switchTo("dragontiger", true);
    await switchTo("baccarat", true);
    await step(tableEngine);
    const next = await Round.findOne({ game: "dragontiger" }).sort({ round_no: -1 }).lean();
    assert.equal(next.round_no, before + 1);
    assert.equal(next.status, "betting");
  });

  test("older round games: the open round is voided, every bet refunded with its fee, never settled", async () => {
    const now = Date.now();
    const Room = app.model("games/dragon-tiger/room.model");
    const Bet = app.model("games/dragon-tiger/betting.model");
    const { user } = await app.makeUser(0);
    const { user: other } = await app.makeUser(0);
    const room = await Room.create({ room_id: 77, room_start_time: now - 20000, room_close_time: now + 10000, room_bet_close_time: now + 5000 });
    await Bet.create([
      { room_id: room._id, user_id: user._id, choose_option_id: 1, bet_amount: 98, platform_service_amt: 2 },
      { room_id: room._id, user_id: other._id, choose_option_id: 3, bet_amount: 49, platform_service_amt: 1 },
    ]);
    const r = await switchTo("dragon-tiger", false, "Dealer feed down");
    assert.deepEqual(r.body.data.refunded, { count: 2, amount: 150, players: 2 });
    assert.equal(await app.balance(user._id), 100);
    assert.equal(await app.balance(other._id), 50);
    assert.equal((await Room.findById(room._id)).voided, true);

    // When its time comes the round is not settled and nobody is paid again.
    await Room.updateOne({ _id: room._id }, { $set: { room_bet_close_time: now - 1000 } });
    await require(path.join(ROOT, "src/modules/games/dragon-tiger/dragon-tiger.service")).declareResults();
    assert.equal((await Room.findById(room._id)).winner_option, 0);
    assert.equal(await app.balance(user._id), 100);
    assert.equal(await app.balance(other._id), 50);

    const { token } = await app.makeUser(100);
    const bet = await app.api("POST", "/dragon-tiger/betting", { token, body: { room: 77, amount: 10, option: 1 } });
    assert.equal(bet.body.code, "GAME_OFF");
    await switchTo("dragon-tiger", true);
  });

  test("unknown games and bad bodies are refused", async () => {
    assert.equal((await switchTo("nope", false)).status, 404);
    assert.equal((await app.api("PUT", "/game-switch/admin/jetx", { token: admin, body: { on: "off" } })).status, 400);
  });
});
