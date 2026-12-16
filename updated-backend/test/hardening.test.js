// Production safety nets: unsafe settings stop a production start, password
// guessing is locked per account, uploads are size-capped and the health
// check answers for the load balancer.
const assert = require("node:assert/strict");
const path = require("path");
const bcrypt = require("bcryptjs");
const { after, before, describe, test } = require("node:test");

const { startApp, ROOT } = require("./helpers");

let app;
before(async () => {
  app = await startApp();
});
after(async () => app.stop());

describe("hardening", () => {
  test("a production start refuses missing or weak secrets", () => {
    const { productionProblems } = require(path.join(ROOT, "src/core/startup-checks"));
    const strong = "x".repeat(40);
    assert.equal(productionProblems({ MONGO_URL: "mongodb://db", JWT_SECRET: strong, INTERNAL_API_KEY: `${strong}y`, CORS_ORIGINS: "https://a.example" }).length, 0);
    const weak = productionProblems({ JWT_SECRET: "short", INTERNAL_API_KEY: "short" });
    assert.ok(weak.some((p) => p.includes("MONGO_URL")));
    assert.ok(weak.some((p) => p.includes("JWT_SECRET")));
    assert.ok(weak.some((p) => p.includes("INTERNAL_API_KEY")));
    assert.ok(weak.some((p) => p.includes("CORS_ORIGINS")));
    assert.ok(productionProblems({ MONGO_URL: "m", JWT_SECRET: strong, INTERNAL_API_KEY: strong, CORS_ORIGINS: "https://a" }).some((p) => p.includes("differ")));
    assert.ok(productionProblems({ MONGO_URL: "m", JWT_SECRET: strong, INTERNAL_API_KEY: `${strong}y`, CORS_ORIGINS: "https://a", OTP_TEST_NUMBERS: "9000000000" }).some((p) => p.includes("OTP_TEST_NUMBERS")));
    assert.ok(productionProblems({ MONGO_URL: "m", JWT_SECRET: strong, INTERNAL_API_KEY: `${strong}y`, CORS_ORIGINS: "https://a,http://b" }).some((p) => p.includes("https://")));
  });

  test("five wrong passwords lock that account's password login, even with the right one", async () => {
    const { user } = await app.makeUser(0);
    await app.model("user.model").updateOne({ _id: user._id }, { $set: { password: await bcrypt.hash("password1", 4) } });
    const { clientKey } = app.browserKeys();
    const attempt = (password) => app.api("POST", "/auth/login-mobile", { body: { mobile: user.mobile, password, client_key: clientKey } });
    for (let i = 0; i < 5; i += 1) assert.equal((await attempt("wrong-one")).status, 400);
    const locked = await attempt("password1");
    assert.equal(locked.status, 429);
    assert.match(locked.body.message, /Too many incorrect passwords/);
  });

  test("an admin login says the same for an unknown email and a wrong password", async () => {
    const admin = await app.model("admin.model").create({ name: "A", email: "lock@test.local", password: await bcrypt.hash("right-pass", 4), status: true });
    const { clientKey } = app.browserKeys();
    const unknown = await app.api("POST", "/admin/login", { body: { email: "nobody@test.local", password: "x", client_key: clientKey } });
    const wrong = await app.api("POST", "/admin/login", { body: { email: admin.email, password: "x", client_key: clientKey } });
    assert.equal(unknown.status, wrong.status);
    assert.equal(unknown.body.message, wrong.body.message);
  });

  test("the health check answers without signing in", async () => {
    const res = await fetch(`${app.origin}/healthz`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  });
});

describe("the login rate limit", () => {
  test("ignores CORS preflights, and its refusal reaches the page with CORS headers", async () => {
    const config = require(require("path").join(ROOT, "src/config/env"));
    const page = config.corsOrigins.find((o) => typeof o === "string") ?? "http://localhost:5173";
    const url = `${app.origin}/api/v1/admin/login`;
    for (let i = 0; i < 40; i += 1) {
      const pre = await fetch(url, { method: "OPTIONS", headers: { Origin: page, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" } });
      assert.ok(pre.status < 300, `preflight ${i} got ${pre.status}`);
    }
    let last;
    for (let i = 0; i < 31; i += 1) {
      last = await fetch(url, { method: "POST", headers: { Origin: page, "content-type": "application/json" }, body: "{}" });
    }
    assert.equal(last.status, 429, "the 31st try is refused, preflights not counted");
    assert.equal(last.headers.get("access-control-allow-origin"), page);
    assert.match((await last.json()).message, /Too many login attempts/);
  });
});
