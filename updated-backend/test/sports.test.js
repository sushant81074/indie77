// The sportsbook integration: a signed-in player gets a sports token the
// sportsbook can verify, and the sportsbook's wallet instructions move money
// exactly once however often they are sent.
process.env.SPORTSBOOK_URL = "http://127.0.0.1:9"; // nothing listens: session notices just fail quietly

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { after, before, describe, test } = require("node:test");
const jwt = require("jsonwebtoken");

const { startApp } = require("./helpers");

let app;
before(async () => {
  app = await startApp();
});
after(async () => app.stop());

const KEY = { "x-sportsbook-key": "test-sportsbook-key" };
const id = () => crypto.randomUUID();
const wallet = (path, body, headers = KEY) => app.api("POST", `/sports/internal/wallet/${path}`, { body, headers });
const ledger = (userId) => app.model("wallet-transaction.model").find({ user_id: userId, game: "sports" }).sort({ createdAt: 1 }).lean();

describe("sports token", () => {
  test("a signed-in player gets a token only the sportsbook secret verifies", async () => {
    const player = await app.makeUser();
    const r = await app.api("POST", "/sports/session", { token: player.token, body: {} });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const claims = jwt.verify(r.body.data.token, "test-sports-token-secret", { algorithms: ["HS256"], audience: "sportsbook", issuer: "games-platform" });
    assert.equal(claims.sub, String(player.user._id));
    assert.equal(claims.role, "player");
    assert.equal(claims.tid, "default");
    assert.ok(claims.sid);
    assert.equal(r.body.data.url, "http://127.0.0.1:9");
    // It is not a platform token: this API's own secret does not verify it.
    assert.throws(() => jwt.verify(r.body.data.token, "test-secret"));
    // And it does not sign a player in here.
    const misuse = await app.api("GET", "/user/profile", { token: r.body.data.token, plain: true });
    assert.equal(misuse.status, 401);
  });

  test('"{host}" in the sportsbook address becomes the host the app reached this API by', async () => {
    const config = require("../src/config/env");
    const fixed = config.sportsbook.url;
    config.sportsbook.url = "{proto}://{host}:4200";
    try {
      const player = await app.makeUser();
      const r = await app.api("POST", "/sports/session", { token: player.token, body: {} });
      assert.equal(r.body.data.url, "http://127.0.0.1:4200");
      assert.equal(r.body.data.path, "/socket.io");
    } finally {
      config.sportsbook.url = fixed;
    }
  });

  test("signed-out callers get nothing, admins get an admin token", async () => {
    assert.equal((await app.api("POST", "/sports/session", { body: {} })).status, 401);
    const admin = await app.makeAdmin();
    const r = await app.api("POST", "/sports/admin/session", { token: admin, body: {} });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const claims = jwt.verify(r.body.data.token, "test-sports-token-secret");
    assert.equal(claims.role, "admin");
    // The admin's token names this panel's client, so the sportsbook shows it that client only.
    assert.equal(claims.tid, "default");
    const player = await app.makeUser();
    assert.equal((await app.api("POST", "/sports/admin/session", { token: player.token, body: {} })).status, 403);
  });
});

describe("sportsbook wallet", () => {
  test("needs the sportsbook's own key", async () => {
    const body = { tx_id: id(), user_id: "x", bet_id: id(), amount: 10 };
    assert.equal((await wallet("debit", body, {})).status, 403);
    assert.equal((await wallet("debit", body, { "x-sportsbook-key": "wrong" })).status, 403);
    // The general internal key does not open these routes.
    assert.equal((await wallet("debit", body, { "x-internal-key": "test-internal-key" })).status, 403);
  });

  test("a debit applies once however often it is sent, then a win pays once", async () => {
    const player = await app.makeUser(1000);
    const userId = String(player.user._id);
    const bet = id();
    const debit = { tx_id: id(), user_id: userId, bet_id: bet, amount: 250.5, note: "India v Australia · Match Odds · India" };

    const first = await wallet("debit", debit);
    assert.equal(first.status, 200);
    assert.deepEqual({ status: first.body.status, balance: first.body.data.balance }, { status: true, balance: 749.5 });
    const again = await wallet("debit", debit);
    assert.equal(again.body.data.balance, 749.5);
    assert.equal(again.body.data.duplicate, true);
    assert.equal(await app.balance(userId), 749.5);

    const win = { tx_id: id(), user_id: userId, bet_id: bet, amount: 500, kind: "WIN" };
    assert.equal((await wallet("credit", win)).body.data.balance, 1249.5);
    assert.equal((await wallet("credit", win)).body.data.balance, 1249.5);
    assert.equal(await app.balance(userId), 1249.5);

    const rows = await ledger(userId);
    assert.deepEqual(rows.map((r) => [r.amount_type, r.amount, r.transaction_type, r.wallet_type]), [["dr", 250.5, "bet_amount", "main"], ["cr", 500, "winning_amount", "main"]]);
    assert.ok(rows.every((r) => r.bet === rows[0].bet && r.bet.startsWith("SportsBet:")));
    assert.equal(rows[0].note, debit.note);
    const record = await app.model("sports-bet.model").findOne({ ref: bet }).lean();
    assert.deepEqual({ status: record.status, amount: record.amount, payout: record.payout }, { status: "won", amount: 250.5, payout: 500 });
  });

  test("not enough balance is refused for good and takes nothing", async () => {
    const player = await app.makeUser(100);
    const userId = String(player.user._id);
    const debit = { tx_id: id(), user_id: userId, bet_id: id(), amount: 100.01 };
    const r = await wallet("debit", debit);
    assert.deepEqual({ status: r.status, ok: r.body.status, code: r.body.code }, { status: 200, ok: false, code: "INSUFFICIENT_FUNDS" });
    assert.equal((await wallet("debit", debit)).body.code, "INSUFFICIENT_FUNDS");
    assert.equal(await app.balance(userId), 100);
    assert.equal((await wallet("debit", { tx_id: id(), user_id: "000000000000000000000000", bet_id: id(), amount: 5 })).body.code, "USER_NOT_FOUND");
    assert.equal((await wallet("debit", { tx_id: id(), user_id: userId, bet_id: id(), amount: 1.005 })).body.code, "BAD_AMOUNT");
  });

  test("the bonus wallet is never used for sports", async () => {
    const player = await app.makeUser(100);
    const userId = String(player.user._id);
    await app.model("user.model").updateOne({ _id: userId }, { $set: { bonus_wallet_balance: 500 } });
    assert.equal((await wallet("debit", { tx_id: id(), user_id: userId, bet_id: id(), amount: 105 })).body.code, "INSUFFICIENT_FUNDS");
  });

  test("a void returns the stake; a loss moves no money and closes the bet", async () => {
    const player = await app.makeUser(1000);
    const userId = String(player.user._id);
    const [voided, lost] = [id(), id()];
    await wallet("debit", { tx_id: id(), user_id: userId, bet_id: voided, amount: 200 });
    await wallet("debit", { tx_id: id(), user_id: userId, bet_id: lost, amount: 300 });
    assert.equal((await wallet("credit", { tx_id: id(), user_id: userId, bet_id: voided, amount: 200, kind: "REFUND" })).body.data.balance, 700);
    assert.equal((await wallet("credit", { tx_id: id(), user_id: userId, bet_id: lost, amount: 0, kind: "WIN" })).body.data.balance, 700);
    const records = await app.model("sports-bet.model").find({ ref: { $in: [voided, lost] } }).lean();
    assert.equal(records.find((r) => r.ref === voided).status, "refunded");
    assert.equal(records.find((r) => r.ref === lost).status, "lost");
    assert.equal((await ledger(userId)).length, 3);
  });

  test("a cancel pays back an applied debit once, and blocks one that has not arrived", async () => {
    const player = await app.makeUser(1000);
    const userId = String(player.user._id);

    const applied = { tx_id: id(), user_id: userId, bet_id: id(), amount: 400 };
    await wallet("debit", applied);
    const cancel = { tx_id: id(), target_tx_id: applied.tx_id, user_id: userId, bet_id: applied.bet_id };
    const c1 = await wallet("cancel", cancel);
    assert.deepEqual({ balance: c1.body.data.balance, refunded: c1.body.data.refunded }, { balance: 1000, refunded: true });
    assert.equal((await wallet("cancel", cancel)).body.data.balance, 1000);
    assert.equal((await wallet("cancel", { ...cancel, tx_id: id() })).body.data.refunded, false);
    assert.equal(await app.balance(userId), 1000);

    // The cancel overtakes its debit: the late debit must not apply.
    const late = { tx_id: id(), user_id: userId, bet_id: id(), amount: 150 };
    assert.equal((await wallet("cancel", { tx_id: id(), target_tx_id: late.tx_id, user_id: userId, bet_id: late.bet_id })).body.data.refunded, false);
    assert.equal((await wallet("debit", late)).body.code, "CANCELLED");
    assert.equal(await app.balance(userId), 1000);
  });

  test("sports bets show on the statement and cannot be voided from here", async () => {
    const player = await app.makeUser(1000);
    const userId = String(player.user._id);
    const bet = id();
    await wallet("debit", { tx_id: id(), user_id: userId, bet_id: bet, amount: 100, note: "Test · Market · Pick" });
    const admin = await app.makeAdmin();
    const list = await app.api("GET", `/admin/bets?player=${userId}`, { token: admin });
    assert.equal(list.status, 200, JSON.stringify(list.body));
    const row = list.body.rows.find((b) => String(b.bet).startsWith("SportsBet:"));
    assert.ok(row, JSON.stringify(list.body).slice(0, 400));
    assert.equal(row.result, "in_play");
    assert.equal(row.game_name, "Sports");
    const refused = await app.api("POST", "/admin/bets/void", { token: admin, body: { bet: row.bet, reason: "Trying from the wrong place" } });
    assert.equal(refused.status, 400);
    assert.match(refused.body.message, /Sports section/);
    assert.equal(await app.balance(userId), 900);
  });

  test("an instruction for another sportsbook client is refused and moves nothing", async () => {
    const player = await app.makeUser(500);
    const userId = String(player.user._id);
    const debit = { tx_id: id(), user_id: userId, bet_id: id(), amount: 100 };
    const other = await wallet("debit", debit, { ...KEY, "x-sportsbook-tenant": "someone-else" });
    assert.equal(other.status, 403);
    assert.equal(other.body.code, undefined); // not a business refusal: the sportsbook retries it
    assert.equal(await app.balance(userId), 500);
    // Named as this panel's client (SPORTS_TENANT_ID, "default" here) it applies, as it does with no name at all.
    const own = await wallet("debit", debit, { ...KEY, "x-sportsbook-tenant": "default" });
    assert.equal(own.body.data.balance, 400);
  });

  test("a panel with its own SPORTS_TENANT_ID names it in admin tokens and accepts only its own instructions", async () => {
    const config = require("../src/config/env");
    const fixed = config.sportsbook.tenant;
    config.sportsbook.tenant = "acme-games";
    try {
      const r = await app.api("POST", "/sports/admin/session", { token: await app.makeAdmin(), body: {} });
      assert.equal(jwt.verify(r.body.data.token, "test-sports-token-secret").tid, "acme-games");
      const player = await app.makeUser(300);
      const userId = String(player.user._id);
      const debit = { tx_id: id(), user_id: userId, bet_id: id(), amount: 50 };
      assert.equal((await wallet("debit", debit, { ...KEY, "x-sportsbook-tenant": "default" })).status, 403);
      assert.equal((await wallet("debit", debit, { ...KEY, "x-sportsbook-tenant": "acme-games" })).body.data.balance, 250);
    } finally {
      config.sportsbook.tenant = fixed;
    }
  });

  test("the balance can be read", async () => {
    const player = await app.makeUser(321.25);
    const r = await app.api("POST", "/sports/internal/wallet/balance", { body: { user_id: String(player.user._id) }, headers: KEY });
    assert.equal(r.body.data.balance, 321.25);
  });
});

describe("sports money (admin)", () => {
  const staff = async (role) => {
    const admin = await app.model("admin.model").create({ name: `Staff ${role}`, email: `${role}${Date.now()}${Math.random()}@test.local`, password: "x", status: true, role });
    return app.signIn(admin, "admin");
  };

  test("lists stakes, wins and refunds with totals for any reading role", async () => {
    const player = await app.makeUser(1000);
    const userId = String(player.user._id);
    const won = id();
    const voided = id();
    const from = new Date(Date.now() - 1000).toISOString();
    await wallet("debit", { tx_id: id(), user_id: userId, bet_id: won, amount: 100, note: "Stake A" });
    await wallet("credit", { tx_id: id(), user_id: userId, bet_id: won, amount: 250, kind: "WIN" });
    await wallet("debit", { tx_id: id(), user_id: userId, bet_id: voided, amount: 40 });
    await wallet("credit", { tx_id: id(), user_id: userId, bet_id: voided, amount: 40, kind: "REFUND" });

    const q = `from=${encodeURIComponent(from)}&player=${userId}`;
    const r = await app.api("GET", `/admin/sports/money?${q}`, { token: await app.makeAdmin() });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const d = r.body.data;
    assert.deepEqual(d.totals, { stakes: 140, stake_count: 2, wins: 250, win_count: 1, refunds: 40, refund_count: 1, house: -150, players: 1 });
    assert.deepEqual(d.rows.map((x) => [x.kind, x.amount]), [["refund", 40], ["stake", 40], ["win", 250], ["stake", 100]]);
    assert.equal(d.rows[3].note, "Stake A");
    assert.equal(d.rows[0].player.id, userId);
    assert.equal(d.days.length, 1);
    assert.deepEqual({ stakes: d.days[0].stakes, wins: d.days[0].wins, refunds: d.days[0].refunds, bets: d.days[0].bets, house: d.days[0].house }, { stakes: 140, wins: 250, refunds: 40, bets: 2, house: -150 });

    // One kind only; the totals still cover everything.
    const wins = (await app.api("GET", `/admin/sports/money?${q}&type=win`, { token: await app.makeAdmin() })).body.data;
    assert.deepEqual(wins.rows.map((x) => x.kind), ["win"]);
    assert.equal(wins.total, 1);
    assert.equal(wins.totals.stakes, 140);

    // A manager reads it; an agent does not.
    assert.equal((await app.api("GET", `/admin/sports/money?${q}`, { token: await staff("manager") })).status, 200);
    assert.equal((await app.api("GET", `/admin/sports/money?${q}`, { token: await staff("agent") })).status, 403);
    assert.equal((await app.api("GET", `/admin/sports/money?${q}`, { token: player.token })).status, 403);
  });
});
