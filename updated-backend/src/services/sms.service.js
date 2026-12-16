const axios = require("axios");

const config = require("../config/env");
const { AppError } = require("../core/errors");

// Codes by SMS through Fazpass (FAZPASS_MERCHANT_KEY / FAZPASS_GATEWAY_KEY), for a panel without
// Firebase. With Firebase set (the standard, ops/CLIENT-LAUNCH.md), every code goes through
// Firebase Phone Auth instead (services/phone-verify.service.js) and nothing is sent from here. Every code costs money, so sends are limited
// per number and per day (see `allow`).

const FAZPASS_URL = "https://api.fazpass.com/v1/otp/send";
const TEST_OTP = "123456";

const randomOtp = () => Math.floor(Math.random() * 900000 + 100000);

// QA numbers listed in OTP_TEST_NUMBERS always get a fixed code.
const otpFor = (mobile) => (config.sms.testNumbers.includes(mobile) ? TEST_OTP : randomOtp());

class SmsLimitError extends AppError {
  constructor(message) {
    super(message, 429);
  }
}

// Send limits, per instance (the panel runs one API process).
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const recent = new Map(); // mobile -> send times in the last hour
let day = "";
let sentToday = 0;

/** Throws SmsLimitError when this number (or the panel, today) has had enough codes. */
const allow = (mobile) => {
  const now = Date.now();
  const times = (recent.get(mobile) ?? []).filter((t) => now - t < HOUR);
  if (times.length && now - times[times.length - 1] < config.sms.gapSeconds * 1000) {
    throw new SmsLimitError("A code was just sent. Wait a minute before asking for another.");
  }
  if (times.length >= config.sms.perNumberPerHour) throw new SmsLimitError("Too many codes for this number. Try again in an hour.");
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    sentToday = 0;
  }
  if (sentToday >= config.sms.dailyLimit) {
    console.error(`SMS daily limit reached (${config.sms.dailyLimit}); no more codes today. Raise SMS_DAILY_LIMIT if this is real traffic.`);
    throw new SmsLimitError("Codes can't be sent right now. Please try again later.");
  }
  times.push(now);
  recent.set(mobile, times);
  sentToday += 1;
  if (recent.size > 50000) for (const [key, list] of recent) if (now - list[list.length - 1] >= HOUR) recent.delete(key);
};

const sendWithFazpass = async ({ phone, otp }) => {
  const { data } = await axios.post(
    FAZPASS_URL,
    { phone, otp: otp.toString(), gateway_key: config.sms.gatewayKey },
    { headers: { Authorization: `Bearer ${config.sms.merchantKey}`, "Content-Type": "application/json" } },
  );
  return { success: data.status, message: data.message, otp: data.data?.otp, details: data.data };
};

// Sends `otp` to the number through the configured provider.
const sendOtp = async ({ mobile, otp, dialCode = "+91" }) => {
  allow(String(mobile));
  const phone = `${dialCode}${mobile}`;
  try {
    return await sendWithFazpass({ phone, otp });
  } catch (error) {
    console.error("OTP provider error (Fazpass):", error.response?.data || error.name || "", error.message);
    throw new AppError("The code couldn't be sent. Please try again in a minute.", 502);
  }
};

/** True when this panel can send codes (Fazpass keys set). */
const ready = () => Boolean(config.sms.merchantKey && config.sms.gatewayKey);

// For tests: forget the send limits.
const resetLimits = () => {
  recent.clear();
  day = "";
  sentToday = 0;
};

module.exports = { otpFor, randomOtp, sendOtp, allow, ready, resetLimits, SmsLimitError };
