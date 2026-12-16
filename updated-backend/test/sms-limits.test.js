// The SMS sender's limits (services/sms.service.js): codes cost money, so one number gets at
// most one code a minute and 5 an hour, and the panel at most SMS_DAILY_LIMIT a day. Uses the
// real module (not the stub in helpers.js) and never reaches a provider.
process.env.SMS_DAILY_LIMIT = "7";

const assert = require("node:assert/strict");
const { beforeEach, describe, test, mock } = require("node:test");

const sms = require("../src/services/sms.service");

beforeEach(() => sms.resetLimits());

describe("SMS send limits", () => {
  test("one code a minute per number, 5 an hour", () => {
    const clock = mock.timers;
    clock.enable({ apis: ["Date"], now: Date.parse("2026-12-12T10:00:00Z") });
    try {
      sms.allow("9811110001");
      assert.throws(() => sms.allow("9811110001"), sms.SmsLimitError, "a second code within a minute");
      sms.allow("9811110002"); // another number is not held up
      for (let i = 0; i < 4; i++) {
        clock.tick(60 * 1000);
        sms.allow("9811110001");
      }
      clock.tick(60 * 1000);
      assert.throws(() => sms.allow("9811110001"), /Too many codes/, "the 6th in an hour");
      clock.tick(60 * 60 * 1000);
      sms.allow("9811110001"); // an hour later it may go again
    } finally {
      clock.reset();
    }
  });

  test("the daily limit stops every number", () => {
    for (let i = 0; i < 7; i++) sms.allow(`98222200${String(i).padStart(2, "0")}`);
    assert.throws(() => sms.allow("9822220099"), /can't be sent right now/);
  });

  test("ready only with the Fazpass keys", () => {
    assert.equal(sms.ready(), Boolean(process.env.FAZPASS_MERCHANT_KEY && process.env.FAZPASS_GATEWAY_KEY));
  });
});
