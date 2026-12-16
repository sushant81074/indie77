// With Firebase set up, OTP login and forgot password use Firebase codes only: the old endpoints
// check the number and send nothing (no Fazpass), and the Firebase proof logs in
// (POST /auth/login-phone) or sets a new password (POST /auth/reset-password-phone).
process.env.FIREBASE_PROJECT_ID = "panel-test";
process.env.FIREBASE_WEB_API_KEY = "web-key-test";

const assert = require("node:assert/strict");
const { after, before, describe, test } = require("node:test");

const { startApp } = require("./helpers");
const phoneVerify = require("../src/services/phone-verify.service");

let app;
before(async () => {
  app = await startApp();
  // Stand-in for Google's check: "ok-token-for-tests:<number>[:age]" is a token for that number.
  phoneVerify.setVerifier(async (token) => {
    const [kind, phone, age] = String(token).split(":");
    if (kind !== "ok-token-for-tests") throw new phoneVerify.PhoneVerifyError("The verification has expired. Send a new code.");
    return { sub: `uid-${phone}`, phone_number: phone, auth_time: Math.floor(Date.now() / 1000) - Number(age ?? 0) };
  });
});
after(async () => {
  phoneVerify.setVerifier(null);
  await app.stop();
});

const player = async (mobile, extra = {}) => {
  await app.api("POST", "/auth/register-phone", { body: { id_token: `ok-token-for-tests:+91${mobile}`, password: "first-pass-1", confirm_password: "first-pass-1", tandc: 1 } });
  if (Object.keys(extra).length) await app.model("user.model").updateOne({ mobile }, { $set: extra });
  return app.model("user.model").findOne({ mobile }).lean();
};

describe("OTP login and forgot password with Firebase codes", () => {
  test("old endpoints check the number and send no code", async () => {
    await player("9822220001");
    const login = await app.api("POST", "/auth/register-login", { body: { mobile: "9822220001" } });
    assert.equal(login.status, 200, JSON.stringify(login.body));
    assert.equal(login.body.firebase, true);
    assert.equal(login.body.verificationToken, undefined);
    const forgot = await app.api("POST", "/auth/forgot-password", { body: { mobile: "9822220001" } });
    assert.equal(forgot.body.firebase, true);
    assert.equal(forgot.body.verificationToken, undefined);
    const user = await app.model("user.model").findOne({ mobile: "9822220001" }).lean();
    assert.ok(!user.passwordToken, "no reset code was made");
    assert.ok(!user.otp, "no login code was made");
    // Numbers without an account get no code.
    const unknown = await app.api("POST", "/auth/register-login", { body: { mobile: "9822220099" } });
    assert.equal(unknown.body.code, "PHONE_VERIFY_REQUIRED");
    assert.equal((await app.api("POST", "/auth/forgot-password", { body: { mobile: "9822220099" } })).body.status, false);
    assert.equal((await app.api("POST", "/auth/resend-otp", { body: { mobile: "9822220001", verificationToken: "x" } })).body.code, "FIREBASE_CODES");
  });

  test("login-phone logs in the verified number's account only", async () => {
    await player("9822220002");
    const ok = await app.api("POST", "/auth/login-phone", { body: { id_token: "ok-token-for-tests:+919822220002", mobile: "9822220001" } });
    // Past the checks: the test client opens no secure channel, so it stops at sign-in.
    assert.equal(ok.body.code, "CHANNEL_REQUIRED", JSON.stringify(ok.body));
    const none = await app.api("POST", "/auth/login-phone", { body: { id_token: "ok-token-for-tests:+919822220098" } });
    assert.equal(none.status, 404);
    assert.equal(none.body.code, "NO_ACCOUNT");
    for (const id_token of ["forged:+919822220002", "ok-token-for-tests:+919822220002:3600", undefined]) {
      const bad = await app.api("POST", "/auth/login-phone", { body: { id_token } });
      assert.equal(bad.status, 400, `${id_token}: ${JSON.stringify(bad.body)}`);
    }
  });

  test("a banned account can't log in with a code", async () => {
    await player("9822220003", { status: false, ban: { reason: "test", until: null } });
    const r = await app.api("POST", "/auth/login-phone", { body: { id_token: "ok-token-for-tests:+919822220003" } });
    assert.equal(r.status, 403, JSON.stringify(r.body));
    assert.equal(r.body.code, "ACCOUNT_BANNED");
  });

  test("reset-password-phone sets the new password for the verified number", async () => {
    await player("9822220004");
    const short = await app.api("POST", "/auth/reset-password-phone", { body: { id_token: "ok-token-for-tests:+919822220004", password: "short" } });
    assert.equal(short.status, 400);
    const stale = await app.api("POST", "/auth/reset-password-phone", { body: { id_token: "ok-token-for-tests:+919822220004:3600", password: "second-pass-2" } });
    assert.equal(stale.status, 400);
    const none = await app.api("POST", "/auth/reset-password-phone", { body: { id_token: "ok-token-for-tests:+919822220097", password: "second-pass-2" } });
    assert.equal(none.body.code, "NO_ACCOUNT");
    const ok = await app.api("POST", "/auth/reset-password-phone", { body: { id_token: "ok-token-for-tests:+919822220004", mobile: "9822220002", password: "second-pass-2" } });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const oldPass = await app.api("POST", "/auth/login-mobile", { body: { mobile: "9822220004", password: "first-pass-1" } });
    assert.equal(oldPass.body.message, "Incorrect Password");
    const newPass = await app.api("POST", "/auth/login-mobile", { body: { mobile: "9822220004", password: "second-pass-2" } });
    assert.equal(newPass.body.code, "CHANNEL_REQUIRED", "the new password works");
    const other = await app.api("POST", "/auth/login-mobile", { body: { mobile: "9822220002", password: "first-pass-1" } });
    assert.equal(other.body.code, "CHANNEL_REQUIRED", "the body's number is ignored");
  });
});
