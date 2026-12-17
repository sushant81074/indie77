require("express-async-errors");

const fs = require("fs");
const path = require("path");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const express = require("express");
const mongoSanitize = require("express-mongo-sanitize");
const fileUpload = require("express-fileupload");
const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
const xss = require("xss-clean");

const config = require("./config/env");
const { errorHandler, notFound } = require("./middleware/error-handler");
const { secureChannel } = require("./middleware/secure-channel");
const { panelGate, platformRequest } = require("./middleware/platform");
const { requestStats } = require("./core/request-stats");
const platformRoutes = require("./modules/platform/platform.routes");
const adminRoutes = require("./modules/admin/admin.routes");
const authRoutes = require("./modules/auth/auth.routes");
const cardRoomRoutes = require("./modules/card-room/card-room.routes");
const playcardRoutes = require("./modules/card-room/playcard.routes");
const commonRoutes = require("./modules/common/common.routes");
const paymentRoutes = require("./modules/user/payment.routes");
const userRoutes = require("./modules/user/user.routes");

const andarBahar = require("./modules/games/andar-bahar/andar-bahar.routes");
const aviator = require("./modules/games/aviator/aviator.routes");
const carRoulette = require("./modules/games/car-roulette/car-roulette.routes");
const dragonTiger = require("./modules/games/dragon-tiger/dragon-tiger.routes");
const fiveD = require("./modules/games/five-d/five-d.routes");
const fortuneWheel = require("./modules/games/fortune-wheel/fortune-wheel.routes");
const crash = require("./modules/games/crash/crash.routes");
const hilo = require("./modules/games/hilo/hilo.routes");
const deal = require("./modules/games/deal/deal.routes");
const goal = require("./modules/games/goal/goal.routes");
const arcade = require("./modules/games/arcade/arcade.routes");
const board = require("./modules/games/board/board.routes");
const fairRtp = require("./modules/games/shared/fair-rtp.routes");
const gameSwitch = require("./modules/games/shared/game-switch.routes");
const popularGames = require("./modules/games/shared/popular-games.routes");
const { gate: gameSwitchGate } = require("./modules/games/shared/game-switch");
const { attachWallet } = require("./middleware/attach-wallet");
const k3 = require("./modules/games/k3/k3.routes");
const lines = require("./modules/games/lines/lines.routes");
const tables = require("./modules/games/table/table.routes");
const mines = require("./modules/games/mines/mines.routes");
const number = require("./modules/games/number/number.routes");
const numberRoulette = require("./modules/games/number-roulette/number-roulette.routes");
const plinko = require("./modules/games/plinko/plinko.routes");
const sevenUpDown = require("./modules/games/seven-up-down/seven-up-down.routes");
const winGo = require("./modules/games/win-go/win-go.routes");
const zooRoulette = require("./modules/games/zoo-roulette/zoo-roulette.routes");
const sports = require("./modules/sports/sports.routes");

const API = "/api/v1";
// The player game routes whose responses carry the wallet (see attach-wallet).
const GAME_PREFIXES = ["/color", "/dragon-tiger", "/andar-bahar", "/car-roulette", "/aviator", "/plinko", "/mines", "/fortuneWheel", "/number", "/roulette", "/zoo-roulette", "/sevenupdown", "/k3lotre", "/5d", "/crash", "/lines", "/tables", "/hilo", "/deal", "/goal", "/arcade", "/board"];

// Player-facing routes, then each game's admin tools (some admin prefixes
// differ from the game's own, as clients already use them).
const API_ROUTES = [
  ["/auth", authRoutes],
  ["/playcard", playcardRoutes],
  ["/room", cardRoomRoutes],
  ["/user", userRoutes],
  ["/admin", adminRoutes],
  ["/common", commonRoutes],
  ["/payment", paymentRoutes],
  ["/color", winGo.router],
  ["/dragon-tiger", dragonTiger.router],
  ["/andar-bahar", andarBahar.router],
  ["/car-roulette", carRoulette.router],
  ["/aviator", aviator.router],
  ["/plinko", plinko.router],
  ["/mines", mines.router],
  ["/fortuneWheel", fortuneWheel.router],
  ["/number", number.router],
  ["/roulette", numberRoulette.router],
  ["/zoo-roulette", zooRoulette.router],
  ["/sevenupdown", sevenUpDown.router],
  ["/k3lotre", k3.router],
  ["/5d", fiveD.router],
  ["/crash/admin", crash.adminRouter],
  ["/crash", crash.router],
  ["/lines/admin", lines.adminRouter],
  ["/lines", lines.router],
  ["/tables/admin", tables.adminRouter],
  ["/tables", tables.router],
  ["/hilo/admin", hilo.adminRouter],
  ["/hilo", hilo.router],
  ["/deal/admin", deal.adminRouter],
  ["/deal", deal.router],
  ["/goal/admin", goal.adminRouter],
  ["/goal", goal.router],
  ["/arcade/admin", arcade.adminRouter],
  ["/arcade", arcade.router],
  ["/board/admin", board.adminRouter],
  ["/board", board.router],
  ["/fair-rtp/admin", fairRtp.adminRouter],
  ["/game-switch/admin", gameSwitch.adminRouter],
  ["/game-switch", gameSwitch.router],
  ["/popular-games", popularGames.router],
  ["/sports/internal", sports.internalRouter],
  ["/sports/admin", sports.adminRouter],
  ["/sports", sports.router],
  ["/platform", platformRoutes.router],
  ["/panel-status", platformRoutes.statusRouter],

  ["/color/admin", winGo.adminRouter],
  ["/andar-bhar/admin", andarBahar.adminRouter],
  ["/car-roulette/admin", carRoulette.adminRouter],
  ["/dragon-tiger/admin", dragonTiger.adminRouter],
  ["/fourtune/admin", fortuneWheel.adminRouter],
  ["/roulette/admin", numberRoulette.adminRouter],
  ["/aviator/admin", aviator.adminRouter],
  ["/mines/admin", mines.adminRouter],
  ["/plinko/admin", plinko.adminRouter],
  ["/zoo/admin", zooRoulette.adminRouter],
  ["/seven_up_down/admin", sevenUpDown.adminRouter],
  ["/fived/admin", fiveD.adminRouter],
  ["/k3/admin", k3.adminRouter],
];

// Built single-page apps served by this server, if present on disk.
const serveSpa = (app, urlPath, directory) => {
  if (!fs.existsSync(path.join(directory, "index.html"))) return;
  app.use(urlPath, express.static(directory));
  app.get(`${urlPath}/*`, (req, res) => res.sendFile(path.join(directory, "index.html")));
};

const createApp = () => {
  const app = express();

  app.set("trust proxy", 1);
  // For the load balancer and uptime checks: is the API up and its database reachable?
  app.get("/healthz", (req, res) => {
    const up = require("mongoose").connection.readyState === 1;
    res.status(up ? 200 : 503).json({ ok: up });
  });
  // Uploaded images and card art are loaded by front ends on other origins.
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  // x-access-token: a renewed token for the apps (they run on other origins).
  // maxAge: a browser asks permission before each signed-in call and remembers the answer for only
  // 5 seconds unless told otherwise, which made nearly every call two trips to the server.
  app.use(cors({ origin: config.corsOrigins, credentials: true, exposedHeaders: ["x-access-token"], maxAge: 86400 }));
  // Rate limits come after CORS so a "too many" reply still reaches the page
  // (with no CORS headers the browser shows only a network error), and CORS
  // preflights don't count: a login is one try, not two.
  const notPreflight = (req) => req.method === "OPTIONS";
  // The sportsbook's wallet calls all come from one address and carry their own key.
  const fromSportsbook = (req) => req.path.startsWith(`${API}/sports/internal/`);
  app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 5000, skip: (req) => notPreflight(req) || fromSportsbook(req) }));
  // Logins: at most 30 tries per IP in 15 minutes (passwords are also locked
  // per account after 5 wrong guesses; see the login handlers).
  app.use(
    [`${API}/auth/login-mobile`, `${API}/auth/login-email`, `${API}/auth/verify-otp`, `${API}/auth/register-phone`],
    rateLimit({ windowMs: 15 * 60 * 1000, max: 30, skip: notPreflight, standardHeaders: true, legacyHeaders: false, message: { status: false, message: "Too many login attempts. Please wait 15 minutes and try again." } }),
  );
  // Guests' view-only sports passes: at most 60 per IP in 15 minutes.
  app.use(
    `${API}/sports/guest-session`,
    rateLimit({ windowMs: 15 * 60 * 1000, max: 60, skip: notPreflight, standardHeaders: true, legacyHeaders: false, message: { status: false, message: "Too many requests. Please wait a few minutes." } }),
  );
  // Admin logins: at most 30 tries per IP in 5 minutes (and 5 wrong passwords lock the account for 5 minutes).
  app.use(
    `${API}/admin/login`,
    rateLimit({ windowMs: 5 * 60 * 1000, max: 30, skip: notPreflight, standardHeaders: true, legacyHeaders: false, message: { status: false, message: "Too many login attempts. Please wait 5 minutes and try again." } }),
  );
  app.use(xss());
  app.use(mongoSanitize());
  // The raw body is kept for the control panel's request signatures (middleware/platform.js).
  const keepRaw = (req, res, buf) => {
    req.rawBody = buf;
  };
  // The brand carries its logo and favicon inline (core/brand.js), so it may be larger.
  app.use("/api/v1/platform/brand", express.json({ limit: "600kb", verify: keepRaw }));
  app.use("/api/v1/platform/blocklist", express.json({ limit: "2mb", verify: keepRaw }));
  app.use(express.json({ verify: keepRaw }));
  // The sanitizer above ran before the bodies were read: clean them too ("$"
  // and "." keys out), so a body can't carry a query operator. Sealed bodies
  // are cleaned again when opened (core/secure-channel.js); the provider's and
  // the sportsbook's signed calls are left exactly as signed.
  app.use((req, res, next) => {
    const signed = req.path.startsWith(`${API}/platform/`) || fromSportsbook(req);
    if (!signed && req.body && typeof req.body === "object") mongoSanitize.sanitize(req.body);
    next();
  });
  app.use(cookieParser(config.jwtSecret));
  app.use(express.static(config.publicDir));
  // Uploads are small images (KYC, payment proofs); anything larger is refused
  // before it is read into memory.
  app.use(fileUpload({ limits: { fileSize: 2 * 1024 * 1024, files: 2 }, abortOnLimit: true, responseOnLimit: "File too large." }));
  // Requests from the provider's control panel, then the provider's switch
  // (a locked or suspended panel refuses requests here).
  app.use("/api", requestStats);
  app.use(platformRequest);
  app.use(panelGate);
  // Signed-in requests arrive encrypted and get encrypted replies.
  app.use(secureChannel);

  // Game routers only match their own paths, so requests for a game's
  // `/admin` tools fall through to the admin router mounted below them.
  // Moves on a game the admin has switched off are refused before they reach it.
  app.use(API, gameSwitchGate);
  // Bets answer with the player's wallet (the site stops re-reading the profile).
  app.use(GAME_PREFIXES.map((prefix) => `${API}${prefix}`), attachWallet);
  for (const [prefix, router] of API_ROUTES) app.use(`${API}${prefix}`, router);

  app.get(`${API}/room/game-start`, (req, res) => res.sendFile(path.join(config.publicDir, "test.html")));

  serveSpa(app, config.playerAppPath, config.playerAppDir);
  serveSpa(app, "/admin", config.adminAppDir);

  app.use(notFound);
  app.use(errorHandler);
  return app;
};

module.exports = { createApp, API_ROUTES };
