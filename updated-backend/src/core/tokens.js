const jwt = require("jsonwebtoken");

const config = require("../config/env");

const createJWT = (payload, options) => jwt.sign(payload, config.jwtSecret, options);

const verifyJWT = (token) => jwt.verify(token, config.jwtSecret);

const tokenUserOf = (user) => ({ name: user.name, userId: user._id, role: user.role });

// Access tokens last 6 hours, refresh tokens 2 days. Active players never
// notice: a request in an access token's last hour is answered with a fresh
// one (x-access-token), and an app whose access token did run out trades its
// refresh token for a new pair (POST /auth/refresh) and carries on.
const ACCESS_TTL_MS = 1000 * 60 * 60 * 6;
const REFRESH_TTL_MS = 1000 * 60 * 60 * 24 * 2;
const ACCESS_TTL = "6h";
const REFRESH_TTL = "2d";
// Access tokens are renewed when they have less than this left.
const RENEW_WITHIN_MS = 1000 * 60 * 60;

const accessTokenFor = (user, sid) => createJWT({ user, sid }, { expiresIn: ACCESS_TTL });
const refreshTokenFor = (user, refreshToken, sid) => createJWT({ user, refreshToken, sid }, { expiresIn: REFRESH_TTL });

/**
 * A signed-in request's token with our signature checked but not its age;
 * `expired` says whether it has run out (the caller decides what that means).
 */
const readSessionToken = (token) => {
  const payload = jwt.verify(token, config.jwtSecret, { ignoreExpiration: true });
  return { payload, expired: Boolean(payload.exp && payload.exp * 1000 <= Date.now()) };
};

/** A fresh access token for the same session when `payload`'s runs out within the hour, else null. */
const renewedAccessToken = (payload) => {
  if (!payload?.sid || (payload.exp && payload.exp * 1000 - Date.now() > RENEW_WITHIN_MS)) return null;
  return accessTokenFor(payload.user, payload.sid);
};

// Issues the access/refresh pair, sets them as signed cookies and returns
// them so the API can also send them in the body.
// `sid` is the encrypted channel's session (core/secure-channel.js).
const issueSessionTokens = ({ res, user, refreshToken, sid }) => {
  const accessTokenJWT = accessTokenFor(user, sid);
  const refreshTokenJWT = refreshTokenFor(user, refreshToken, sid);
  const cookie = { httpOnly: true, secure: config.isProduction, signed: true };
  res.cookie("accessToken", accessTokenJWT, { ...cookie, expires: new Date(Date.now() + ACCESS_TTL_MS) });
  res.cookie("refreshToken", refreshTokenJWT, { ...cookie, expires: new Date(Date.now() + REFRESH_TTL_MS) });
  return { accessTokenJWT, refreshTokenJWT };
};

module.exports = { createJWT, verifyJWT, readSessionToken, renewedAccessToken, tokenUserOf, issueSessionTokens, ACCESS_TTL_MS, REFRESH_TTL_MS };
