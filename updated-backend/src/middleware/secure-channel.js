const { MAX_SKEW_MS, openRequest, seal, sessionOf, touchSession } = require("../core/secure-channel");
const mongoose = require("mongoose");

const { readSessionToken, renewedAccessToken } = require("../core/tokens");

// The one call an expired access token may still make: trading the refresh token for a new pair.
const REFRESH_PATH = /\/auth\/refresh$/;
const User = require("../models/user.model");
const { banMessage, isBanned } = require("../services/ban.service");

// Opens every signed-in request's envelope (see core/secure-channel.js) and
// seals its reply. Requests without a token (login, register, public
// lists) pass through; routes that need a login also check `req.channel`,
// so a plain request with a valid token is still refused.
//
// Only a token the app sends itself (a header) opens the channel. A cookie
// alone is ignored: the browser sends the login cookie on every request to
// the same address (the web panels share it with the API), so a stale one
// must never block a login; a cookie-only request reaches its route without
// a channel, and routes that need a login refuse it there.
const tokenOf = (req) => {
  const [scheme, bearer] = (req.headers.authorization ?? "").split(" ");
  if (scheme === "Bearer" && bearer) return bearer;
  return req.headers.accesstoken ?? null;
};

// Refusals are plain (no channel yet) and carry the server's clock, so an
// app whose device clock is off can correct itself and retry.
const refuse = (res, status, message, code) => res.status(status).json({ status: false, message, code, server_time: Date.now() });

const secureChannel = async (req, res, next) => {
  const token = tokenOf(req);
  if (!token) return next();
  let payload;
  let expired;
  try {
    ({ payload, expired } = readSessionToken(token));
  } catch {
    return next(); // The route's own check answers 401.
  }
  // Run out: the app refreshes (POST /auth/refresh) and tries again.
  if (expired && !REFRESH_PATH.test(req.path)) return refuse(res, 401, "Your login needs refreshing.", "TOKEN_EXPIRED");
  const session = await sessionOf(payload.sid);
  if (!session || session.account !== String(payload.user?.userId)) {
    // A banned player's sessions are deleted; tell them why rather than "log in again".
    const userId = payload.user?.userId;
    const account = !session && mongoose.isValidObjectId(userId) ? await User.findById(userId).select("status ban").lean() : null;
    if (isBanned(account)) return refuse(res, 401, banMessage(account.ban), "ACCOUNT_BANNED");
    return refuse(res, 401, "Your session has ended. Please log in again.", "SESSION_ENDED");
  }
  let opened;
  try {
    opened = openRequest(session, req);
  } catch (error) {
    return refuse(res, 400, error.message, "BAD_ENVELOPE");
  }
  // The body (and the query, which never appears in the URL) come only from the envelope.
  if (!req.is("multipart/form-data")) req.body = opened.body?.body ?? {};
  req.query = opened.body?.query ?? {};
  req.channel = { sid: payload.sid, kind: session.kind, account: session.account, nonce: opened.nonce };
  // Keep the session alive while it is used, and hand the app a fresh token before its own runs out.
  await touchSession(payload.sid);
  const renewed = expired ? null : renewedAccessToken(payload);
  if (renewed) res.setHeader("x-access-token", renewed);
  const json = res.json.bind(res);
  res.json = (body) => json({ enc: seal(session.key, JSON.stringify(body ?? null), opened.nonce) });
  next();
};

module.exports = { secureChannel, MAX_SKEW_MS };
