// The player site's settings set from the admin panel (core/site.js): the notice, the lobby
// order and the sign-up switch; and the bank details a player saves from the withdraw page.
const assert = require("node:assert/strict");
const { after, before, describe, test } = require("node:test");

const { startApp } = require("./helpers");

let app;
before(async () => {
  app = await startApp();
});
after(async () => app.stop());

const adminWithRole = async (role) => {
  const admin = await app.model("admin.model").create({ name: role, email: `${role}${Date.now()}${Math.random()}@test.local`, password: "x", status: true, role });
  return { id: String(admin._id), token: await app.signIn(admin, "admin") };
};

describe("player site settings", () => {
  test("the notice: set by owners and admins, read by the site", async () => {
    const admin = await adminWithRole("admin");
    const manager = await adminWithRole("manager");
    assert.equal((await app.api("GET", "/common/site")).body.data.notice, null, "off until set");
    assert.equal((await app.api("PUT", "/admin/site/notice", { token: admin.token, body: { enabled: true, text: "   " } })).status, 400, "needs words");
    assert.equal((await app.api("PUT", "/admin/site/notice", { token: manager.token, body: { enabled: true, text: "Hi" } })).status, 403, "not managers");
    const saved = await app.api("PUT", "/admin/site/notice", { token: admin.token, body: { enabled: true, text: "  Deposits are  instant today ", mode: "both" } });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const site = (await app.api("GET", "/common/site")).body.data;
    assert.equal(site.notice.text, "Deposits are instant today");
    assert.equal(site.notice.mode, "both");
    assert.ok(site.notice.id > 0);
    await app.api("PUT", "/admin/site/notice", { token: admin.token, body: { enabled: false, text: "Deposits are instant today" } });
    assert.equal((await app.api("GET", "/common/site")).body.data.notice, null);
    // The admin page sees what is saved, off or on, and the games to arrange.
    const page = (await app.api("GET", "/admin/site", { token: admin.token })).body.data;
    assert.equal(page.notice.text, "Deposits are instant today");
    assert.equal(page.notice.enabled, false);
    assert.ok(page.catalog.length > 5 && page.catalog.every((g) => g.id && g.title && Array.isArray(g.games)));
  });

  test("the lobby: genres and games in the admin's order, checked", async () => {
    const owner = await adminWithRole("owner");
    const put = (body) => app.api("PUT", "/admin/site/lobby", { token: owner.token, body });
    assert.equal((await put({ genres: [{ id: "My Genre!" }] })).status, 400, "bad id");
    assert.equal((await put({ genres: [{ id: "favourites", games: ["aviator"] }] })).status, 400, "a new genre needs a name");
    assert.equal((await put({ genres: [{ id: "crash" }, { id: "crash" }] })).status, 400, "twice");
    const saved = await put({
      genres: [
        { id: "favourites", title: "Top picks", games: ["jetx", "aviator", "no-such-game"] },
        { id: "crash", title: "", games: ["aviator", "planecrash"] },
        { id: "slots", hidden: true },
      ],
      hidden_games: ["rider", "nope"],
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const lobby = (await app.api("GET", "/common/site")).body.data.lobby;
    assert.deepEqual(
      lobby.genres.map((g) => [g.id, g.title, g.hidden, g.games]),
      [
        ["favourites", "Top picks", false, ["jetx", "aviator"]],
        // aviator already sits in "favourites": a game is in one genre only.
        ["crash", "", false, ["planecrash"]],
        ["slots", "", true, []],
      ],
    );
    assert.deepEqual(lobby.hidden_games, ["rider"]);
    // Back to the site's own order.
    assert.equal((await put({ reset: true })).status, 200);
    assert.equal((await app.api("GET", "/common/site")).body.data.lobby, null);
  });

  test("sign-up is open by default; owners and admins close and reopen it", async () => {
    const admin = await adminWithRole("admin");
    assert.equal((await app.api("GET", "/common/site")).body.data.signup_open, true);
    assert.equal((await app.api("PUT", "/admin/site/signup", { token: (await adminWithRole("manager")).token, body: { open: false } })).status, 403);
    assert.equal((await app.api("PUT", "/admin/site/signup", { token: admin.token, body: { open: false } })).status, 200);
    assert.equal((await app.api("GET", "/common/site")).body.data.signup_open, false);
    const otp = await app.api("POST", "/auth/register-login", { body: { mobile: "9812300001" } });
    assert.equal(otp.status, 403);
    assert.equal(otp.body.code, "SIGNUP_CLOSED");
    assert.equal(await app.model("user.model").exists({ mobile: "9812300001" }), null, "no half-made account");
    // An existing player still gets their OTP.
    const { user } = await app.makeUser(0);
    assert.notEqual((await app.api("POST", "/auth/register-login", { body: { mobile: user.mobile } })).body.code, "SIGNUP_CLOSED");
    assert.equal((await app.api("PUT", "/admin/site/signup", { token: (await adminWithRole("manager")).token, body: { open: true } })).status, 403);
    assert.equal((await app.api("PUT", "/admin/site/signup", { token: admin.token, body: { open: true } })).status, 200);
    assert.equal((await app.api("GET", "/common/site")).body.data.signup_open, true);
    assert.notEqual((await app.api("POST", "/auth/register-login", { body: { mobile: "9812300002" } })).body.code, "SIGNUP_CLOSED");
    await app.api("PUT", "/admin/site/signup", { token: admin.token, body: { open: false } });
  });

  test("the help WhatsApp: set by owners and admins, read by the site", async () => {
    const admin = await adminWithRole("admin");
    assert.equal((await app.api("GET", "/common/site")).body.data.help_whatsapp, null, "unset: the brand's support WhatsApp");
    assert.equal((await app.api("PUT", "/admin/site/help", { token: (await adminWithRole("manager")).token, body: { whatsapp: "+91 98765 43210" } })).status, 403, "not managers");
    assert.equal((await app.api("PUT", "/admin/site/help", { token: admin.token, body: { whatsapp: "12345" } })).status, 400, "too short");
    const saved = await app.api("PUT", "/admin/site/help", { token: admin.token, body: { whatsapp: " +91 98765-43210 " } });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    assert.equal((await app.api("GET", "/common/site")).body.data.help_whatsapp, "+919876543210");
    assert.equal((await app.api("GET", "/admin/site", { token: admin.token })).body.data.help.whatsapp, "+919876543210");
    assert.equal((await app.api("PUT", "/admin/site/help", { token: admin.token, body: { whatsapp: "" } })).status, 200, "cleared");
    assert.equal((await app.api("GET", "/common/site")).body.data.help_whatsapp, null);
  });

  test("admins add players; an unfinished OTP sign-up gives way", async () => {
    const admin = await adminWithRole("admin");
    await app.model("user.model").collection.insertOne({ mobile: "9812300003", role: "user", isVerified: false });
    const made = await app.api("POST", "/admin/players", { token: admin.token, body: { name: "Kiran", mobile: "9812300003", password: "player-pass-9", email: "Kiran@Example.com" } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    const row = await app.model("user.model").findOne({ mobile: "9812300003" }).lean();
    assert.equal(row.isVerified, true);
    assert.equal(row.email, "kiran@example.com");
    assert.equal(row.agent, null);
    assert.ok(row.referral_code);
    assert.equal((await app.api("POST", "/admin/players", { token: admin.token, body: { mobile: "9812300004", password: "player-pass-9", email: "kiran@example.com" } })).status, 409, "email taken");
  });
});

describe("bank details from the withdraw page", () => {
  test("a player saves only their bank account, then can ask to withdraw", async () => {
    const { user, token } = await app.makeUser(500);
    await app.model("payment-setting.model").updateOne({ type: "amount_setting" }, { $set: { min_withdrawal_amount: 10, max_withdrawal_amount: 100000 } }, { upsert: true, strict: false });
    const before = await app.api("POST", "/user/add-withdraw-request", { token, body: { amount: 100 } });
    assert.equal(before.body.code, "BANK_DETAILS_REQUIRED", JSON.stringify(before.body));
    const bad = await app.api("PUT", "/user/bank-details", { token, body: { bank: "SBI", ac_holder_name: "Player", ac_no: "12ab", ifsc_code: "sbin0001" } });
    assert.equal(bad.status, 400);
    assert.ok(bad.body.formErrors.ac_no && bad.body.formErrors.ifsc_code);
    const saved = await app.api("PUT", "/user/bank-details", { token, body: { bank: " State Bank ", ac_holder_name: "Player One", ac_no: "1234 5678 9012", ifsc_code: "sbin0001234" } });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    assert.equal(saved.body.data.bankDetail.ifsc_code, "SBIN0001234");
    assert.equal(saved.body.data.bankDetail.ac_no, "123456789012");
    const profile = await app.api("GET", "/user/profile", { token });
    assert.equal(profile.body.data.bankDetail.bank, "State Bank");
    const after = await app.api("POST", "/user/add-withdraw-request", { token, body: { amount: 100 } });
    assert.doesNotMatch(after.body.message ?? "", /bank details/i, "the bank check passes (other rules may still apply)");
    assert.ok(user);
  });
});
