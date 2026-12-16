// Test harness: the real app on a random port with its own in-memory
// MongoDB, Redis and SMS stubbed out. Nothing touches the database in .env.
const crypto = require("crypto");
const http = require("http");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

// Values from the test, never the real .env (dotenv doesn't override these).
Object.assign(process.env, {
  JWT_SECRET: "test-secret",
  INTERNAL_API_KEY: "test-internal-key",
  SPORTSBOOK_API_KEY: "test-sportsbook-key",
  SPORTS_TOKEN_SECRET: "test-sports-token-secret",
  BASE_URL: "http://localhost",
  NODE_ENV: "test",
});

const stub = (relative, exports) => {
  const filename = path.join(ROOT, relative);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
};
const redis = new Map();
stub("src/core/redis.js", require(path.join(ROOT, "src/core/redis.memory")).createMemoryRedis(redis));
stub("src/services/sms.service.js", { otpFor: () => 123456, randomOtp: () => 123456, sendOtp: async () => ({ success: true }), ready: () => false });

const model = (name) => require(path.join(ROOT, "src/models", name));

/** Starts Mongo and the app; returns helpers to call the API and make accounts. */
const startApp = async () => {
  const { MongoMemoryServer } = require("mongodb-memory-server");
  const mongo = await MongoMemoryServer.create();
  process.env.MONGO_URL = mongo.getUri("test");
  const mongoose = require("mongoose");
  await mongoose.connect(process.env.MONGO_URL);
  const { createApp } = require(path.join(ROOT, "src/app"));
  const { createJWT } = require(path.join(ROOT, "src/core/tokens"));
  const channel = require(path.join(ROOT, "src/core/secure-channel"));
  const server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const base = `${origin}/api/v1`;

  // Like the apps: each signed-in account has an encrypted channel; tokens
  // map to their key. `plain: true` skips the envelope (to test refusals).
  const keys = new Map();
  const browserKeys = () => {
    const ecdh = crypto.createECDH("prime256v1");
    return { ecdh, clientKey: ecdh.generateKeys().toString("base64url") };
  };
  /** The browser side of a login's key exchange: the key from the server's reply. */
  const finishHandshake = (ecdh, { sid, server_key: serverKey }) => channel.deriveKey(ecdh.computeSecret(Buffer.from(serverKey, "base64url")), sid);

  const api = async (method, url, { token, body, form, plain = false, headers = {} } = {}) => {
    const key = token && !plain ? keys.get(token) : null;
    const [pathname, search = ""] = url.split("?");
    let nonce = null;
    const init = { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers } };
    if (key) {
      nonce = crypto.randomBytes(16).toString("hex");
      const query = Object.fromEntries(new URLSearchParams(search));
      const envelope = channel.seal(
        key,
        JSON.stringify({ t: Date.now(), n: nonce, m: method, p: `/api/v1${pathname}`, b: { body: body ?? null, query } }),
        method,
      );
      if (method === "GET" || method === "DELETE" || form) init.headers["x-enc"] = envelope;
      else init.body = JSON.stringify({ enc: envelope });
      url = pathname;
    } else if (body) init.body = JSON.stringify(body);
    // A file upload: multipart form (its envelope rides in the x-enc header).
    if (form) {
      delete init.headers["Content-Type"];
      init.body = form;
    }
    const res = await fetch(base + url, init);
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    if (key && json?.enc) json = JSON.parse(channel.open(key, json.enc, nonce));
    return { status: res.status, body: json };
  };

  /** A signed-in session for an account, as a login would make it. */
  const signIn = async (account, kind) => {
    const { ecdh, clientKey } = browserKeys();
    const opened = await channel.createSession({ account, kind, clientKey });
    if (kind === "user") await model("user.model").updateOne({ _id: account._id }, { $set: { active_session: opened.sid } });
    const token = createJWT({ user: { name: account.name, userId: String(account._id), role: kind }, sid: opened.sid });
    keys.set(token, finishHandshake(ecdh, { sid: opened.sid, server_key: opened.serverKey }));
    return token;
  };
  /** Registers a token from a real login reply (its browser key pair). */
  const remember = (token, key) => keys.set(token, key);

  let count = 0;
  const makeUser = async (balance = 10000) => {
    count += 1;
    const user = await model("user.model").create({
      name: `Player ${count}`,
      email: `p${count}@test.local`,
      mobile: `90000${String(count).padStart(5, "0")}`,
      dial_code: "+91",
      password: "password1",
      referral_code: `REF${count}`,
      isVerified: true,
      status: true,
      wallet_balance: balance,
    });
    return { user, token: await signIn(user, "user") };
  };
  const makeAdmin = async () => {
    const admin = await model("admin.model").create({ name: "Admin", email: `admin${Date.now()}@test.local`, password: "x", status: true });
    return signIn(admin, "admin");
  };
  const balance = async (userId) => Number((await model("user.model").findById(userId)).wallet_balance);

  const stop = async () => {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    await mongo.stop();
  };
  return { api, makeUser, makeAdmin, balance, model, stop, root: ROOT, origin, server, browserKeys, finishHandshake, remember, signIn };
};

module.exports = { startApp, model, ROOT };
