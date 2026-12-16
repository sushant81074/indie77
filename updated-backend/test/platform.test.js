// The provider's control panel: signed requests (refused when stale,
// replayed, forged or for another panel), acting as the panel's admin, the
// lock / suspend switch and the business report.
const assert = require("node:assert/strict");
const crypto = require("crypto");
const path = require("path");
const { after, before, describe, test } = require("node:test");

process.env.PLATFORM_CLIENT_CODE = "acme";
process.env.PLATFORM_KEY = "test-platform-key-0123456789abcdef0123456789";

const { startApp, ROOT } = require("./helpers");

let app;
let platform;

before(async () => {
  app = await startApp();
  platform = require(path.join(ROOT, "src/core/platform"));
});
after(async () => app.stop());

/** A request signed like the control panel's. */
const signed = async (method, url, { body, client = "acme", key = process.env.PLATFORM_KEY, ts = Date.now(), nonce = crypto.randomBytes(16).toString("hex"), actor = "owner@provider" } = {}) => {
  const fullUrl = `/api/v1${url}`;
  const text = body === undefined ? "" : JSON.stringify(body);
  const sig = platform.signatureFor(key, { client, ts: String(ts), nonce, method, url: fullUrl, bodyHash: platform.sha256(text), actor });
  const res = await fetch(app.origin + fullUrl, {
    method,
    headers: { "Content-Type": "application/json", "x-platform-client": client, "x-platform-ts": String(ts), "x-platform-nonce": nonce, "x-platform-actor": actor, "x-platform-sig": sig },
    body: text || undefined,
  });
  return { status: res.status, body: await res.json() };
};

describe("platform channel", () => {
  test("only correctly signed, fresh, one-time requests for this panel get in", async () => {
    assert.equal((await app.api("GET", "/platform/info")).status, 401, "unsigned");
    const ok = await signed("GET", "/platform/info");
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal(ok.body.data.client_code, "acme");
    assert.equal(ok.body.data.state.level, "active");

    assert.equal((await signed("GET", "/platform/info", { key: "x".repeat(44) })).status, 401, "wrong key");
    assert.equal((await signed("GET", "/platform/info", { client: "other" })).status, 401, "another panel");
    assert.equal((await signed("GET", "/platform/info", { ts: Date.now() - 5 * 60_000 })).status, 401, "stale");
    const nonce = crypto.randomBytes(16).toString("hex");
    assert.equal((await signed("GET", "/platform/info", { nonce })).status, 200);
    assert.equal((await signed("GET", "/platform/info", { nonce })).status, 401, "replayed");
  });

  test("a changed body breaks the signature", async () => {
    const ts = String(Date.now());
    const nonce = crypto.randomBytes(16).toString("hex");
    const url = "/api/v1/platform/state";
    const sig = platform.signatureFor(process.env.PLATFORM_KEY, { client: "acme", ts, nonce, method: "PUT", url, bodyHash: platform.sha256(JSON.stringify({ level: "active" })), actor: "x" });
    const res = await fetch(app.origin + url, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "x-platform-client": "acme", "x-platform-ts": ts, "x-platform-nonce": nonce, "x-platform-actor": "x", "x-platform-sig": sig },
      body: JSON.stringify({ level: "suspended" }),
    });
    assert.equal(res.status, 401);
  });

  test("signed requests use the admin tools, never a player's", async () => {
    const { user } = await app.makeUser(500);
    const list = await signed("GET", "/admin/fetch-user-list?page=1&limit=10");
    assert.equal(list.status, 200, JSON.stringify(list.body));
    const ban = await signed("POST", `/admin/players/${user._id}/ban`, { body: { reason: "Provider test" } });
    assert.equal(ban.status, 200, JSON.stringify(ban.body));
    assert.equal((await app.model("user.model").findById(user._id)).status, false);
    await signed("POST", `/admin/players/${user._id}/unban`, { body: {} });
    const logs = await signed("GET", "/platform/logs");
    assert.ok(logs.body.data.some((row) => row.action === "admin-call" && row.detail.path.endsWith("/ban") && row.actor === "owner@provider"));
    // Player routes don't accept it.
    assert.equal((await signed("GET", "/user/get-profile")).status === 200, false);
    // A player's token can't reach the platform routes.
    const { token } = await app.makeUser(10);
    assert.equal((await app.api("GET", "/platform/info", { token })).status, 401);
  });

  test("admin_locked: the client's admins are locked out, players carry on", async () => {
    const admin = await app.makeAdmin();
    const { token } = await app.makeUser(100);
    assert.equal((await app.api("GET", "/admin/fetch-dashboard-count", { token: admin })).status, 200);

    const set = await signed("PUT", "/platform/state", { body: { level: "admin_locked", reason: "Invoice 2026-11 unpaid" } });
    assert.equal(set.status, 200, JSON.stringify(set.body));
    const refused = await app.api("GET", "/game-switch/admin", { token: admin });
    assert.ok([401, 423].includes(refused.status), `admin refused (${refused.status})`);
    const login = await app.api("POST", "/admin/login", { body: { email: "a@b.c", password: "x" } });
    assert.equal(login.status, 423);
    assert.equal(login.body.code, "PANEL_LOCKED");
    // Players are not affected; the provider still is let in.
    assert.equal((await app.api("GET", "/game-switch", { token })).status, 200);
    assert.equal((await signed("GET", "/admin/fetch-dashboard-count")).status, 200);
    const status = await app.api("GET", "/panel-status");
    assert.equal(status.body.data.level, "admin_locked");
  });

  test("suspended: closed to everyone, the sportsbook may still pay out", async () => {
    const { token } = await app.makeUser(100);
    await signed("PUT", "/platform/state", { body: { level: "suspended", reason: "Not paid", message: "Back soon." } });
    const r = await app.api("POST", "/crash/jetx/bet", { token, body: { amount: 10, slot: 1 } });
    assert.equal(r.status, 503);
    assert.equal(r.body.code, "PANEL_SUSPENDED");
    assert.equal(r.body.message, "Back soon.");
    assert.equal((await app.api("POST", "/auth/login-mobile", { body: { mobile: "9000000001", password: "x" } })).status, 503);
    // Sportsbook: stakes refused (for good), payouts reach their route.
    const key = { "x-sportsbook-key": process.env.SPORTSBOOK_API_KEY };
    const debit = await app.api("POST", "/sports/internal/wallet/debit", { headers: key, body: { tx_id: "t1", user_id: "x", bet_id: "b", amount: 1 } });
    assert.equal(debit.status, 200);
    assert.equal(debit.body.code, "BETTING_OFF");
    const credit = await app.api("POST", "/sports/internal/wallet/credit", { headers: key, body: {} });
    assert.equal(credit.status, 400, "reaches the route (missing fields)");
    assert.equal((await app.api("GET", "/panel-status")).body.data.message, "Back soon.");

    await signed("PUT", "/platform/state", { body: { level: "active" } });
    assert.equal((await app.api("GET", "/game-switch", { token })).status, 200);
    assert.equal((await app.api("GET", "/panel-status")).body.data.level, "active");
  });

  test("report: turnover, GGR and NGR from the ledger, with deposits and players", async () => {
    const wallet = require(path.join(ROOT, "src/services/wallet.service"));
    const { user } = await app.makeUser(1000);
    await wallet.debit(user._id, 100, "bet_amount", { game: "jetx" });
    await wallet.credit(user._id, 30, "winning_amount", true, { game: "jetx" });
    await wallet.credit(user._id, 10, "bet_refund", true, { game: "jetx" });
    await wallet.debit(user._id, 50, "bet_amount", { game: "sports" });
    await wallet.credit(user._id, 20, "bonus", false);
    await wallet.credit(user._id, 500, "fund_request", true);
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

    const r = await signed("GET", `/platform/report?from=${day}&to=${day}`);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const t = r.body.data.totals;
    // Earlier tests' bets are not in the ledger (none placed), so these are exact.
    assert.equal(t.stakes, 150);
    assert.equal(t.refunds, 10);
    assert.equal(t.turnover, 140);
    assert.equal(t.wins, 30);
    assert.equal(t.ggr, 110);
    assert.equal(t.bonuses, 20);
    assert.equal(t.ngr, 90);
    assert.equal(t.deposits, 500);
    assert.equal(r.body.data.daily.length, 1);
    assert.equal(r.body.data.daily[0].ggr, 110);
    const jetx = r.body.data.games.find((g) => g.game === "jetx");
    assert.deepEqual([jetx.turnover, jetx.ggr, jetx.bets], [90, 60, 1]);
    assert.ok(r.body.data.players.active >= 1);
    assert.equal((await signed("GET", "/platform/report?from=2026-02-01&to=2026-01-01")).status, 400);
  });

  test("the provider manages the client's admin accounts", async () => {
    const made = await signed("POST", "/platform/admins", { body: { name: "Client Owner", email: "Owner@Client.test", password: "secret-pass-1" } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    const login = async (password) => {
      const { clientKey } = app.browserKeys();
      return app.api("POST", "/admin/login", { body: { email: "owner@client.test", password, client_key: clientKey } });
    };
    assert.equal((await login("secret-pass-1")).status, 200);
    await signed("PATCH", `/platform/admins/${made.body.data.id}`, { body: { password: "another-pass-2" } });
    assert.equal((await login("secret-pass-1")).status, 400);
    assert.equal((await login("another-pass-2")).status, 200);
    await signed("PATCH", `/platform/admins/${made.body.data.id}`, { body: { disabled: true } });
    assert.equal((await login("another-pass-2")).status, 400);
    const list = await signed("GET", "/platform/admins");
    assert.ok(!list.body.data.some((a) => a.email.includes("control.invalid")), "the stand-in is hidden");
  });
  test("brand: set from the control panel, read by the sites, images served safely", async () => {
    const before = await app.api("GET", "/common/brand");
    assert.equal(before.status, 200);
    assert.equal(before.body.data.theme, "midnight");
    assert.equal(before.body.data.layout, "classic");
    assert.equal(before.body.data.logo_url, null);

    assert.equal((await app.api("PUT", "/platform/brand", { body: { name: "x" } })).status, 401, "unsigned");
    assert.equal((await signed("PUT", "/platform/brand", { body: { theme: "neon" } })).status, 400);
    assert.equal((await signed("PUT", "/platform/brand", { body: { primary: "purple" } })).status, 400);
    assert.equal((await signed("PUT", "/platform/brand", { body: { logo: "data:text/html;base64,PGgxPg==" } })).status, 400, "not an image");
    const big = `data:image/png;base64,${Buffer.alloc(300 * 1024, 1).toString("base64")}`;
    assert.equal((await signed("PUT", "/platform/brand", { body: { logo: big } })).status, 400, "too large");

    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString("base64");
    const saved = await signed("PUT", "/platform/brand", { body: { name: "Royal Play", theme: "saffron", primary: "#7C3AED", support: { whatsapp: "+91 90000 00000" }, logo: `data:image/svg+xml;base64,${svg}` } });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const brand = (await app.api("GET", "/common/brand")).body.data;
    assert.equal(brand.name, "Royal Play");
    assert.equal(brand.short_name, "Royal Play");
    assert.equal(brand.layout, "exchange", "the saffron theme's own layout");
    assert.equal(brand.support.whatsapp, "+91 90000 00000");
    assert.match(brand.logo_url, /^\/api\/v1\/common\/brand\/logo\?v=[0-9a-f]{12}$/);

    const image = await fetch(app.origin + brand.logo_url);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get("content-type"), "image/svg+xml");
    assert.match(image.headers.get("content-security-policy"), /sandbox/);
    assert.match(image.headers.get("cache-control"), /immutable/);

    // Readable while suspended, so a closed site still shows its own name.
    await signed("PUT", "/platform/state", { body: { level: "suspended", reason: "test" } });
    assert.equal((await app.api("GET", "/common/brand")).status, 200);
    assert.equal((await fetch(app.origin + brand.logo_url)).status, 200);
    await signed("PUT", "/platform/state", { body: { level: "active" } });

    // Only the fields sent change; "" and null reset.
    await signed("PUT", "/platform/brand", { body: { theme: "", logo: null } });
    const reset = (await app.api("GET", "/common/brand")).body.data;
    assert.equal(reset.name, "Royal Play");
    assert.equal(reset.theme, "midnight");
    assert.equal(reset.logo_url, null);
    assert.equal(reset.primary, "#7C3AED");
  });
});
