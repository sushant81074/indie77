// The provider's own copy of every player: the feed it pages through, bans it
// sets from the control panel, and its blocklist of phones and emails.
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

const signed = async (method, url, { body, actor = "owner@provider" } = {}) => {
  const fullUrl = `/api/v1${url}`;
  const text = body === undefined ? "" : JSON.stringify(body);
  const ts = String(Date.now());
  const nonce = crypto.randomBytes(16).toString("hex");
  const sig = platform.signatureFor(process.env.PLATFORM_KEY, { client: "acme", ts, nonce, method, url: fullUrl, bodyHash: platform.sha256(text), actor });
  const res = await fetch(app.origin + fullUrl, {
    method,
    headers: { "Content-Type": "application/json", "x-platform-client": "acme", "x-platform-ts": ts, "x-platform-nonce": nonce, "x-platform-actor": actor, "x-platform-sig": sig },
    body: text || undefined,
  });
  return { status: res.status, body: await res.json() };
};

/** Every page of the feed from `cursor`; returns { players, cursor }. */
const readAll = async (cursor = null, limit = 2) => {
  const players = [];
  for (;;) {
    const q = new URLSearchParams({ limit: String(limit) });
    if (cursor) {
      q.set("since", new Date(cursor.since).toISOString());
      q.set("after", cursor.after);
    }
    const page = await signed("GET", `/platform/players?${q}`);
    assert.equal(page.status, 200, JSON.stringify(page.body));
    players.push(...page.body.data.players);
    if (!page.body.data.next) {
      const last = page.body.data.players.at(-1);
      return { players, cursor: last ? { since: last.updated_at, after: last.id } : cursor };
    }
    cursor = page.body.data.next;
  }
};

describe("the provider's player copy", () => {
  test("feed: every player once, in pages, then only what changed (balances too)", async () => {
    const made = [];
    for (let i = 0; i < 5; i += 1) made.push((await app.makeUser(100 + i)).user);
    assert.equal((await app.api("GET", "/platform/players")).status, 401, "unsigned");

    const first = await readAll();
    for (const u of made) assert.equal(first.players.filter((p) => p.id === String(u._id)).length, 1, "each player once");
    const one = first.players.find((p) => p.id === String(made[0]._id));
    assert.equal(one.mobile, made[0].mobile);
    assert.equal(one.balance, 100);
    assert.equal(one.status, "active");
    for (const secret of ["password", "otp", "verificationToken", "passwordToken", "active_session"]) assert.equal(one[secret], undefined, secret);

    // Nothing changed: nothing new (the last one may repeat: the cursor is inclusive-safe).
    await new Promise((r) => setTimeout(r, 5));
    const quiet = await readAll(first.cursor);
    assert.ok(quiet.players.every((p) => p.id === first.cursor.after), JSON.stringify(quiet.players.map((p) => p.id)));

    // A balance change through the wallet shows up, with the new balance.
    const { credit } = require(path.join(ROOT, "src/services/wallet.service"));
    await new Promise((r) => setTimeout(r, 5));
    await credit(made[2]._id, 50, "winning_amount", true);
    const changed = await readAll(quiet.cursor);
    const p2 = changed.players.find((p) => p.id === String(made[2]._id));
    assert.ok(p2, "changed player comes back");
    assert.equal(p2.balance, 152);
    assert.equal(changed.players.some((p) => p.id === String(made[3]._id)), false, "unchanged players don't");
  });

  test("ban and unban from the control panel, logged, sessions ended", async () => {
    const { user, token } = await app.makeUser(10);
    assert.equal((await signed("POST", `/platform/players/${user._id}/ban`, { body: { reason: "x" } })).status, 400);
    assert.equal((await signed("POST", "/platform/players/000000000000000000000000/ban", { body: { reason: "Fraud ring" } })).status, 404);
    assert.equal((await app.api("GET", "/user/profile", { token })).status, 200, "signed in");
    const ban = await signed("POST", `/platform/players/${user._id}/ban`, { body: { reason: "Fraud ring", hours: 24 } });
    assert.equal(ban.status, 200, JSON.stringify(ban.body));
    assert.equal(ban.body.data.player.status, "banned");
    assert.equal(ban.body.data.player.ban.source, "platform");
    assert.notEqual((await app.api("GET", "/user/profile", { token })).status, 200, "session ended");
    // The client's own admins can't lift or overwrite the provider's ban; the provider can.
    const admin = await app.makeAdmin();
    const refused = await app.api("POST", `/admin/players/${user._id}/unban`, { token: admin, body: {} });
    assert.equal(refused.status, 403, JSON.stringify(refused.body));
    assert.equal(refused.body.code, "PLATFORM_BAN");
    assert.equal((await app.api("PATCH", "/admin/update-user-status", { token: admin, body: { userId: String(user._id), status: true } })).body.code, "PLATFORM_BAN");
    assert.equal((await app.model("user.model").findById(user._id)).ban.source, "platform");
    const unban = await signed("POST", `/platform/players/${user._id}/unban`, { body: {} });
    assert.equal(unban.body.data.player.status, "active");
    const logs = await signed("GET", "/platform/logs");
    assert.ok(logs.body.data.some((row) => row.action === "player-ban" && row.actor === "owner@provider"));
  });

  test("blocklist: bans who it lists, refuses them at sign-up, lifts only its own bans", async () => {
    const { user: listed } = await app.makeUser(10);
    const { user: byEmail } = await app.makeUser(10);
    const { user: adminBanned } = await app.makeUser(10);
    const { banPlayer } = require(path.join(ROOT, "src/services/ban.service"));
    await banPlayer({ userId: adminBanned._id, reason: "Admin's own ban" });

    const put = await signed("PUT", "/platform/blocklist", {
      body: {
        entries: [
          { kind: "mobile", value: `+91 ${listed.mobile}`, reason: "Chargebacks" },
          { kind: "email", value: byEmail.email.toUpperCase() },
          { kind: "mobile", value: adminBanned.mobile },
          { kind: "mobile", value: "9876543210" },
          { kind: "mobile", value: "123" },
          { kind: "fax", value: "1" },
        ],
      },
    });
    assert.equal(put.status, 200, JSON.stringify(put.body));
    assert.deepEqual(put.body.data, { count: 4, banned: 3, unbanned: 0, refused: 2 });
    const User = app.model("user.model");
    const a = await User.findById(listed._id).lean();
    assert.equal(a.status, false);
    assert.equal(a.ban.reason, "Chargebacks");
    assert.equal(a.ban.blocklist, true);
    assert.equal((await User.findById(byEmail._id).lean()).ban.reason, "Blocked by the provider");
    // An existing ban is taken over (so lifting it by hand can't let a listed player in) and kept.
    const taken = (await User.findById(adminBanned._id).lean()).ban;
    assert.equal(taken.blocklist, true);
    assert.equal(taken.prior.reason, "Admin's own ban");

    // A listed number can't sign up or get an OTP; an unlisted one can.
    const otp = await app.api("POST", "/auth/register-login", { body: { mobile: "9876543210" } });
    assert.equal(otp.status, 403);
    assert.equal(otp.body.code, "ACCOUNT_BLOCKED");
    const login = await app.api("POST", "/auth/login-email", { body: { email: byEmail.email, password: "password1" } });
    assert.equal(login.body.code, "ACCOUNT_BLOCKED");

    const got = await signed("GET", "/platform/blocklist");
    assert.equal(got.body.data.entries.length, 4);

    // Emptied: the blocklist's own bans are lifted, and the admin's ban it took over is put back.
    const cleared = await signed("PUT", "/platform/blocklist", { body: { entries: [] } });
    assert.deepEqual(cleared.body.data, { count: 0, banned: 0, unbanned: 3, refused: 0 });
    assert.equal((await User.findById(listed._id).lean()).status, true);
    const back = await User.findById(adminBanned._id).lean();
    assert.equal(back.status, false);
    assert.equal(back.ban.reason, "Admin's own ban");
    assert.equal(back.ban.blocklist, false);
    assert.equal(back.ban.source, "admin");
    assert.equal((await signed("PUT", "/platform/blocklist", { body: { entries: "x" } })).status, 400);
  });

  test("blocklist holes: late accounts, provider unban, odd input, OTP, races", async () => {
    const User = app.model("user.model");
    const blocklist = require(path.join(ROOT, "src/core/blocklist"));
    const { banPlayer } = require(path.join(ROOT, "src/services/ban.service"));
    const LATE = "9811111111";
    const put = (entries) => signed("PUT", "/platform/blocklist", { body: { entries } });
    try {
      // Mixed-case email on the account, lower case on the list: still matched.
      const { user: mixed } = await app.makeUser(10);
      await User.updateOne({ _id: mixed._id }, { $set: { email: `Mixed.${mixed.mobile}@Case.Test` } });
      // An account that turns up after the list arrived (or slipped past it) is banned on its next request.
      const { user: late, token } = await app.makeUser(10);
      assert.equal((await app.api("GET", "/user/profile", { token })).status, 200, "signed in");
      assert.equal((await put([{ kind: "mobile", value: LATE }, { kind: "email", value: `mixed.${mixed.mobile}@case.test` }])).body.data.banned, 1);
      assert.equal((await User.findById(mixed._id).lean()).ban?.blocklist, true, "email matched case-blind");
      await User.updateOne({ _id: late._id }, { $set: { mobile: LATE } });
      const refused = await app.api("GET", "/user/profile", { token });
      assert.equal(refused.status, 401, JSON.stringify(refused.body));
      assert.equal(refused.body.code, "ACCOUNT_BANNED");
      const lateNow = await User.findById(late._id).lean();
      assert.equal(lateNow.status, false);
      assert.equal(lateNow.ban.blocklist, true);

      // The provider can't lift (or replace) a ban while the number is listed.
      const unban = await signed("POST", `/platform/players/${late._id}/unban`, { body: {} });
      assert.equal(unban.status, 409, JSON.stringify(unban.body));
      assert.equal(unban.body.code, "BLOCKLISTED");
      assert.equal((await signed("POST", `/platform/players/${late._id}/ban`, { body: { reason: "Another reason" } })).status, 409);

      // A query operator or other non-text value in a sign-in field is refused outright.
      const op = await app.api("POST", "/auth/login-mobile", { body: { mobile: { $gt: "" }, password: "password1" } });
      assert.equal(op.status, 400, JSON.stringify(op.body));
      assert.equal((await app.api("POST", "/auth/login-email", { body: { email: ["a@b.co"], password: "password1" } })).status, 400);

      // A huge email is turned away at once (the pattern is never run on it).
      const t0 = Date.now();
      assert.equal(blocklist.normalEmail(`a@${"a.".repeat(40000)}`), null);
      assert.equal(blocklist.normalEmail(`${"a".repeat(60000)}@`), null);
      assert.ok(Date.now() - t0 < 100, "fast");

      // A banned account that never verified can't verify its way back in.
      const { user: unverified } = await app.makeUser(10);
      await User.updateOne({ _id: unverified._id }, { $set: { isVerified: false, otp: 4321, verificationToken: "vt-1", otp_expire: Date.now() + 60000 } });
      await banPlayer({ userId: unverified._id, reason: "Admin's own ban" });
      const verify = await app.api("POST", "/auth/verify-otp", { body: { mobile: unverified.mobile, otp: "4321", verificationToken: "vt-1" } });
      assert.equal(verify.status, 403, JSON.stringify(verify.body));
      assert.equal(verify.body.code, "ACCOUNT_BANNED");
      assert.equal((await User.findById(unverified._id).lean()).status, false);

      // A ban set by hand after the blocklist's stays when the entry goes.
      await banPlayer({ userId: mixed._id, reason: "Set by hand later" });
      await put([{ kind: "mobile", value: LATE }]);
      const kept = await User.findById(mixed._id).lean();
      assert.equal(kept.status, false);
      assert.equal(kept.ban.reason, "Set by hand later");

      // Two pushes at once run one after the other; the last one sent wins.
      const [, last] = await Promise.all([put([{ kind: "mobile", value: LATE }]), put([])]);
      assert.equal(last.status, 200);
      assert.equal((await signed("GET", "/platform/blocklist")).body.data.entries.length, 0);
      assert.equal((await User.findById(late._id).lean()).status, true, "lifted by the last push");
    } finally {
      await put([]);
    }
  });

  test("works while the panel is suspended", async () => {
    const { user } = await app.makeUser(10);
    assert.equal((await signed("PUT", "/platform/state", { body: { level: "suspended", message: "Unpaid" } })).status, 200);
    try {
      assert.equal((await signed("GET", "/platform/players?limit=5")).status, 200);
      assert.equal((await signed("POST", `/platform/players/${user._id}/ban`, { body: { reason: "While suspended" } })).status, 200);
      assert.equal((await signed("PUT", "/platform/blocklist", { body: { entries: [{ kind: "mobile", value: user.mobile }] } })).status, 200);
    } finally {
      await signed("PUT", "/platform/state", { body: { level: "active" } });
      await signed("PUT", "/platform/blocklist", { body: { entries: [] } });
    }
  });
});
