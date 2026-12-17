// The admin dashboard's reports: every game is listed and counted, from the wallet ledger.
const assert = require("node:assert/strict");
const { after, before, describe, test } = require("node:test");

const { startApp } = require("./helpers");

let app;
let admin;
before(async () => {
  app = await startApp();
  admin = await app.makeAdmin();
});
after(async () => app.stop());

const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const graph = (game) => app.api("GET", `/admin/fetch-graph-data?gameName=${game}&startDate=${day}&endDate=${day}`, { token: admin });
const allKeys = () => require("../src/modules/games/shared/game-switch").GAMES.map((g) => g.key);

describe("house profit by day", () => {
  before(async () => {
    const wallet = require("../src/services/wallet.service");
    const { user } = await app.makeUser(10000);
    const id = String(user._id);
    // A crash game, a multiplayer board, a dealer table and a slot: stakes, wins, a refund, a void.
    await wallet.debit(id, 100, "bet_amount", { game: "jetx", bet: "CrashBet:1" });
    await wallet.credit(id, 40, "winning_amount", true, { game: "jetx", bet: "CrashBet:1" });
    await wallet.debit(id, 200, "bet_amount", { game: "ludolive", bet: "BoardEntry:1" });
    await wallet.credit(id, 50, "winning_amount", true, { game: "ludolive", bet: "BoardEntry:1" });
    await wallet.debit(id, 300, "bet_amount", { game: "casinowar", bet: "DealerBet:1" });
    await wallet.credit(id, 100, "bet_refund", true, { game: "casinowar", bet: "DealerBet:1" });
    await wallet.debit(id, 10, "bet_amount", { game: "win-go", bet: "ColorBetting:1" });
    await wallet.credit(id, 10, "bet_void", true, { game: "win-go", bet: "ColorBetting:1" });
    // Not bets: never part of a game's profit.
    await wallet.credit(id, 5000, "direct_credit", true, {});
  });

  test("offers every game on the platform, by name and without doubles", async () => {
    const { status, body } = await graph("all");
    assert.equal(status, 200, JSON.stringify(body));
    const listed = new Set(body.games.map((g) => g.key));
    assert.deepEqual(allKeys().filter((key) => !listed.has(key)), []);
    assert.equal(new Set(body.games.map((g) => g.name)).size, body.games.length, "each name once");
  });

  test("adds every game together, boards and dealer tables too", async () => {
    const { body } = await graph("all");
    assert.deepEqual(body.data, [{ _id: day, totalBetAmount: 510, totalWinningAmount: 100, totalProfit: 410 }]);
  });

  test("reads one game", async () => {
    const one = async (game) => (await graph(game)).body.data;
    assert.deepEqual(await one("ludolive"), [{ _id: day, totalBetAmount: 200, totalWinningAmount: 50, totalProfit: 150 }]);
    assert.deepEqual(await one("casinowar"), [{ _id: day, totalBetAmount: 200, totalWinningAmount: 0, totalProfit: 200 }]);
    assert.deepEqual(await one("win-go"), [{ _id: day, totalBetAmount: 10, totalWinningAmount: 10, totalProfit: 0 }]);
    assert.deepEqual(await one("plinko"), []);
  });

  test("every listed game can be asked for; older apps' names still work; others are refused", async () => {
    for (const key of allKeys()) assert.equal((await graph(key)).status, 200, key);
    assert.equal((await graph("crashGames")).body.data[0].totalBetAmount, 100);
    assert.equal((await graph("colorGame")).body.data[0].totalBetAmount, 10);
    for (const bad of ["nope", "constructor", ""]) assert.equal((await graph(bad)).status, 400, bad);
  });

  test("the dashboard's bets by game agree", async () => {
    const { body } = await app.api("GET", "/admin/fetch-dashboard-count", { token: admin });
    const { byGame, totalBetAmount, todayBetAmount } = body.DashboardData.Betting_Data;
    assert.equal(totalBetAmount, 510);
    assert.equal(todayBetAmount, 510);
    assert.deepEqual(byGame.map((g) => [g.key, g.amount]), [["casinowar", 200], ["ludolive", 200], ["jetx", 100], ["win-go", 10]]);
  });

  test("the bets page offers every game", async () => {
    const { body } = await app.api("GET", "/admin/bets", { token: admin });
    const listed = new Set(body.games.map((g) => g.key));
    assert.deepEqual(allKeys().filter((key) => !listed.has(key)), []);
  });

  test("browsers may remember the permission check", async () => {
    const r = await fetch(`${app.base ?? app.origin + "/api/v1"}/panel-status`, { method: "OPTIONS", headers: { Origin: "http://localhost:5173", "Access-Control-Request-Method": "GET" } });
    assert.equal(r.headers.get("access-control-max-age"), "86400");
  });
});

test("a panel with no commission plan saved yet gets an empty list, not an error", async () => {
  const r = await app.api("GET", "/admin/fetch-commission-setting", { token: admin });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.data, []);
});
