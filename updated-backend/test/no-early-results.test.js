// Nothing tells a player the result before the game shows it, and bet
// replies carry the player's wallet (so the site needn't re-read the
// profile after every bet).
const assert = require("node:assert/strict");
const path = require("path");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");
const { round2 } = require("../src/services/wallet.service");

let app;
before(async () => {
  app = await startApp();
});
after(async () => app.stop());

describe("bet replies carry the wallet and history", () => {
  test("an arcade play returns the wallet after it and its history row", async () => {
    const { user, token } = await app.makeUser(1000);
    const r = await app.api("POST", "/arcade/tikiquest/play", { token, body: { amount: 10, coins: 1, pick: 0 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.wallet.wallet_balance, await app.balance(user._id));
    assert.equal(r.body.wallet.wallet_balance, round2(1000 - 10 + r.body.data.payout));
    const row = r.body.data.history;
    assert.ok(row && row._id && row.game === "tikiquest" && row.status === "settled");
    assert.equal(row.state, undefined);
    const hist = await app.api("GET", "/arcade/tikiquest/history", { token });
    assert.equal(String(hist.body.data[0]._id), String(row._id));
  });

  test("a step game's start, act and collect carry the wallet; the finished game its row", async () => {
    const { user, token } = await app.makeUser(1000);
    let r = await app.api("POST", "/arcade/chickenroad/start", { token, body: { amount: 10, level: "easy" } });
    assert.equal(r.body.wallet.wallet_balance, 990);
    assert.equal(r.body.data.history, undefined);
    r = await app.api("POST", "/arcade/chickenroad/act", { token, body: { step: 0 } });
    if (r.body.data.status === "active") r = await app.api("POST", "/arcade/chickenroad/collect", { token });
    assert.equal(r.body.wallet.wallet_balance, await app.balance(user._id));
    assert.ok(r.body.data.history?._id);
  });

  test("a table bet and the table state carry the wallet", async () => {
    const engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
    await engine.tick();
    await engine.tick();
    const { token } = await app.makeUser(500);
    const bet = await app.api("POST", "/tables/rps/bet", { token, body: { key: "rock", amount: 50 } });
    assert.equal(bet.status, 200, JSON.stringify(bet.body));
    assert.equal(bet.body.wallet.wallet_balance, 450);
    const state = await app.api("GET", "/tables/rps/state", { token });
    assert.equal(state.body.wallet.wallet_balance, 450);
  });

  test("a refused bet carries no wallet", async () => {
    const { token } = await app.makeUser(5);
    const r = await app.api("POST", "/arcade/tikiquest/play", { token, body: { amount: 10, coins: 1, pick: 0 } });
    assert.equal(r.status, 400);
    assert.equal(r.body.wallet, undefined);
  });
});

describe("no result before the game shows it", () => {
  test("Aviator's round, as broadcast or fetched, never holds its crash point", () => {
    const { publicGame } = require(path.join(ROOT, "src/modules/games/aviator/aviator.state"));
    const shown = publicGame({ gameId: 7, gameStage: "waiting", gameFlyRange: 3.21, gameTime: new Date() });
    assert.equal(shown.gameFlyRange, undefined);
    assert.equal(shown.gameId, 7);
  });

  test("the retired Mines takes no bets (it sent the outcome with the bet)", async () => {
    const { user, token } = await app.makeUser(1000);
    const r = await app.api("POST", "/mines/betting", { token, body: { amount: 10, betType: 3 } });
    assert.equal(r.status, 410);
    assert.equal(r.body.loc, undefined);
    assert.equal(await app.balance(user._id), 1000);
  });

  test("step games hide what is still to come until the game ends", async () => {
    const { token } = await app.makeUser(1000);
    let r = await app.api("POST", "/arcade/fruittower/start", { token, body: { amount: 10 } });
    assert.equal(r.body.data.layout, null);
    r = await app.api("POST", "/arcade/mines/start", { token, body: { amount: 10, mines: 3 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.data.layout, null);
    r = await app.api("POST", "/arcade/balloonx/start", { token, body: { amount: 10 } });
    assert.equal(r.body.data.crash, null);
  });

  test("a live table's round carries no result while it takes bets", async () => {
    const engine = require(path.join(ROOT, "src/modules/games/table/table.engine"));
    await engine.tick();
    const { token } = await app.makeUser(100);
    for (const key of ["bozo", "magicdice", "luckyball", "nonstopmatch", "spinstrike"]) {
      const s = await app.api("GET", `/tables/${key}/state`, { token });
      if (s.body.data.round?.status === "betting") assert.equal(s.body.data.round.result, null, key);
    }
  });
});
