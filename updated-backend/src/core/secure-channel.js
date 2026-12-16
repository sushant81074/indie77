const crypto = require("crypto");

const mongoSanitize = require("express-mongo-sanitize");
const { clean: xssClean } = require("xss-clean/lib/xss");

const SecureSession = require("../models/secure-session.model");

// The encrypted channel between the apps and the API.
//
// At login the browser sends an ECDH P-256 public key; the server answers
// with its own, and both derive the same AES-256-GCM key (HKDF-SHA256,
// salted with the session id). The key never travels.
//
// Every signed-in request carries an envelope "v1.<iv>.<ciphertext>" (in the
// JSON body as `enc`, or the `x-enc` header for GET/DELETE) sealing
// { t: time, n: one-time number, m: method, p: exact path and query,
//   b: body }. The server rejects envelopes that are stale (over 30s),
// replayed (number seen before), aimed at another method/URL, or forged
// (GCM tag), and answers with `{ enc }` sealed to the request's number.
// Socket messages are sealed per connection with the same key.
const VERSION = "v1";
const INFO = Buffer.from("logo-channel-v1");
const MAX_SKEW_MS = 30_000;
// A session lasts as long as its refresh token: 2 days from its latest use.
const SESSION_DAYS = 2;

const b64url = (buffer) => Buffer.from(buffer).toString("base64url");
const fromB64url = (text) => Buffer.from(String(text), "base64url");

/** AES-256-GCM: "v1.<iv>.<ciphertext+tag>" with `aad` bound in. */
const seal = (key, plaintext, aad = "") => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(aad));
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return `${VERSION}.${b64url(iv)}.${b64url(body)}`;
};

/** Opens an envelope; throws if it was not sealed with `key` and `aad`. */
const open = (key, envelope, aad = "") => {
  const [version, ivText, bodyText] = String(envelope).split(".");
  if (version !== VERSION || !ivText || !bodyText) throw new Error("Bad envelope");
  const iv = fromB64url(ivText);
  const body = fromB64url(bodyText);
  if (iv.length !== 12 || body.length < 16) throw new Error("Bad envelope");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(body.subarray(body.length - 16));
  return Buffer.concat([decipher.update(body.subarray(0, body.length - 16)), decipher.final()]).toString("utf8");
};

const deriveKey = (secret, sid) => Buffer.from(crypto.hkdfSync("sha256", secret, Buffer.from(sid), INFO, 32));

// sid -> { key, account, kind }; keys never change, so this only saves reads.
const cache = new Map();
const CACHE_LIMIT = 50_000;
const remember = (sid, entry) => {
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
  cache.set(sid, entry);
  return entry;
};

/**
 * Creates a session for `account` from the browser's public key (base64url,
 * raw uncompressed P-256). Returns `{ sid, serverKey }`, or null when the
 * key is not a valid point.
 */
const createSession = async ({ account, kind, clientKey, ip, userAgent }) => {
  const ecdh = crypto.createECDH("prime256v1");
  const serverKey = ecdh.generateKeys();
  let secret;
  try {
    const point = fromB64url(clientKey);
    if (point.length !== 65 || point[0] !== 4) return null;
    secret = ecdh.computeSecret(point);
  } catch {
    return null;
  }
  const sid = crypto.randomBytes(18).toString("base64url");
  const key = deriveKey(secret, sid);
  await SecureSession.create({
    sid,
    account: account._id,
    kind,
    key: key.toString("base64"),
    ip,
    user_agent: userAgent,
    expires_at: new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000),
  });
  remember(sid, { key, account: String(account._id), kind });
  return { sid, serverKey: b64url(serverKey) };
};

/** The session's key and owner, or null when it no longer exists. */
const sessionOf = async (sid) => {
  if (!sid) return null;
  if (cache.has(sid)) return cache.get(sid);
  const row = await SecureSession.findOne({ sid }).lean();
  if (!row) return null;
  return remember(sid, { key: Buffer.from(row.key, "base64"), account: String(row.account), kind: row.kind });
};

/** Ends sessions: every one of an account's except `keepSid`. Returns the sids removed. */
const endOtherSessions = async (accountId, kind, keepSid) => {
  const rows = await SecureSession.find({ account: accountId, kind, sid: { $ne: keepSid } })
    .select("sid")
    .lean();
  if (!rows.length) return [];
  await SecureSession.deleteMany({ sid: { $in: rows.map((r) => r.sid) } });
  for (const { sid } of rows) cache.delete(sid);
  return rows.map((r) => r.sid);
};

// Sessions slide: each one in use is pushed SESSION_DAYS past its latest use
// (written at most once an hour), so an active player is never timed out.
const TOUCH_EVERY_MS = 60 * 60 * 1000;
const touched = new Map();
const touchSession = async (sid) => {
  if (!sid) return;
  const now = Date.now();
  if (now - (touched.get(sid) ?? 0) < TOUCH_EVERY_MS) return;
  if (touched.size >= CACHE_LIMIT) touched.delete(touched.keys().next().value);
  touched.set(sid, now);
  await SecureSession.updateOne({ sid }, { $set: { expires_at: new Date(now + SESSION_DAYS * 24 * 3600 * 1000) } }).catch(() => {});
};

/** Ends every session matching `filter` (e.g. all admin sessions); returns how many. */
const endSessionsWhere = async (filter) => {
  const rows = await SecureSession.find(filter).select("sid").lean();
  if (!rows.length) return 0;
  await SecureSession.deleteMany({ sid: { $in: rows.map((r) => r.sid) } });
  for (const { sid } of rows) {
    cache.delete(sid);
    touched.delete(sid);
  }
  return rows.length;
};

const endSession = async (sid) => {
  touched.delete(sid);
  cache.delete(sid);
  await SecureSession.deleteOne({ sid });
};

// One-time numbers seen in the last minute, per session.
const seen = new Map();
const SEEN_TTL_MS = 2 * MAX_SKEW_MS;
setInterval(() => {
  const now = Date.now();
  for (const [nonce, expires] of seen) if (expires < now) seen.delete(nonce);
}, 10_000).unref();

const clean = (value) => xssClean(mongoSanitize.sanitize(value));

/**
 * Opens a request's envelope. Returns `{ body, nonce }`, or throws an
 * Error whose message says why it was refused.
 */
const openRequest = (session, req) => {
  const envelope = req.body?.enc ?? req.headers["x-enc"];
  if (!envelope) throw new Error("This request must be encrypted. Please update or reload the app.");
  let message;
  try {
    message = JSON.parse(open(session.key, envelope, req.method));
  } catch {
    throw new Error("The request could not be verified.");
  }
  const { t, n, m, p, b } = message;
  if (m !== req.method || p !== req.originalUrl) throw new Error("The request could not be verified.");
  if (!(Math.abs(Date.now() - Number(t)) <= MAX_SKEW_MS)) throw new Error("The request has expired. Check the device clock and try again.");
  const nonceKey = `${session.account}:${n}`;
  if (typeof n !== "string" || n.length < 16 || seen.has(nonceKey)) throw new Error("The request was already used.");
  seen.set(nonceKey, Date.now() + SEEN_TTL_MS);
  return { body: b == null ? null : clean(b), nonce: n };
};

/** Seals a socket message for one connection. */
const sealMessage = (key, payload) => ({ enc: seal(key, JSON.stringify(payload ?? null), "socket") });

module.exports = { clean, seal, open, deriveKey, createSession, sessionOf, endOtherSessions, endSession, endSessionsWhere, openRequest, sealMessage, b64url, fromB64url, MAX_SKEW_MS, touchSession };
