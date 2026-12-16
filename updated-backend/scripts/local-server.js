// Local test server: the real API on http://localhost:5055 with its own
// MongoDB (kept in .local-data/, so data survives restarts), an in-process
// stand-in for Redis and a fixed OTP (123456) instead of SMS.
//
//   npm run local          start (first run seeds games and test accounts)
//   npm run local -- --reset   wipe .local-data and start fresh
//
// The first run writes the test player and admin logins to
// LOCAL-TEST-ACCOUNTS.md. Nothing here touches the database in .env.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
// LOCAL_API_PORT / LOCAL_DB_PORT run a second copy beside the usual one.
const PORT = Number(process.env.LOCAL_API_PORT) || 5055;
// A second copy writes its own logins file (it would otherwise replace the usual one's).
const ACCOUNTS_FILE = path.join(ROOT, PORT === 5055 ? "LOCAL-TEST-ACCOUNTS.md" : `LOCAL-TEST-ACCOUNTS-${PORT}.md`);
const MONGO_PORT = Number(process.env.LOCAL_DB_PORT) || 27030;
// A second copy gets its own data folder (one database can't share a folder).
const DATA_DIR = path.join(ROOT, MONGO_PORT === 27030 ? ".local-data" : `.local-data-${MONGO_PORT}`);
const TEST_OTP = 123456;
// Services installed on the machine instead of the built-in stand-ins:
//   LOCAL_MONGO_URL    use this MongoDB server (none is started here; .local-data then holds only uploads)
//   LOCAL_REDIS=real   use the Redis in AVIATOR_REDIS_HOST / AVIATOR_REDIS_PORT / AVIATOR_REDIS_PASSWORD
const EXTERNAL_MONGO_URL = process.env.LOCAL_MONGO_URL || null;
const REAL_REDIS = process.env.LOCAL_REDIS === "real";

// The sportsbook service next to this one. Its development keys are written in its
// .env.example, so anyone can know them: they are defaults only on a developer's machine
// (the built-in database). An install on real services (LOCAL_MONGO_URL: a hosted test
// server) has sports only when given its own values, and never with the development keys.
// "{origin}": apps open the sportsbook's socket on this API's own address, whatever they
// reached it by (localhost, 10.0.2.2 in an emulator, this machine's address from a phone),
// and the API forwards it to the service at SPORTSBOOK_INTERNAL_URL.
const DEV_SPORTS = {
  SPORTSBOOK_URL: "{origin}",
  SPORTSBOOK_SOCKET_PATH: "/sportsbook/socket.io",
  SPORTSBOOK_INTERNAL_URL: "http://127.0.0.1:4200",
  SPORTSBOOK_API_KEY: "dev-only-sportsbook-api-key-change-me",
  SPORTS_TOKEN_SECRET: "dev-only-sports-token-secret-change-me",
};
const sportsSettings = () => {
  const names = Object.keys(DEV_SPORTS);
  if (!EXTERNAL_MONGO_URL) return Object.fromEntries(names.map((name) => [name, process.env[name] ?? DEV_SPORTS[name]]));
  const reused = ["SPORTSBOOK_API_KEY", "SPORTS_TOKEN_SECRET"].filter((name) => process.env[name] === DEV_SPORTS[name]);
  if (reused.length) {
    console.error(`${reused.join(" and ")} must not be the development value on this server: it guards the wallet. Set a long random value (and the same one in the sportsbook).`);
    process.exit(1);
  }
  return Object.fromEntries(names.map((name) => [name, process.env[name] ?? ""]));
};

// Swap modules before the app loads them.
const stub = (relative, exports) => {
  const filename = path.join(ROOT, relative);
  require.cache[filename] = { id: filename, filename, loaded: true, exports };
};
const redis = new Map();
if (!REAL_REDIS) stub("src/core/redis.js", require(path.join(ROOT, "src/core/redis.memory")).createMemoryRedis(redis));
stub("src/services/sms.service.js", {
  otpFor: () => TEST_OTP,
  randomOtp: () => TEST_OTP,
  sendOtp: async () => ({ success: true }),
  // Codes "go out" (always 123456), so the site offers "log in with a code" here.
  ready: () => true,
});

const seed = (name) => require(path.join(ROOT, "scripts/seed-data", name));
const model = (name) => require(path.join(ROOT, "src/models", name));

const ROUND_SETTING = {
  room_timimer: 30,
  bet_close_timer: 20,
  display_result_timer: 22,
  min_betting_amount: 10,
  platform_charges: 2,
  multibet_status: true,
};

// Each room type runs rounds of its own length ("wingo3min": 3 minutes);
// bets close 10 s before the end and the result shows 8 s before it.
const timingOf = (type) => {
  const m = /(\d+)(sec|min)$/.exec(type);
  const seconds = m ? Number(m[1]) * (m[2] === "min" ? 60 : 1) : 30;
  return { room_timimer: seconds, bet_close_timer: seconds - 10, display_result_timer: seconds - 8 };
};

const ZOO = ["pegeon", "parrot", "eagle", "peacock", "monkey", "rabbit", "tiger", "panda", "shark", "beast", "bird"];

const seedGames = async () => {
  await model("playcard.model").insertMany(seed("playcards"));
  await model("games/win-go/option.model").insertMany([
    ...seed("win-go-options"),
    { id: 14, option_name: "small", option_value: [4, 5, 6, 7, 8] },
    { id: 15, option_name: "big", option_value: [9, 10, 11, 12, 13] },
  ]);
  await model("games/fortune-wheel/option.model").insertMany(seed("fortune-wheel-options"));
  await model("games/dragon-tiger/option.model").insertMany(seed("dragon-tiger-options"));
  await model("games/andar-bahar/option.model").insertMany(seed("andar-bahar-options"));
  await model("games/car-roulette/option.model").insertMany(seed("car-roulette-options"));
  await model("games/zoo-roulette/option.model").insertMany(
    ZOO.map((name, i) => ({ id: i + 1, option_name: name, option_value: name, times: i < 8 ? 8 : i === 8 ? 24 : 2 }))
  );
  await model("games/seven-up-down/option.model").insertMany([
    { id: 1, option_name: "7 Down", option_value: "down", times: 2 },
    { id: 2, option_name: "7 Up", option_value: "up", times: 2 },
    { id: 3, option_name: "Seven", option_value: "seven", times: 5 },
  ]);
  await model("games/k3/option.model").insertMany(seed("k3-options"));
  await model("games/five-d/option.model").insertMany(seed("five-d-options"));
  await model("games/mines/setting.model").insertMany(
    Array.from({ length: 20 }, (_, i) => ({
      bet_option: i + 1,
      calculationDuarationInSeconds: 30,
      bet_option_status: true,
      multipication_sequense: [1.1, 1.2, 1.35, 1.5, 1.7, 2],
      reserveFund: 100000,
    }))
  );
  await model("games/plinko/setting.model").insertMany(seed("plinko-settings"));
  await model("games/plinko/option.model").insertMany(seed("plinko-boards"));

  const typed = (name, slug, types, setting = ROUND_SETTING) =>
    types.map((type) => ({ game_name: name, game_slug: slug, game_type: type, game_status: true, setting: { ...setting, ...timingOf(type) } }));
  await model("game.model").insertMany([
    ...typed("Win Go", "color_game", ["wingo30sec", "wingo1min", "wingo3min", "wingo5min"], { ...ROUND_SETTING, platform_charges: 0 }),
    ...typed("K3", "k3lotre", ["k3lotre30sec", "k3lotre1min", "k3lotre3min", "k3lotre5min"]),
    ...typed("5D", "fived", ["fiveD30sec", "fiveD1min", "fiveD3min", "fiveD5min"]),
    ...[
      ["Dragon Tiger", "dragon_tiger"],
      ["Andar Bahar", "andar_bahar"],
      ["Car Roulette", "car_roulette"],
      ["Zoo Roulette", "zoo_roulette"],
      ["7 Up Down", "seven_up_and_down"],
      ["Roulette", "roulette_game"],
      ["Fortune Wheel", "fortune_wheel_game"],
    ].map(([name, slug]) => ({ game_name: name, game_slug: slug, game_status: true, setting: ROUND_SETTING })),
  ]);

  await model("payment-setting.model").insertMany([
    { type: "amount_setting", min_fund_amount: 100, max_fund_amount: 50000, min_withdrawal_amount: 100, max_withdrawal_amount: 50000 },
    { type: "bonus", commission: 0 },
    { type: "referalAmount", commission: 0 },
  ]);
  await model("bank-detail.model").create({
    bank: "Test Bank",
    ifsc_code: "TEST0000001",
    ac_no: "000111222333",
    ac_holder_name: "LOGO Payments",
    upi_id: "logo@upi",
    is_default: true,
    is_active: true,
  });
  await model("games/aviator/play.model").create({ gameId: "1", gameStage: "waiting", gameTime: new Date(), gameFlyRange: 2 });
  await model("games/aviator/total-bets.model").create({ gameId: 1 });
};

const seedAccounts = async () => {
  const bcrypt = require("bcryptjs");
  // Test passwords are the role in lower case + "@123".
  const player = { mobile: "9000000001", password: "user@123" };
  const admin = { email: "admin@logo.test", password: "admin@123" };

  await model("user.model").create({
    name: "Test Player",
    email: "player@logo.test",
    mobile: player.mobile,
    dial_code: "+91",
    password: player.password,
    referral_code: "TESTREF1",
    isVerified: true,
    status: true,
    wallet_balance: 10000,
  });
  await model("admin.model").create({ name: "Admin", email: admin.email, password: await bcrypt.hash(admin.password, 10), status: true });

  fs.writeFileSync(
    ACCOUNTS_FILE,
    `# Local test accounts

For the local test server only (\`npm run local\`, API on http://localhost:${PORT}).
They don't exist in the database configured in \`.env\`.

| Account | Login | Password |
| --- | --- | --- |
| Player (₹10,000 balance) | mobile \`${player.mobile}\` | \`${player.password}\` |
| Admin | email \`${admin.email}\` | \`${admin.password}\` |

- Sign-up and password-reset codes are always \`${TEST_OTP}\` on this server.
- Admin panel: \`npm run dev\` in \`updated-admin\`, then http://localhost:5174 (API login: \`POST /api/v1/admin/login\`).
- \`npm run local -- --reset\` wipes the local data and creates new accounts.
`
  );
};

// Resolves true when something already listens on `port` (e.g. another copy of this server).
const portInUse = (port) =>
  new Promise((resolve) => {
    const probe = require("net").createServer();
    probe.once("error", () => resolve(true));
    probe.once("listening", () => probe.close(() => resolve(false)));
    probe.listen(port);
  });

/**
 * Points .local-data/public/playcards at public/playcards. The link is
 * relative, so it survives the project folder being copied or moved; a
 * missing, broken or misdirected link (e.g. one copied from another
 * machine, aimed at that machine's folder) is replaced. A real folder there
 * is left alone.
 */
const linkCardArt = (publicDir) => {
  const link = path.join(publicDir, "playcards");
  const target = path.relative(publicDir, path.join(ROOT, "public", "playcards"));
  let stat = null;
  try {
    stat = fs.lstatSync(link);
  } catch {
    // Nothing there yet.
  }
  if (stat && !stat.isSymbolicLink()) return;
  if (stat) {
    if (fs.readlinkSync(link) === target && fs.existsSync(link)) return;
    fs.unlinkSync(link);
  }
  fs.symlinkSync(target, link, "dir");
};

const start = async () => {
  for (const port of EXTERNAL_MONGO_URL ? [PORT] : [PORT, MONGO_PORT]) {
    if (await portInUse(port)) {
      console.error(`Port ${port} is already in use: the local server is probably already running (API on http://localhost:${PORT}).
Use that one, or stop it first (Ctrl+C in its terminal, or: kill $(lsof -tiTCP:${port} -sTCP:LISTEN)).`);
      process.exit(1);
    }
  }
  if (process.argv.includes("--reset")) fs.rmSync(DATA_DIR, { recursive: true, force: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });
  // Test uploads stay in .local-data; the card art comes from public/.
  const publicDir = path.join(DATA_DIR, "public");
  fs.mkdirSync(publicDir, { recursive: true });
  linkCardArt(publicDir);

  let mongoUrl = EXTERNAL_MONGO_URL;
  if (!mongoUrl) {
    const { MongoMemoryServer } = require("mongodb-memory-server");
    const mongo = await MongoMemoryServer.create({ instance: { dbPath: DATA_DIR, storageEngine: "wiredTiger", port: MONGO_PORT } });
    mongoUrl = mongo.getUri("games");
  }
  Object.assign(process.env, {
    MONGO_URL: mongoUrl,
    PORT: String(PORT),
    BASE_URL: `http://localhost:${PORT}`,
    JWT_SECRET: process.env.LOCAL_JWT_SECRET ?? "local-test-secret",
    INTERNAL_API_KEY: "local-internal-key",
    // Every local panel's dev port (player 5173/5177, admin 5174, SaffronExch 5181/5182, Reddy Anna 5183/5184, Royal Win 5186/5187, 1xbt 5188/5189, Fairplay 5190/5191).
    CORS_ORIGINS: process.env.LOCAL_CORS_ORIGINS ?? [5173, 5174, 5177, 5181, 5182, 5183, 5184, 5186, 5187, 5188, 5189, 5190, 5191].flatMap((p) => [`http://localhost:${p}`, `http://127.0.0.1:${p}`]).join(","),
    PUBLIC_DIR: publicDir,
    ...sportsSettings(),
  });

  const mongoose = require("mongoose");
  await mongoose.connect(process.env.MONGO_URL);
  if ((await mongoose.connection.db.collection("games").countDocuments()) === 0) {
    await seedGames();
    await seedAccounts();
    console.log(`Seeded games and test accounts (see ${path.basename(ACCOUNTS_FILE)}).`);
  }

  // Data from older versions gave every room type 30-second rounds.
  for (const game of await model("game.model").find({ game_type: { $regex: /\d+(sec|min)$/ } })) {
    const timing = timingOf(game.game_type);
    if (game.setting?.room_timimer !== timing.room_timimer) {
      await model("game.model").updateOne({ _id: game._id }, { $set: Object.fromEntries(Object.entries(timing).map(([k, v]) => [`setting.${k}`, v])) });
    }
  }

  // Keep the K3/5D options (odds and names the game rules rely on) in step
  // with the seed files, also for data created by older versions.
  for (const [file, name] of [["k3-options", "games/k3/option.model"], ["five-d-options", "games/five-d/option.model"]]) {
    await model(name).bulkWrite(seed(file).map((option) => ({ updateOne: { filter: { id: option.id }, update: { $set: option }, upsert: true } })));
  }

  // The Redis stand-in starts empty: point it at the current Aviator round.
  const round = await model("games/aviator/play.model").findOne();
  if (round) {
    if (REAL_REDIS) await require(path.join(ROOT, "src/core/redis")).setKey("currentGameId_LOGO_demo", String(round.gameId));
    else redis.set("currentGameId_LOGO_demo", String(round.gameId));
  }

  // Dev servers move to another port when theirs is taken (5175, ...), so
  // this test server accepts the front ends from any local port.
  // Any local port, and the Android app (its pages are served from http://localhost).
  require(path.join(ROOT, "src/config/env")).corsOrigins.push(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/);
  require(path.join(ROOT, "src/server"));
};

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
