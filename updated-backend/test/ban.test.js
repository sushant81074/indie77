// Banning a player: every signed-in request, live game connection and login
// is refused at once, the player is told why, temporary bans lift themselves,
// and every ban and unban is logged.
const assert = require("node:assert/strict");
const path = require("path");
const bcrypt = require("bcryptjs");
const { after, before, describe, test } = require("node:test");
const { io: connect } = require("socket.io-client");

const { startApp, ROOT } = require("./helpers");

let app;
let channel;

before(async () => {
  app = await startApp();
  channel = require(path.join(ROOT, "src/core/secure-channel"));
  const { initRealtime } = require(path.join(ROOT, "src/core/realtime"));
  const { snapshot } = require(path.join(ROOT, "src/modules/games/table/table.controller"));
  initRealtime(app.server, { gameRooms: { tables: { games: ["dragontiger"], snapshot } } });
});
after(async () => app.stop());

const login = async (mobile, password = "password1") => {
  const { ecdh, clientKey } = app.browserKeys();
  const r = await app.api("POST", "/auth/login-mobile", { body: { mobile, password, client_key: clientKey } });
  if (r.status !== 200) return r;
  const key = app.finishHandshake(ecdh, r.body);
  app.remember(r.body.access_token, key);
  return { status: 200, token: r.body.access_token, key };
};

const makePlayer = async () => {
  const { user } = await app.makeUser(1000);
  await app.model("user.model").updateOne({ _id: user._id }, { $set: { password: await bcrypt.hash("password1", 4) } });
  return user;
};

const socketAt = (namespace, token, query) =>
  connect(`${app.origin}${namespace}`, { transports: ["websocket"], query, auth: { token }, reconnection: false, forceNew: true });
const first = (socket, events) =>
  new Promise((resolve) => {
    for (const event of events) socket.once(event, (payload) => resolve({ event, payload }));
  });
const connected = (socket) => first(socket, ["connect", "connect_error"]);

describe("banning a player", () => {
  test("throws them out of the game and the site at once, and says why", async () => {
    const admin = await app.makeAdmin();
    const player = await makePlayer();
    const session = await login(player.mobile);
    assert.equal((await app.api("GET", "/user/profile", { token: session.token })).status, 200);

    // Playing a table game, with the site's account connection open.
    const game = socketAt("/tables", session.token, { game: "dragontiger" });
    assert.equal((await first(game, ["state", "connect_error"])).event, "state");
    const site = socketAt("/account", session.token);
    assert.equal((await connected(site)).event, "connect");

    const gameNotice = first(game, ["account_banned"]);
    const siteNotice = first(site, ["account_banned"]);
    const gameDropped = first(game, ["disconnect"]);
    const siteDropped = first(site, ["disconnect"]);
    const r = await app.api("POST", `/admin/players/${player._id}/ban`, { token: admin, body: { reason: "Bonus abuse", hours: 24 } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.data.kicked, 2, "both live connections dropped");

    for (const notice of [await gameNotice, await siteNotice]) {
      const opened = JSON.parse(channel.open(session.key, notice.payload.enc, "socket"));
      assert.equal(opened.code, "ACCOUNT_BANNED");
      assert.equal(opened.reason, "Bonus abuse");
      assert.ok(new Date(opened.until) > new Date());
      assert.match(opened.message, /suspended until .* Reason: Bonus abuse/);
    }
    assert.equal((await gameDropped).payload, "io server disconnect");
    assert.equal((await siteDropped).payload, "io server disconnect");

    // The old token is dead everywhere, with the reason given.
    const refused = await app.api("GET", "/user/profile", { token: session.token });
    assert.equal(refused.status, 401);
    assert.equal(refused.body.code, "ACCOUNT_BANNED");
    assert.match(refused.body.message, /Bonus abuse/);
    const bet = await app.api("POST", "/tables/dragontiger/bet", { token: session.token, body: { bets: [{ option: "dragon", amount: 10 }] } });
    assert.equal(bet.status, 401);
    const retry = socketAt("/account", session.token);
    const again = await connected(retry);
    assert.equal(again.event, "connect_error");
    assert.equal(again.payload.message, "SESSION_ENDED", "the session itself is gone");
    retry.close();
    game.close();
    site.close();
  });

  test("a banned player can't log in, and only learns of the ban with the right password", async () => {
    const admin = await app.makeAdmin();
    const player = await makePlayer();
    await app.api("POST", `/admin/players/${player._id}/ban`, { token: admin, body: { reason: "Chargeback fraud" } });

    const wrong = await login(player.mobile, "not-the-password");
    assert.equal(wrong.status, 400);
    assert.doesNotMatch(JSON.stringify(wrong.body), /ban|suspend/i);

    const right = await login(player.mobile);
    assert.equal(right.status, 403);
    assert.equal(right.body.code, "ACCOUNT_BANNED");
    assert.match(right.body.message, /permanently suspended/);
    assert.equal(right.body.ban.until, null);

    const { clientKey } = app.browserKeys();
    const byEmail = await app.api("POST", "/auth/login-email", { body: { email: player.email, password: "password1", client_key: clientKey } });
    assert.equal(byEmail.status, 403, "email login is checked too");
    const otp = await app.api("POST", "/auth/register-login", { body: { mobile: player.mobile } });
    const byOtp = await app.api("POST", "/auth/verify-otp", {
      body: { mobile: player.mobile, otp: 123456, verificationToken: otp.body.verificationToken, client_key: clientKey },
    });
    assert.equal(byOtp.status, 403, "OTP login is checked too");
  });

  test("a temporary ban lifts itself when it runs out; unbanning lets them straight back", async () => {
    const admin = await app.makeAdmin();
    const player = await makePlayer();
    await app.api("POST", `/admin/players/${player._id}/ban`, { token: admin, body: { reason: "Cooling off", hours: 1 } });
    assert.equal((await login(player.mobile)).status, 403);
    await app.model("user.model").updateOne({ _id: player._id }, { $set: { "ban.until": new Date(Date.now() - 1000) } });
    assert.equal((await login(player.mobile)).status, 200, "the lapsed ban no longer applies");
    const after = await app.model("user.model").findById(player._id).lean();
    assert.equal(after.status, true);
    assert.equal(after.ban, null);

    await app.api("POST", `/admin/players/${player._id}/ban`, { token: admin, body: { reason: "Again" } });
    const lifted = await app.api("POST", `/admin/players/${player._id}/unban`, { token: admin });
    assert.equal(lifted.status, 200);
    assert.equal((await login(player.mobile)).status, 200);

    const history = await app.api("GET", `/admin/players/${player._id}/bans`, { token: admin });
    assert.deepEqual(
      history.body.data.map((row) => row.action),
      ["unban", "ban", "expired", "ban"],
    );
    assert.equal(history.body.data[1].admin.name, "Admin");
  });

  test("the older block switch bans and kicks too", async () => {
    const admin = await app.makeAdmin();
    const player = await makePlayer();
    const session = await login(player.mobile);
    const site = socketAt("/account", session.token);
    assert.equal((await connected(site)).event, "connect");
    const dropped = first(site, ["disconnect"]);
    const r = await app.api("PATCH", "/admin/update-user-status", { token: admin, body: { userId: String(player._id), status: false } });
    assert.equal(r.status, 200);
    await dropped;
    assert.equal((await app.api("GET", "/user/profile", { token: session.token })).body.code, "ACCOUNT_BANNED");
    assert.equal((await app.api("PATCH", "/admin/update-user-status", { token: admin, body: { userId: String(player._id), status: true } })).status, 200);
    assert.equal((await login(player.mobile)).status, 200);
    site.close();
  });

  test("only admins can ban, a reason is required and only players can be banned", async () => {
    const admin = await app.makeAdmin();
    const player = await makePlayer();
    const other = await makePlayer();
    const asPlayer = await login(other.mobile);
    assert.equal((await app.api("POST", `/admin/players/${player._id}/ban`, { token: asPlayer.token, body: { reason: "x y z" } })).status, 403);
    assert.equal((await app.api("POST", `/admin/players/${player._id}/ban`, { body: { reason: "x y z" } })).status, 401);
    assert.equal((await app.api("POST", `/admin/players/${player._id}/ban`, { token: admin, body: {} })).status, 400);
    assert.equal((await app.api("POST", `/admin/players/${player._id}/ban`, { token: admin, body: { reason: "ok reason", hours: -2 } })).status, 400);
    assert.equal((await app.api("POST", `/admin/players/${player._id}/ban`, { token: admin, body: { reason: "ok reason", hours: 1e9 } })).status, 400);
    assert.equal((await app.api("POST", "/admin/players/not-an-id/ban", { token: admin, body: { reason: "ok reason" } })).status, 400);
    assert.equal((await app.api("POST", "/admin/players/64b000000000000000000000/ban", { token: admin, body: { reason: "ok reason" } })).status, 404);
    assert.equal((await app.api("GET", "/user/profile", { token: asPlayer.token })).status, 200, "the other player is untouched");

    const banned = await app.api("GET", "/admin/fetch-user-list?status=banned", { token: admin });
    assert.ok(banned.body.data.every((row) => row.status === false));
  });
});
