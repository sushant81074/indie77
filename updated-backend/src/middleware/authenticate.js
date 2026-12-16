const crypto = require("crypto");
const mongoose = require("mongoose");

const config = require("../config/env");
const { verifyJWT } = require("../core/tokens");
const { AppError, ForbiddenError, UnauthenticatedError } = require("../core/errors");
const platform = require("../core/platform");
const adminRoles = require("../core/admin-roles");
const Admin = require("../models/admin.model");
const User = require("../models/user.model");
const { banMessage, isBanned, liftIfExpired } = require("../services/ban.service");
const blocklist = require("../core/blocklist");

// Tokens can arrive as signed cookies, as `accessToken`/`refereshToken`
// headers, or as `Authorization: Bearer <token>` (which wins).
const readTokens = (req, { allowHeaderPair }) => {
  let { accessToken, refreshToken } = req.signedCookies ?? {};
  if (allowHeaderPair && (!accessToken || !refreshToken)) {
    accessToken = req.headers.accesstoken;
    refreshToken = req.headers.refereshtoken;
  }
  const [scheme, bearer] = (req.headers.authorization ?? "").split(" ");
  if (scheme === "Bearer") accessToken = bearer;
  return { accessToken, refreshToken };
};

// Signed-in requests must have come through the encrypted channel for the
// token's own session (middleware/secure-channel.js).
const resolveUser = async (req, res, options) => {
  const { accessToken } = readTokens(req, options);
  let payload;
  try {
    payload = verifyJWT(accessToken);
  } catch {
    throw new UnauthenticatedError();
  }
  if (!payload.sid || req.channel?.sid !== payload.sid) throw new UnauthenticatedError("Please log in again.", "SESSION_ENDED");
  return payload.user;
};

// One device at a time: a newer login replaces the session, and players an
// admin has blocked (or deleted) lose access at once. One read, as before.
const authenticateUser = async (req, res, next) => {
  req.user = await resolveUser(req, res, { allowHeaderPair: true });
  const userId = req.user?.userId;
  if (req.channel.kind !== "user" || !mongoose.isValidObjectId(userId)) throw new UnauthenticatedError();
  const account = await User.findById(userId).select("status ban is_deleted active_session mobile email").lean();
  if (!account || account.is_deleted) throw new UnauthenticatedError("Your account is not active.");
  // Listed on the provider's blocklist since it signed in (or made after the list came): banned now.
  if (account.status !== false) {
    const listed = await blocklist.enforce(account);
    if (listed) throw new UnauthenticatedError(banMessage(listed), "ACCOUNT_BANNED");
  }
  if (account.status === false) {
    if (isBanned(account)) throw new UnauthenticatedError(banMessage(account.ban), "ACCOUNT_BANNED");
    await liftIfExpired(account);
    throw new UnauthenticatedError("Please log in again.", "SESSION_ENDED");
  }
  if (account.active_session !== req.channel.sid) throw new UnauthenticatedError("You signed in on another device.", "SESSION_REPLACED");
  next();
};

// Admin routes additionally require the token to belong to an admin account
// (player tokens are valid JWTs too, so a signature check alone is not enough).
// Requests from the provider's control panel act as an admin
// (middleware/platform.js); a panel the provider has locked refuses its own admins.
const requireAdmin = async (req, res, next) => {
  if (req.channel?.platform && req.platform) return next();
  const state = await platform.currentState();
  if (state.level !== "active") throw new AppError(state.message, state.level === "suspended" ? 503 : 423);
  req.user = await resolveUser(req, res, { allowHeaderPair: false });
  const admin = req.channel.kind === "admin" && mongoose.isValidObjectId(req.user?.userId) ? await Admin.findOne({ _id: req.user.userId, delete_status: { $ne: true } }).select("role").lean() : null;
  if (!admin) throw new ForbiddenError();
  // The admin's role (core/admin-roles.js): what this request needs.
  const role = admin.role ?? "owner";
  const path = `${req.baseUrl}${req.path}`.replace(/^\/api\/v1/, "");
  if (!adminRoles.allowed(role, req.method, path)) {
    return res.status(403).json({ status: false, code: "ROLE_FORBIDDEN", message: `Your role (${role}) can't do that. Ask the panel's owner.` });
  }
  req.admin = { id: String(admin._id), role };
  next();
};

const sameSecret = (a, b) => {
  const left = Buffer.from(String(a ?? ""));
  const right = Buffer.from(String(b ?? ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

// Server-to-server endpoints: the caller must present INTERNAL_API_KEY.
const requireInternalKey = (req, res, next) => {
  if (!config.internalApiKey || !sameSecret(req.headers["x-internal-key"], config.internalApiKey)) {
    throw new ForbiddenError("Access denied.");
  }
  next();
};

module.exports = { authenticateUser, requireAdmin, requireInternalKey };
