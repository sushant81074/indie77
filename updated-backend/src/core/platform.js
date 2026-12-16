const crypto = require("crypto");

const config = require("../config/env");
const Admin = require("../models/admin.model");
const PlatformLog = require("../models/platform-log.model");
const PlatformState = require("../models/platform-state.model");
const { publish, subscribe } = require("./bus");

// The platform channel: how the provider's control panel (the super admin)
// reaches this panel, server to server.
//
// Each panel has its own long random key (PLATFORM_KEY) that only it and the
// control panel hold. Every platform request is signed with it:
//
//   x-platform-client   this panel's code (PLATFORM_CLIENT_CODE)
//   x-platform-ts       the sender's clock, in ms
//   x-platform-nonce    a one-time number
//   x-platform-actor    who is acting at the control panel (for the logs)
//   x-platform-sig      HMAC-SHA256 over everything below, in hex
//
//   v1 \n client \n ts \n nonce \n METHOD \n path-and-query \n sha256(body) \n actor
//
// A request that is stale (over a minute), replayed, aimed at another panel,
// method or URL, or whose body was changed, is refused.
const VERSION = "v1";
const MAX_SKEW_MS = 60_000;

/** True when this panel is managed by a control panel. */
const enabled = () => Boolean(config.platform.key && config.platform.clientCode);

const sha256 = (data) => crypto.createHash("sha256").update(data ?? "").digest("hex");

const signatureFor = (key, { client, ts, nonce, method, url, bodyHash, actor }) =>
  crypto.createHmac("sha256", key).update([VERSION, client, ts, nonce, method, url, bodyHash, actor].join("\n")).digest("hex");

const sameText = (a, b) => {
  const left = Buffer.from(String(a ?? ""));
  const right = Buffer.from(String(b ?? ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

// One-time numbers seen in the last two minutes.
const seen = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [nonce, expires] of seen) if (expires < now) seen.delete(nonce);
}, 15_000).unref();

/**
 * Checks a request's platform signature. Returns `{ actor, nonce }`, or
 * throws an Error whose message says why it was refused.
 */
const verifyRequest = (req) => {
  if (!enabled()) throw new Error("This panel is not connected to a control panel.");
  const header = (name) => String(req.headers[name] ?? "");
  const client = header("x-platform-client");
  const ts = header("x-platform-ts");
  const nonce = header("x-platform-nonce");
  const actor = header("x-platform-actor");
  if (client !== config.platform.clientCode) throw new Error("The request is for another panel.");
  if (!(Math.abs(Date.now() - Number(ts)) <= MAX_SKEW_MS)) throw new Error("The request has expired. Check the server clocks.");
  if (nonce.length < 16) throw new Error("The request could not be verified.");
  const expected = signatureFor(config.platform.key, { client, ts, nonce, method: req.method, url: req.originalUrl, bodyHash: sha256(req.rawBody), actor });
  if (!sameText(header("x-platform-sig"), expected)) throw new Error("The request could not be verified.");
  if (seen.has(nonce)) throw new Error("The request was already used.");
  seen.set(nonce, Date.now() + 2 * MAX_SKEW_MS);
  let name = actor;
  try {
    name = decodeURIComponent(actor);
  } catch {
    // Kept as sent.
  }
  return { actor: name.slice(0, 120) || "control panel", nonce };
};

// ---- The stand-in admin ----
//
// Admin tools record who acted (bans, voids, switches) as an Admin id. Actions
// taken from the control panel are recorded against this account. It can
// never sign in: it is marked deleted (the login skips those) and its
// password is not a hash of anything.
const PLATFORM_ADMIN_EMAIL = "platform@control.invalid";
let platformAdmin;
const platformAdminId = async () => {
  if (platformAdmin) return platformAdmin;
  const found = await Admin.findOneAndUpdate(
    { email: PLATFORM_ADMIN_EMAIL },
    { $setOnInsert: { email: PLATFORM_ADMIN_EMAIL, name: "Platform", password: `!${crypto.randomBytes(24).toString("hex")}`, status: false, delete_status: true, is_platform: true } },
    { upsert: true, new: true },
  ).lean();
  platformAdmin = String(found._id);
  return platformAdmin;
};

// ---- The panel's state (the provider's switch) ----
//
//   active        everything works
//   admin_locked  players carry on; the client's admins are locked out
//   suspended     closed to players and to the client's admins
//
// Only the control panel changes it. Read on every request, so it is cached
// for a few seconds; a change reaches every instance at once over the bus.
const LEVELS = ["active", "admin_locked", "suspended"];
const ACTIVE = Object.freeze({ level: "active", reason: "", message: "", since: null, by: "" });
const CACHE_MS = 3000;
const TOPIC = "platform-state";
let cached = null;
let cachedAt = 0;

const shape = (row) => (row ? { level: row.level, reason: row.reason ?? "", message: row.message ?? "", since: row.since ?? null, by: row.by ?? "" } : ACTIVE);

const currentState = async () => {
  if (cached && Date.now() - cachedAt < CACHE_MS) return cached;
  cached = shape(await PlatformState.findOne({ key: "state" }).lean());
  cachedAt = Date.now();
  return cached;
};

const listeners = new Set();
/** Runs `handler(state)` whenever the state changes (on any instance). */
const onStateChange = (handler) => listeners.add(handler);
let listening = false;
const listen = () => {
  if (listening) return;
  listening = true;
  subscribe(TOPIC, () => {
    cached = null;
    currentState()
      .then((state) => listeners.forEach((handler) => handler(state)))
      .catch((error) => console.error("Platform state refresh failed:", error.message));
  });
};

const DEFAULT_MESSAGES = {
  admin_locked: "This panel is locked. Please contact your provider.",
  suspended: "We are down for maintenance. Please check back soon.",
};

const log = (actor, action, detail = {}) => PlatformLog.create({ actor, action, detail }).catch((error) => console.error("Platform log failed:", error.message));

/** Sets the state; returns `{ state, changed }`. `message` is what players (or admins) are told. */
const setState = async ({ level, reason = "", message = "", actor = "" }) => {
  if (!LEVELS.includes(level)) throw new Error(`level must be one of: ${LEVELS.join(", ")}`);
  listen();
  const before = shape(await PlatformState.findOne({ key: "state" }).lean());
  const next = {
    level,
    reason: level === "active" ? "" : String(reason).slice(0, 300),
    message: level === "active" ? "" : String(message || DEFAULT_MESSAGES[level]).slice(0, 300),
    since: before.level === level ? before.since ?? new Date() : new Date(),
    by: String(actor).slice(0, 120),
  };
  await PlatformState.updateOne({ key: "state" }, { $set: next }, { upsert: true });
  cached = next;
  cachedAt = Date.now();
  await log(actor, "state", { from: before.level, to: level, reason: next.reason });
  await publish(TOPIC, { level });
  return { state: next, changed: before.level !== level };
};

module.exports = { enabled, verifyRequest, signatureFor, sha256, platformAdminId, currentState, setState, onStateChange, listen, log, LEVELS, MAX_SKEW_MS, PLATFORM_ADMIN_EMAIL };
