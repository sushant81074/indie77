// Sign-up with a number verified by Firebase (POST /auth/register-phone): the number comes only
// from the verified token, the old OTP sign-up gives way, and the site learns the Firebase settings.
process.env.FIREBASE_PROJECT_ID = "panel-test";
process.env.FIREBASE_WEB_API_KEY = "web-key-test";

const assert = require("node:assert/strict");
const { after, before, describe, test } = require("node:test");

const { startApp } = require("./helpers");
const phoneVerify = require("../src/services/phone-verify.service");

let app;
before(async () => {
  app = await startApp();
  // Stand-in for Google's check: "ok:<number>" is a fresh token for that number.
  phoneVerify.setVerifier(async (token) => {
    const [kind, phone, age] = token.split(":");
    if (kind !== "ok-token-for-tests") throw new phoneVerify.PhoneVerifyError("The verification has expired. Send a new code.");
    return { sub: `uid-${phone}`, phone_number: phone, auth_time: Math.floor(Date.now() / 1000) - Number(age ?? 0) };
  });
});
after(async () => {
  phoneVerify.setVerifier(null);
  await app.stop();
});

const owner = async () => {
  const admin = await app.model("admin.model").create({ name: "owner", email: `o${Date.now()}${Math.random()}@test.local`, password: "x", status: true, role: "owner" });
  return app.signIn(admin, "admin");
};

describe("sign-up with a Firebase-verified number", () => {
  test("site settings, closed sign-up, old OTP sign-up refused", async () => {
    const site = (await app.api("GET", "/common/site")).body.data;
    assert.deepEqual(site.phone_verify, { provider: "firebase", config: { apiKey: "web-key-test", authDomain: "panel-test.firebaseapp.com", projectId: "panel-test" } });
    const body = { id_token: "ok-token-for-tests:+919811112222", password: "player-pass-1", confirm_password: "player-pass-1", tandc: 1 };
    const token = await owner();
    assert.equal((await app.api("PUT", "/admin/site/signup", { token, body: { open: false } })).status, 200);
    const closed = await app.api("POST", "/auth/register-phone", { body });
    assert.equal(closed.status, 403);
    assert.equal(closed.body.code, "SIGNUP_CLOSED");
    assert.equal((await app.api("PUT", "/admin/site/signup", { token, body: { open: true } })).status, 200);
    const old = await app.api("POST", "/auth/register", { body: { mobile: "9811113333", password: "player-pass-1", confirm_password: "player-pass-1", dialCode: "+91", tandc: 1 } });
    assert.equal(old.body.code, "PHONE_VERIFY_REQUIRED");
    const otp = await app.api("POST", "/auth/register-login", { body: { mobile: "9811113333" } });
    if (otp.status !== 404) assert.equal(otp.body.code, "PHONE_VERIFY_REQUIRED");
  });

  test("makes a verified player from the token's number only", async () => {
    const reg = await app.api("POST", "/auth/register-phone", { body: { id_token: "ok-token-for-tests:+919811112222", mobile: "9000000000", password: "player-pass-1", confirm_password: "player-pass-1", tandc: 1 } });
    // Past the checks: this test client opens no secure channel, so it stops at sign-in.
    assert.equal(reg.body.code, "CHANNEL_REQUIRED", JSON.stringify(reg.body));
    const user = await app.model("user.model").findOne({ mobile: "9811112222" }).lean();
    assert.ok(user?.isVerified);
    assert.equal(user.dial_code, "+91");
    assert.equal(await app.model("user.model").exists({ mobile: "9000000000" }), null, "the body's number is ignored");
    const again = await app.api("POST", "/auth/register-phone", { body: { id_token: "ok-token-for-tests:+919811112222", password: "player-pass-1", confirm_password: "player-pass-1", tandc: 1 } });
    assert.equal(again.status, 409);
    const login = await app.api("POST", "/auth/login-mobile", { body: { mobile: "9811112222", password: "player-pass-1" } });
    assert.equal(login.body.code, "CHANNEL_REQUIRED", "the password works");
  });

  test("refuses bad, stale, foreign and missing verifications", async () => {
    const base = { password: "player-pass-1", confirm_password: "player-pass-1", tandc: 1 };
    for (const id_token of ["forged:+919811114444", "ok-token-for-tests:+919811114444:3600", "ok-token-for-tests:+14155550100", undefined]) {
      const r = await app.api("POST", "/auth/register-phone", { body: { ...base, id_token } });
      assert.equal(r.status, 400, `${id_token}: ${JSON.stringify(r.body)}`);
    }
    const short = await app.api("POST", "/auth/register-phone", { body: { ...base, id_token: "ok-token-for-tests:+919811115555", password: "short", confirm_password: "short" } });
    assert.equal(short.status, 400);
    assert.equal(await app.model("user.model").exists({ mobile: { $in: ["9811114444", "9811115555"] } }), null);
  });
});
