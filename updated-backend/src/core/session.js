const crypto = require("crypto");

const Token = require("../models/token.model");
const User = require("../models/user.model");
const { disconnectSession } = require("./realtime");
const { createSession, endOtherSessions } = require("./secure-channel");
const { issueSessionTokens, tokenUserOf } = require("./tokens");

const newRefreshToken = () => crypto.randomBytes(40).toString("hex");

const deviceOf = (req) => ({ ip: req.ip, userAgent: req.headers["user-agent"] });

const respondWithSession = (res, user, refreshToken, channel) => {
  const tokenUser = tokenUserOf(user);
  const { accessTokenJWT, refreshTokenJWT } = issueSessionTokens({ res, user: tokenUser, refreshToken, sid: channel.sid });
  return { tokenUser, accessTokenJWT, refreshTokenJWT, sid: channel.sid, serverKey: channel.serverKey };
};

/**
 * Session for an account, reusing its stored refresh token when there is one.
 * Returns null when that stored token has been revoked.
 */
const reuseOrCreateSession = async (req, res, account, channel) => {
  const existing = await Token.findOne({ user: account._id });
  if (existing) {
    if (!existing.isValid) return null;
    return respondWithSession(res, account, existing.refreshToken, channel);
  }
  const refreshToken = newRefreshToken();
  await Token.create({ refreshToken, ...deviceOf(req), user: account._id });
  return respondWithSession(res, account, refreshToken, channel);
};

// Fresh session that replaces the account's stored refresh token.
const replaceSession = async (req, res, account, channel) => {
  const refreshToken = newRefreshToken();
  await Token.findOneAndUpdate({ user: account._id }, { $set: { refreshToken, ...deviceOf(req), user: account._id } }, { upsert: true, new: true });
  return respondWithSession(res, account, refreshToken, channel);
};

// Fresh session stored alongside any existing ones.
const addSession = async (req, res, account, channel) => {
  const refreshToken = newRefreshToken();
  await Token.create({ refreshToken, ...deviceOf(req), user: account._id });
  return respondWithSession(res, account, refreshToken, channel);
};

/**
 * Opens the encrypted channel for a login from the browser's `client_key`.
 * Players keep one device: their other sessions end and their open game
 * connections are dropped. Returns `{ sid, serverKey }`, or null when the
 * key is missing or invalid.
 */
const openChannel = async (req, account, kind) => {
  const channel = await createSession({ account, kind, clientKey: req.body?.client_key, ip: req.ip, userAgent: req.headers["user-agent"] });
  if (!channel) return null;
  if (kind === "user") {
    await User.updateOne({ _id: account._id }, { $set: { active_session: channel.sid } });
    const ended = await endOtherSessions(account._id, "user", channel.sid);
    ended.forEach((sid) => disconnectSession(sid));
  }
  return channel;
};

/** The reply for a login whose browser sent no usable key. */
const CHANNEL_REQUIRED = { status: false, message: "Please update or reload the app to log in.", code: "CHANNEL_REQUIRED" };

module.exports = { reuseOrCreateSession, replaceSession, addSession, openChannel, CHANNEL_REQUIRED };
