// Load test: many signed-in players hitting the API at once, the way the
// apps do (every request sealed on the encrypted channel), with each player
// also holding the site's live account connection.
//
//   node scripts/load-test.js [players] [seconds] [requests per player per second]
//   node scripts/load-test.js 1000 60 1
//
// Run it against the local test server or a staging copy, never production:
// it creates throw-away players straight in that server's database (named
// "loadtest", removed at the end) and places real bets with their test money.
//
//   LOAD_API     API base URL      (default http://localhost:5055/api/v1)
//   MONGO_URL    that server's DB  (default the local test server's)
//   JWT_SECRET   that server's JWT secret (default the local test server's)
//   NO_SOCKETS=1 skip the live connections
//
// Each player loops: profile (25%), wallet balance (25%), a table game's
// state (25%), a Striker bet (25%), with random pauses averaging the
// requested rate. It prints throughput, latency percentiles and errors.
const crypto = require("crypto");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PLAYERS = Number(process.argv[2]) || 1000;
const SECONDS = Number(process.argv[3]) || 60;
const RATE = Number(process.argv[4]) || 1;
const API = process.env.LOAD_API ?? "http://localhost:5055/api/v1";
process.env.MONGO_URL ??= "mongodb://127.0.0.1:27030/games";
process.env.JWT_SECRET ??= "local-test-secret";

const mongoose = require("mongoose");
const channel = require(path.join(ROOT, "src/core/secure-channel"));
const { createJWT } = require(path.join(ROOT, "src/core/tokens"));
const User = require(path.join(ROOT, "src/models/user.model"));
const SecureSession = require(path.join(ROOT, "src/models/secure-session.model"));

const apiPath = new URL(API).pathname.replace(/\/$/, "");

/** A player with a session, as a login would make it. */
const makePlayer = async (i) => {
  const user = await User.create({
    name: "loadtest",
    mobile: `6${String(Date.now() % 1e5).padStart(5, "0")}${String(i).padStart(4, "0")}`.slice(0, 10),
    dial_code: "+91",
    password: "loadtest-password",
    referral_code: `LT${crypto.randomBytes(5).toString("hex")}`,
    isVerified: true,
    status: true,
    wallet_balance: 1_000_000,
  });
  const ecdh = crypto.createECDH("prime256v1");
  const opened = await channel.createSession({ account: user, kind: "user", clientKey: ecdh.generateKeys().toString("base64url") });
  await User.updateOne({ _id: user._id }, { $set: { active_session: opened.sid } });
  const key = channel.deriveKey(ecdh.computeSecret(Buffer.from(opened.serverKey, "base64url")), opened.sid);
  const token = createJWT({ user: { name: user.name, userId: String(user._id), role: "user" }, sid: opened.sid }, { expiresIn: "1h" });
  // Each player looks like its own client to the per-IP rate limits (the
  // server trusts one proxy hop, as it does behind nginx).
  const ip = `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`;
  return { user, token, key, ip };
};

/** One sealed request; resolves to { ok, ms, status }. */
const call = async (player, method, url, body) => {
  const started = performance.now();
  const nonce = crypto.randomBytes(16).toString("hex");
  const [pathname, search = ""] = url.split("?");
  const envelope = channel.seal(
    player.key,
    JSON.stringify({ t: Date.now(), n: nonce, m: method, p: `${apiPath}${pathname}`, b: { body: body ?? null, query: Object.fromEntries(new URLSearchParams(search)) } }),
    method,
  );
  const init = { method, headers: { Authorization: `Bearer ${player.token}`, "Content-Type": "application/json", "X-Forwarded-For": player.ip } };
  if (method === "GET") init.headers["x-enc"] = envelope;
  else init.body = JSON.stringify({ enc: envelope });
  try {
    const res = await fetch(API + pathname, init);
    const json = await res.json();
    const reply = json.enc ? JSON.parse(channel.open(player.key, json.enc, nonce)) : json;
    return { ok: res.ok && reply?.status !== false, ms: performance.now() - started, status: res.status, message: reply?.message };
  } catch (error) {
    return { ok: false, ms: performance.now() - started, status: 0, message: error.message };
  }
};

const ACTIONS = [
  (p) => call(p, "GET", "/user/profile"),
  (p) => call(p, "GET", "/user/wallet-balance"),
  (p) => call(p, "GET", "/tables/dragontiger/state"),
  (p) => call(p, "POST", "/arcade/striker/play", { amount: 10, from: 1, to: 50 }),
];

const percentile = (sorted, q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : 0);

const main = async () => {
  await mongoose.connect(process.env.MONGO_URL);
  console.log(`Creating ${PLAYERS} players…`);
  const players = [];
  for (let i = 0; i < PLAYERS; i += 50) {
    players.push(...(await Promise.all(Array.from({ length: Math.min(50, PLAYERS - i) }, (_, j) => makePlayer(i + j)))));
  }

  const sockets = [];
  if (!process.env.NO_SOCKETS) {
    const { io } = require("socket.io-client");
    const origin = new URL(API).origin;
    console.log("Opening their live connections…");
    await Promise.all(
      players.map(
        (p) =>
          new Promise((resolve) => {
            const socket = io(`${origin}/account`, { transports: ["websocket"], auth: { token: p.token }, reconnection: false, forceNew: true });
            sockets.push(socket);
            socket.once("connect", resolve);
            socket.once("connect_error", resolve);
          }),
      ),
    );
    console.log(`${sockets.filter((s) => s.connected).length} live connections open.`);
  }

  console.log(`Running ${SECONDS}s at ~${RATE} request/s per player (~${PLAYERS * RATE} request/s)…`);
  const results = [];
  const errors = new Map();
  const endAt = Date.now() + SECONDS * 1000;
  const pause = () => new Promise((resolve) => setTimeout(resolve, Math.random() * (2000 / RATE)));
  await Promise.all(
    players.map(async (player) => {
      await pause();
      while (Date.now() < endAt) {
        const result = await ACTIONS[Math.floor(Math.random() * ACTIONS.length)](player);
        results.push(result.ms);
        if (!result.ok) errors.set(`${result.status} ${result.message ?? ""}`.trim(), (errors.get(`${result.status} ${result.message ?? ""}`.trim()) ?? 0) + 1);
        await pause();
      }
    }),
  );

  const sorted = [...results].sort((a, b) => a - b);
  const failed = [...errors.values()].reduce((a, b) => a + b, 0);
  console.log("\nResults");
  console.log(`  requests     ${results.length} in ${SECONDS}s = ${(results.length / SECONDS).toFixed(0)} request/s`);
  console.log(`  latency ms   p50 ${percentile(sorted, 0.5).toFixed(0)}  p95 ${percentile(sorted, 0.95).toFixed(0)}  p99 ${percentile(sorted, 0.99).toFixed(0)}  max ${(sorted.at(-1) ?? 0).toFixed(0)}`);
  console.log(`  errors       ${failed} (${((100 * failed) / Math.max(1, results.length)).toFixed(2)}%)`);
  for (const [what, count] of errors) console.log(`    ${count} × ${what}`);

  for (const socket of sockets) socket.close();
  const ids = players.map((p) => p.user._id);
  await SecureSession.deleteMany({ account: { $in: ids } });
  await User.deleteMany({ _id: { $in: ids } });
  await mongoose.disconnect();
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
