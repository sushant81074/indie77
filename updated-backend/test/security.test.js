// The encrypted channel and one-device sign-in: logins exchange keys,
// signed-in requests and replies are sealed, and anything plain, replayed,
// tampered, stale, redirected or from a replaced session is refused. Socket
// messages are sealed per connection and a newer login drops the old ones.
const assert = require("node:assert/strict");
const crypto = require("crypto");
const path = require("path");
const { after, before, describe, test } = require("node:test");
const { io: connect } = require("socket.io-client");

const { startApp, ROOT } = require("./helpers");

let app;
let channel;
const bcrypt = require("bcryptjs");

before(async () => {
  app = await startApp();
  channel = require(path.join(ROOT, "src/core/secure-channel"));
  const { initRealtime } = require(path.join(ROOT, "src/core/realtime"));
  const { snapshot } = require(path.join(ROOT, "src/modules/games/table/table.controller"));
  initRealtime(app.server, { gameRooms: { tables: { games: ["dragontiger"], snapshot } } });
});
after(async () => app.stop());

/** Logs in through the API like the app: a fresh key pair, then the handshake. */
const login = async (mobile, password = "password1") => {
  const { ecdh, clientKey } = app.browserKeys();
  const r = await app.api("POST", "/auth/login-mobile", { body: { mobile, password, client_key: clientKey } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const key = app.finishHandshake(ecdh, r.body);
  app.remember(r.body.access_token, key);
  return { token: r.body.access_token, refresh: r.body.referesh_token, key, sid: r.body.sid };
};

const makePlayer = async () => {
  const { user } = await app.makeUser(1000);
  await app.model("user.model").updateOne({ _id: user._id }, { $set: { password: await bcrypt.hash("password1", 4) } });
  return user;
};

/** A raw request with a hand-made envelope. */
const raw = async (method, url, token, envelopeFor) => {
  const init = { method, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } };
  const envelope = envelopeFor();
  if (method === "GET") init.headers["x-enc"] = envelope;
  else init.body = JSON.stringify({ enc: envelope });
  const res = await fetch(`${app.origin}/api/v1${url}`, init);
  return { status: res.status, body: await res.json() };
};
const envelope = (key, fields) =>
  channel.seal(
    key,
    JSON.stringify({
      t: Date.now(),
      n: crypto.randomBytes(16).toString("hex"),
      m: "GET",
      p: "/api/v1/tables/dragontiger/state",
      b: { body: null, query: {} },
      ...fields,
    }),
    fields.m ?? "GET",
  );

describe("encrypted channel", () => {
  test("login exchanges keys; requests and replies are sealed end to end", async () => {
    const user = await makePlayer();
    const { token, key } = await login(user.mobile);
    const r = await app.api("GET", "/tables/dragontiger/state", { token });
    assert.equal(r.status, 200);
    assert.ok(r.body.data.config, "decrypted reply");
    // On the wire the reply is only an envelope.
    const wire = await raw("GET", "/tables/dragontiger/state", token, () => envelope(key, {}));
    assert.deepEqual(Object.keys(wire.body), ["enc"]);
    assert.ok(!JSON.stringify(wire.body).includes("dragontiger"));
  });

  test("a login without the browser's key is refused", async () => {
    const user = await makePlayer();
    const r = await app.api("POST", "/auth/login-mobile", { body: { mobile: user.mobile, password: "password1" } });
    assert.equal(r.status, 400);
    assert.equal(r.body.code, "CHANNEL_REQUIRED");
    const bad = await app.api("POST", "/auth/login-mobile", { body: { mobile: user.mobile, password: "password1", client_key: "AAAA" } });
    assert.equal(bad.status, 400);
  });

  test("plain, replayed, tampered, stale, redirected and wrong-key requests are refused", async () => {
    const user = await makePlayer();
    const { token, key } = await login(user.mobile);
    // Plain request with a valid token.
    assert.equal((await app.api("GET", "/tables/dragontiger/state", { token, plain: true })).status, 400);
    // Replay: the same envelope twice.
    const once = envelope(key, {});
    assert.equal((await raw("GET", "/tables/dragontiger/state", token, () => once)).status, 200);
    assert.equal((await raw("GET", "/tables/dragontiger/state", token, () => once)).status, 400, "replayed");
    // Tampered ciphertext.
    const tampered = envelope(key, {});
    const flipped = tampered.slice(0, -3) + (tampered.at(-3) === "A" ? "B" : "A") + tampered.slice(-2);
    assert.equal((await raw("GET", "/tables/dragontiger/state", token, () => flipped)).status, 400, "tampered");
    // Stale.
    assert.equal((await raw("GET", "/tables/dragontiger/state", token, () => envelope(key, { t: Date.now() - 60_000 }))).status, 400, "stale");
    // Sealed for one URL, sent to another (and a different method).
    assert.equal((await raw("GET", "/tables/baccarat/state", token, () => envelope(key, {}))).status, 400, "other URL");
    assert.equal((await raw("POST", "/tables/dragontiger/bet", token, () => envelope(key, { m: "POST" }))).status, 400, "other path");
    // Another session's key.
    const other = crypto.randomBytes(32);
    assert.equal((await raw("GET", "/tables/dragontiger/state", token, () => envelope(other, {}))).status, 400, "wrong key");
    // A token with no session (made before the channel existed) is refused.
    const { createJWT } = require(path.join(ROOT, "src/core/tokens"));
    const legacy = createJWT({ user: { userId: String(user._id), role: "user" } });
    assert.equal((await app.api("GET", "/tables/dragontiger/state", { token: legacy, plain: true })).status, 401);
  });

  test("a bet body can't be swapped: the amount comes only from the envelope", async () => {
    const user = await makePlayer();
    const { token, key } = await login(user.mobile);
    const nonce = crypto.randomBytes(16).toString("hex");
    const sealed = channel.seal(
      key,
      JSON.stringify({ t: Date.now(), n: nonce, m: "POST", p: "/api/v1/goal/start", b: { body: { amount: 10, difficulty: "easy" }, query: {} } }),
      "POST",
    );
    const res = await fetch(`${app.origin}/api/v1/goal/start`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ enc: sealed, amount: 900, difficulty: "hard" }),
    });
    assert.equal(res.status, 200);
    const reply = JSON.parse(channel.open(key, (await res.json()).enc, nonce));
    assert.equal(reply.data.amount, 10, "the plain fields were ignored");
    assert.equal(reply.data.difficulty, "easy");
    assert.equal(await app.balance(user._id), 990);
  });
});

describe("one device at a time", () => {
  test("a second login ends the first session; logout ends the second", async () => {
    const user = await makePlayer();
    const first = await login(user.mobile);
    assert.equal((await app.api("GET", "/tables/dragontiger/state", { token: first.token })).status, 200);
    const second = await login(user.mobile);
    const old = await app.api("GET", "/tables/dragontiger/state", { token: first.token });
    assert.equal(old.status, 401);
    assert.ok(["SESSION_REPLACED", "SESSION_ENDED"].includes(old.body.code), JSON.stringify(old.body));
    assert.equal((await app.api("GET", "/tables/dragontiger/state", { token: second.token })).status, 200);
    assert.equal((await app.api("DELETE", "/auth/logout", { token: second.token })).status, 200);
    assert.equal((await app.api("GET", "/tables/dragontiger/state", { token: second.token })).status, 401);
  });

  test("player and admin sessions can't cross over", async () => {
    const admin = await app.makeAdmin();
    const { token } = await app.makeUser(100);
    assert.equal((await app.api("GET", "/tables/admin/overview", { token })).status, 403);
    assert.equal((await app.api("GET", "/tables/dragontiger/state", { token: admin })).status, 401);
  });
});

describe("sockets", () => {
  const socketFor = (token) =>
    connect(`${app.origin}/tables`, { transports: ["websocket"], query: { game: "dragontiger" }, auth: { token }, reconnection: false, forceNew: true });
  const first = (socket, events) =>
    new Promise((resolve) => {
      for (const event of events) socket.once(event, (payload) => resolve({ event, payload }));
    });

  test("messages are sealed per connection; no token, no connection; a newer login drops the old one", async () => {
    const user = await makePlayer();
    const a = await login(user.mobile);
    const socket = socketFor(a.token);
    const { event, payload } = await first(socket, ["state", "connect_error"]);
    assert.equal(event, "state");
    assert.deepEqual(Object.keys(payload), ["enc"]);
    const state = JSON.parse(channel.open(a.key, payload.enc, "socket"));
    assert.equal(state.config.key, "dragontiger");

    const anonymous = connect(`${app.origin}/tables`, { transports: ["websocket"], query: { game: "dragontiger" }, reconnection: false, forceNew: true });
    assert.equal((await first(anonymous, ["state", "connect_error"])).event, "connect_error");
    anonymous.close();

    const dropped = first(socket, ["disconnect"]);
    await login(user.mobile);
    assert.equal((await dropped).event, "disconnect", "signed in elsewhere: the old connection is closed");
    const retry = socketFor(a.token);
    assert.equal((await first(retry, ["state", "connect_error"])).event, "connect_error", "and can't come back");
    retry.close();
    socket.close();
  });
});

describe("login cookies on the same address as the web panels", () => {
  /** A login straight through fetch, sending `cookie`; returns the status, body and the cookies it sets. */
  const rawLogin = async (mobile, cookie) => {
    const { clientKey } = app.browserKeys();
    const res = await fetch(`${app.origin}/api/v1/auth/login-mobile`, { method: "POST", headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify({ mobile, password: "password1", client_key: clientKey }) });
    const setCookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    return { status: res.status, body: await res.json(), cookie: setCookie };
  };

  test("a stale session cookie never blocks a login; a cookie alone opens nothing", async () => {
    const { user } = await app.makeUser(100);
    const first = await rawLogin(user.mobile);
    assert.equal(first.status, 200);
    assert.match(first.cookie, /accessToken=/);
    // Logging in again (another device, or the other panel) ends the first session.
    assert.equal((await rawLogin(user.mobile)).status, 200);
    // The browser still sends the first session's cookie with the next login.
    const again = await rawLogin(user.mobile, first.cookie);
    assert.equal(again.status, 200, JSON.stringify(again.body));
    assert.ok(again.body.access_token);
    // A request with only the (live) cookie gets no session.
    const res = await fetch(`${app.origin}/api/v1/user/profile`, { headers: { Cookie: again.cookie } });
    assert.equal(res.status, 401);
  });
});

describe("staying signed in", () => {
  const { createJWT } = require(path.join(ROOT, "src/core/tokens"));
  const SecureSession = () => app.model("secure-session.model");
  const claimsOf = (token) => JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
  /** The same session's access token with `seconds` left (negative: run out). */
  const twin = (token, seconds) => {
    const c = claimsOf(token);
    return createJWT({ user: c.user, sid: c.sid }, { expiresIn: seconds });
  };
  const state = (token, key) => fetch(`${app.origin}/api/v1/tables/dragontiger/state`, { headers: { Authorization: `Bearer ${token}`, "x-enc": envelope(key, {}) } });
  /** POST /auth/refresh, sealed with the session's key, carrying `accessToken` (possibly run out); the reply opened. */
  const refresh = async (accessToken, key, refreshToken) => {
    const n = crypto.randomBytes(16).toString("hex");
    const enc = channel.seal(key, JSON.stringify({ t: Date.now(), n, m: "POST", p: "/api/v1/auth/refresh", b: { body: { refresh_token: refreshToken }, query: {} } }), "POST");
    const res = await fetch(`${app.origin}/api/v1/auth/refresh`, { method: "POST", headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" }, body: JSON.stringify({ enc }) });
    const json = await res.json();
    return { status: res.status, body: json.enc ? JSON.parse(channel.open(key, json.enc, n)) : json };
  };

  test("a login's access token lasts 6 hours and its refresh token 2 days", async () => {
    const user = await makePlayer();
    const a = await login(user.mobile);
    const hours = (t) => (claimsOf(t).exp - claimsOf(t).iat) / 3600;
    assert.equal(hours(a.token), 6);
    assert.equal(hours(a.refresh), 48);
  });

  test("a run-out access token is refused with TOKEN_EXPIRED; one in its last hour is answered with a fresh one", async () => {
    const user = await makePlayer();
    const a = await login(user.mobile);
    const old = await state(twin(a.token, -60), a.key);
    assert.equal(old.status, 401);
    assert.equal((await old.json()).code, "TOKEN_EXPIRED");
    const late = await state(twin(a.token, 30 * 60), a.key);
    assert.equal(late.status, 200);
    const renewed = late.headers.get("x-access-token");
    assert.ok(renewed);
    assert.equal(claimsOf(renewed).sid, a.sid);
    assert.ok(claimsOf(renewed).exp * 1000 > Date.now() + 5.9 * 3600 * 1000, "another 6 hours");
    assert.equal((await state(a.token, a.key)).headers.get("x-access-token"), null, "a fresh token isn't renewed");
  });

  test("refresh: a run-out access token plus the refresh token give a new pair; the session slides to 2 days from its use", async () => {
    const user = await makePlayer();
    const a = await login(user.mobile);
    await SecureSession().updateOne({ sid: a.sid }, { $set: { expires_at: new Date(Date.now() + 3600 * 1000) } });
    const res = await refresh(twin(a.token, -60), a.key, a.refresh);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(claimsOf(res.body.access_token).sid, a.sid);
    assert.ok(res.body.referesh_token);
    // The new access token works straight away.
    assert.equal((await state(res.body.access_token, a.key)).status, 200);
    const row = await SecureSession().findOne({ sid: a.sid }).lean();
    assert.ok(row.expires_at.getTime() > Date.now() + 47 * 3600 * 1000, "2 days from now");
  });

  test("refresh is refused for a run-out refresh token, another session's token, or a session ended by a newer login", async () => {
    const user = await makePlayer();
    const a = await login(user.mobile);
    const c = claimsOf(a.refresh);
    const oldRefresh = createJWT({ user: c.user, refreshToken: c.refreshToken, sid: c.sid }, { expiresIn: -60 });
    assert.equal((await refresh(twin(a.token, -60), a.key, oldRefresh)).status, 401);
    const other = await login((await makePlayer()).mobile);
    assert.equal((await refresh(twin(a.token, -60), a.key, other.refresh)).status, 401);
    await login(user.mobile);
    const ended = await refresh(twin(a.token, -60), a.key, a.refresh);
    assert.equal(ended.status, 401);
  });

  test("a live game's connection stays with its session even after the access token runs out", async () => {
    const user = await makePlayer();
    const a = await login(user.mobile);
    const socket = connect(`${app.origin}/tables`, { transports: ["websocket"], query: { game: "dragontiger" }, auth: { token: twin(a.token, -60) }, reconnection: false, forceNew: true });
    const got = await new Promise((resolve) => {
      socket.once("state", () => resolve("state"));
      socket.once("connect_error", () => resolve("connect_error"));
    });
    socket.close();
    assert.equal(got, "state");
  });
});
