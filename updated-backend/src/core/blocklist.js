// The provider's blocklist of phone numbers and emails (models/platform-block.model.js).
// The control panel replaces it whole; this panel then bans every player it
// matches (ban source "platform") and lifts its own earlier bans on anyone no
// longer listed. Sign-up and sign-in check it (middleware below) so a blocked
// person can't open a new account here either.

const PlatformBlock = require("../models/platform-block.model");
const User = require("../models/user.model");
const { banPlayer, liftBlocklistBan } = require("../services/ban.service");

const MAX_ENTRIES = 10000;
const CACHE_MS = 30 * 1000;
const DEFAULT_REASON = "Blocked by the provider";
// Checked only on strings of at most MAX_EMAIL characters (the pattern is slow on long ones).
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL = 254;
const MAX_MOBILE = 32;
// Emails are matched case-blind, using the users' email_caseless index.
const CASELESS = { locale: "en", strength: 2 };

/** Last 10 digits of a phone number, or null. */
const normalMobile = (value) => {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value);
  if (text.length > MAX_MOBILE) return null;
  const digits = text.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : null;
};
const normalEmail = (value) => {
  if (typeof value !== "string" || value.length > MAX_EMAIL + 20) return null;
  const email = value.trim().toLowerCase();
  return email.length <= MAX_EMAIL && EMAIL.test(email) ? email : null;
};
const normal = (kind, value) => (kind === "mobile" ? normalMobile(value) : kind === "email" ? normalEmail(value) : null);

let cache = null;
const load = async () => {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache;
  const rows = await PlatformBlock.find().lean();
  cache = { at: Date.now(), mobile: new Set(rows.filter((r) => r.kind === "mobile").map((r) => r.value)), email: new Set(rows.filter((r) => r.kind === "email").map((r) => r.value)) };
  return cache;
};

/** True when this mobile or email is on the provider's blocklist. */
const isBlocked = async ({ mobile, email } = {}) => {
  const m = normalMobile(mobile);
  const e = normalEmail(email);
  if (!m && !e) return false;
  const list = await load();
  return Boolean((m && list.mobile.has(m)) || (e && list.email.has(e)));
};

const list = async () => {
  const rows = await PlatformBlock.find().sort({ kind: 1, value: 1 }).lean();
  const latest = rows.reduce((max, r) => (r.updatedAt > max ? r.updatedAt : max), null);
  return { entries: rows.map((r) => ({ kind: r.kind, value: r.value, reason: r.reason })), updated_at: latest };
};

/** A ban as stored, without what a takeover adds (kept as a takeover's `prior`). */
const plainBan = (ban) => {
  if (!ban?.reason) return null;
  const b = typeof ban.toObject === "function" ? ban.toObject() : ban;
  return { reason: b.reason, until: b.until ?? null, at: b.at ?? null, by: b.by ?? null, source: b.source ?? "admin" };
};
const lapsed = (ban) => Boolean(ban?.until && new Date(ban.until) <= new Date());

/**
 * Bans an account with the blocklist's own ban. A ban it already has (set by
 * an admin or the provider by hand) is taken over and kept, to be put back
 * when the entry is removed. `expect` guards against a change since it was read.
 */
const blocklistBan = (user, reason, expect = null) => {
  const prior = user.status === false && user.ban && !user.ban.blocklist && !lapsed(user.ban) ? plainBan(user.ban) : null;
  return banPlayer({ userId: user._id, reason, source: "platform", blocklist: true, prior, expect });
};

/** Players whose mobile or email is listed (mobile is stored as 10 digits; email as typed, so matched case-blind). */
const playersMatching = async (entries) => {
  const mobiles = entries.filter((e) => e.kind === "mobile").map((e) => e.value);
  const emails = entries.filter((e) => e.kind === "email").map((e) => e.value);
  if (!mobiles.length && !emails.length) return [];
  const found = [];
  if (mobiles.length) found.push(...(await User.find({ role: "user", mobile: { $in: mobiles } }).select("_id mobile email status ban").lean()));
  if (emails.length) found.push(...(await User.find({ role: "user", email: { $in: emails } }).collation(CASELESS).select("_id mobile email status ban").lean()));
  return [...new Map(found.map((u) => [String(u._id), u])).values()];
};

const doReplace = async (entries) => {
  if (!Array.isArray(entries)) throw Object.assign(new Error("entries must be a list."), { status: 400 });
  if (entries.length > MAX_ENTRIES) throw Object.assign(new Error(`At most ${MAX_ENTRIES} entries.`), { status: 400 });
  const clean = new Map();
  const refused = [];
  for (const entry of entries) {
    const value = normal(entry?.kind, entry?.value);
    if (!value) {
      refused.push(entry);
      continue;
    }
    clean.set(`${entry.kind}:${value}`, { kind: entry.kind, value, reason: String(entry.reason ?? "").trim().slice(0, 300) || null });
  }
  const next = [...clean.values()];

  await PlatformBlock.deleteMany({ $nor: next.length ? next.map(({ kind, value }) => ({ kind, value })) : [{ _id: null }] });
  if (next.length) await PlatformBlock.bulkWrite(next.map((e) => ({ updateOne: { filter: { kind: e.kind, value: e.value }, update: { $set: { reason: e.reason } }, upsert: true } })));
  cache = null;

  // Ban whoever is listed now; lift the blocklist's earlier bans on whoever isn't.
  let banned = 0;
  let unbanned = 0;
  const listed = await playersMatching(next);
  const listedIds = new Set(listed.map((u) => String(u._id)));
  const reasonFor = (u) => next.find((e) => (e.kind === "mobile" && e.value === u.mobile) || (e.kind === "email" && e.value === String(u.email ?? "").toLowerCase()))?.reason ?? DEFAULT_REASON;
  for (const u of listed) {
    if (u.status === false && u.ban?.blocklist) continue; // already the blocklist's
    // Unchanged since it was read: a ban set meanwhile is taken over on the next push or sign-in.
    const expect = u.status === false && u.ban ? { status: false, "ban.at": u.ban.at } : { status: u.status ?? true };
    if (await blocklistBan(u, reasonFor(u), expect)) banned += 1;
  }
  // Only the blocklist's own bans are lifted (putting back any ban they took over).
  const held = await User.find({ role: "user", status: false, "ban.blocklist": true }).select("_id").lean();
  for (const u of held) {
    if (listedIds.has(String(u._id))) continue;
    if (await liftBlocklistBan({ userId: u._id })) unbanned += 1;
  }
  return { count: next.length, banned, unbanned, refused: refused.length };
};

// One replacement at a time (two pushes close together would otherwise interleave).
let queue = Promise.resolve();
/**
 * Replaces the blocklist. Returns { count, banned, unbanned, refused } where
 * refused lists entries that weren't a valid phone number or email.
 */
const replace = (entries) => {
  const run = queue.then(() => doReplace(entries));
  queue = run.catch(() => {});
  return run;
};

/** Whether this player's own number or email is listed. */
const listedEntry = async (user) => {
  const m = normalMobile(user?.mobile);
  const e = normalEmail(user?.email);
  const or = [m && { kind: "mobile", value: m }, e && { kind: "email", value: e }].filter(Boolean);
  return or.length ? PlatformBlock.findOne({ $or: or }).lean() : null;
};

/**
 * Bans an account the moment it turns out to be listed (one made after the
 * list arrived, say). Returns the account's ban if it is listed, else null.
 */
const enforce = async (user) => {
  if (!user || !(await isBlocked({ mobile: user.mobile, email: user.email }))) return null;
  if (user.status === false && user.ban?.blocklist) return user.ban;
  const entry = await listedEntry(user);
  if (!entry) return null;
  const done = await blocklistBan(user, entry.reason || DEFAULT_REASON);
  return done?.user?.ban ?? null;
};

/** Express middleware for sign-up / sign-in routes: refuses a blocked mobile or email before anything is sent. */
const refuseBlocked = async (req, res, next) => {
  try {
    const { mobile, email } = req.body ?? {};
    // Only plain values (an object here would be a query operator).
    if ((mobile != null && typeof mobile !== "string" && typeof mobile !== "number") || (email != null && typeof email !== "string")) {
      return res.status(400).json({ status: false, message: "Invalid mobile number or email." });
    }
    if (await isBlocked({ mobile, email })) {
      return res.status(403).json({ status: false, code: "ACCOUNT_BLOCKED", message: "This account can't be used here. Contact support." });
    }
  } catch (error) {
    return next(error);
  }
  next();
};

module.exports = { isBlocked, list, replace, enforce, listedEntry, refuseBlocked, normalMobile, normalEmail, DEFAULT_REASON };
