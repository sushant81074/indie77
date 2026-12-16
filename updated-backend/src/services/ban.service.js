const BanLog = require("../models/ban-log.model");
const Token = require("../models/token.model");
const User = require("../models/user.model");
const { kickAccount } = require("../core/realtime");
const { endOtherSessions } = require("../core/secure-channel");

// Banning a player: they are refused everywhere at once.
//
// - The account is marked banned (`status: false` plus `ban`), which every
//   signed-in request, socket connection and login checks.
// - Every session's channel key is deleted, so even a stolen token can no
//   longer make a request the server will open.
// - Every live connection, on every API instance, is told why and dropped:
//   the player's open game and the site itself sign them out immediately.
//
// Bets already placed are honoured: shared rounds settle as usual and an open
// single-player game (Mines, Ludo, ...) stays where it was if the ban is lifted.
const REASON_MAX = 300;
const MAX_BAN_MS = 10 * 365 * 24 * 3600 * 1000;

const formatUntil = (until) =>
  new Date(until).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** What the player is told, e.g. "Your account is suspended until 21 Nov 2026, 10:00 am. Reason: ..." */
const banMessage = (ban) => {
  const when = ban?.until ? `suspended until ${formatUntil(ban.until)} (IST)` : "permanently suspended";
  return `Your account is ${when}.${ban?.reason ? ` Reason: ${ban.reason}` : ""} Contact support if you think this is a mistake.`;
};

/** The ban notice sent to the apps: `{ code, message, reason, until }`. */
const banNotice = (ban) => ({ code: "ACCOUNT_BANNED", message: banMessage(ban), reason: ban?.reason ?? null, until: ban?.until ?? null });

/** Whether a (lean) account is banned right now; a lapsed ban counts as not. */
const isBanned = (account) => account?.status === false && !(account.ban?.until && new Date(account.ban.until) <= new Date());

/** Lifts a temporary ban that has run out. Returns true if it lifted one. */
const liftIfExpired = async (account) => {
  if (account?.status !== false || !account.ban?.until || new Date(account.ban.until) > new Date()) return false;
  const lifted = await User.updateOne({ _id: account._id, status: false, "ban.until": { $lte: new Date() } }, { $set: { status: true, ban: null } });
  if (!lifted.modifiedCount) return false;
  await Token.updateMany({ user: account._id }, { $set: { isValid: true } });
  await BanLog.create({ user: account._id, action: "expired", reason: account.ban.reason, until: account.ban.until });
  return true;
};

/** Checks the inputs of a ban; returns an error message or null. */
const validateBan = ({ reason, hours }) => {
  if (typeof reason !== "string" || reason.trim().length < 3) return "Give a reason (at least 3 characters).";
  if (reason.trim().length > REASON_MAX) return `Keep the reason under ${REASON_MAX} characters.`;
  if (hours != null && !(Number.isFinite(Number(hours)) && Number(hours) > 0 && Number(hours) * 3600 * 1000 <= MAX_BAN_MS)) {
    return "The ban length must be between 1 hour and 10 years, or permanent.";
  }
  return null;
};

/**
 * Bans a player for `hours` (null = permanent) and throws them out of every
 * session and game. Returns `{ user, kicked }`, or null if there is no such player.
 */
const banPlayer = async ({ userId, reason, hours = null, adminId = null, ip = null, source = "admin", blocklist = false, prior = null, expect = null }) => {
  const ban = {
    reason: reason.trim(),
    until: hours == null ? null : new Date(Date.now() + Number(hours) * 3600 * 1000),
    at: new Date(),
    by: adminId,
    source,
    blocklist,
    prior,
  };
  // `expect`: extra conditions the account must still meet (nothing changed since it was read).
  const user = await User.findOneAndUpdate({ _id: userId, role: "user", ...(expect ?? {}) }, { $set: { status: false, ban, active_session: null } }, { new: true })
    .select("name mobile status ban")
    .lean();
  if (!user) return null;
  await Token.updateMany({ user: userId }, { $set: { isValid: false } });
  await endOtherSessions(userId, "user", null);
  const kicked = kickAccount(userId, "account_banned", banNotice(ban));
  await BanLog.create({ user: userId, action: "ban", reason: ban.reason, until: ban.until, admin: adminId, ip, kicked });
  return { user, kicked };
};

/** Lifts a player's ban. Returns the player, or null if there is no such player. */
const unbanPlayer = async ({ userId, adminId = null, ip = null }) => {
  const before = await User.findOne({ _id: userId, role: "user" }).select("status ban").lean();
  if (!before) return null;
  const user = await User.findByIdAndUpdate(userId, { $set: { status: true, ban: null } }, { new: true })
    .select("name mobile status ban")
    .lean();
  await Token.updateMany({ user: userId }, { $set: { isValid: true } });
  if (before.status === false) await BanLog.create({ user: userId, action: "unban", reason: before.ban?.reason ?? null, admin: adminId, ip });
  return user;
};

/**
 * Lifts a ban the provider's blocklist set, once its entry is gone: the ban it
 * took over (if any, and not run out) is put back, otherwise the player is let
 * back in. Only if the account still carries that blocklist ban (a ban set by
 * hand since then stays). Returns "restored", "lifted" or null.
 */
const liftBlocklistBan = async ({ userId }) => {
  const before = await User.findOne({ _id: userId, role: "user", status: false, "ban.blocklist": true }).select("ban").lean();
  if (!before) return null;
  const same = { _id: userId, status: false, "ban.blocklist": true, "ban.at": before.ban.at };
  const prior = before.ban.prior;
  if (prior?.reason && !(prior.until && new Date(prior.until) <= new Date())) {
    const back = { reason: prior.reason, until: prior.until ? new Date(prior.until) : null, at: prior.at ? new Date(prior.at) : new Date(), by: prior.by ?? null, source: prior.source ?? "admin", blocklist: false, prior: null };
    const r = await User.updateOne(same, { $set: { ban: back } });
    if (!r.modifiedCount) return null;
    await BanLog.create({ user: userId, action: "ban", reason: back.reason, until: back.until });
    return "restored";
  }
  const r = await User.updateOne(same, { $set: { status: true, ban: null } });
  if (!r.modifiedCount) return null;
  await Token.updateMany({ user: userId }, { $set: { isValid: true } });
  await BanLog.create({ user: userId, action: "unban", reason: before.ban.reason });
  return "lifted";
};

module.exports = { banPlayer, unbanPlayer, liftBlocklistBan, isBanned, liftIfExpired, banMessage, banNotice, validateBan };
