const http = require("http");

const { createApp } = require("./app");
const config = require("./config/env");
const { connectDatabase } = require("./core/db");
const { assertProductionReady } = require("./core/startup-checks");
const sportsbookProxy = require("./core/sportsbook-proxy");
const { dropEveryone, initRealtime } = require("./core/realtime");
const platform = require("./core/platform");
const { startAviatorJobs } = require("./jobs/aviator.job");
const { startNumberMarketJobs } = require("./jobs/number-markets.job");
const { startRoundKeeperJob } = require("./jobs/round-keeper.job");
const { startRoundResultsJob } = require("./jobs/round-results.job");
const { currentGame } = require("./modules/games/aviator/aviator.state");
const { snapshot: crashSnapshot } = require("./modules/games/crash/crash.controller");
const { startCrashEngine } = require("./modules/games/crash/crash.engine");
const { CRASH_GAMES } = require("./modules/games/crash/crash.games");
const { snapshot: tableSnapshot } = require("./modules/games/table/table.controller");
const { startTableEngine } = require("./modules/games/table/table.engine");
const { startBoardEngine } = require("./modules/games/board/board.games");
const { liveRoom: boardRoom } = require("./modules/games/board/board.live");
const { TABLE_GAMES } = require("./modules/games/table/table.games");
const { syncFairOdds } = require("./modules/games/shared/fair-display");
const { ensureRoundGames } = require("./modules/games/shared/round-setup");
const { snapshot: dealSnapshot } = require("./modules/games/deal/deal.controller");
const { KEY: DEAL_KEY, startDealEngine } = require("./modules/games/deal/deal.engine");
const { resetSlotRtp } = require("./modules/games/arcade/slot-rtp");
const { applyLobbyMoves } = require("./core/lobby-moves");

const start = async () => {
  assertProductionReady();
  await connectDatabase(config.mongoUrl);
  console.log("Connected to MongoDB");
  // A new database gets the round games' rows (they open no rounds without them).
  await ensureRoundGames().catch((error) => console.error("Round games set-up failed:", error.message));
  // The older round games show their fair odds.
  await syncFairOdds().catch((error) => console.error("Fair odds sync failed:", error.message));
  // Slots run at the standard 93% (once per database: resets any saved RTP that differs).
  await resetSlotRtp().catch((error) => console.error("Slot RTP check failed:", error.message));
  // Genre moves made in the code, applied once to the admin's saved lobby order too.
  await applyLobbyMoves().catch((error) => console.error("Lobby moves failed:", error.message));

  const server = http.createServer(createApp());
  initRealtime(server, {
    onAviatorConnect: currentGame,
    gameRooms: {
      crash: { games: Object.keys(CRASH_GAMES), snapshot: crashSnapshot },
      tables: { games: Object.keys(TABLE_GAMES), snapshot: tableSnapshot },
      deal: { games: [DEAL_KEY], snapshot: () => dealSnapshot() },
    },
    liveRooms: { board: boardRoom },
  });

  sportsbookProxy.attach(server);

  // The provider's switch: suspending the panel drops every live game connection (on every instance).
  platform.listen();
  platform.onStateChange((state) => {
    if (state.level === "suspended") dropEveryone("panel_suspended", { message: state.message });
  });
  if (platform.enabled()) console.log(`Managed by the control panel as "${require("./config/env").platform.clientCode}".`);

  startRoundKeeperJob();
  startRoundResultsJob();
  startCrashEngine();
  startTableEngine();
  startBoardEngine();
  startDealEngine();
  await startAviatorJobs();
  if (config.enableNumberMarkets) startNumberMarketJobs();

  server.listen(config.port, config.host, () => console.log(`Server is listening on ${config.host ?? "all interfaces"}, port ${config.port}...`));

  // Deploys and restarts send SIGTERM: stop taking connections, let requests
  // in flight finish (up to 10 s), then close the database cleanly.
  const shutdown = (signal) => {
    console.log(`${signal} received: shutting down…`);
    server.close(() => require("mongoose").disconnect().finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 10_000).unref();
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
};

// A dropped database connection (e.g. after the machine sleeps) surfaces
// as a stray rejection from the driver; log it rather than take the whole
// API down. The driver reconnects and the engines retry on their next tick.
process.on("unhandledRejection", (reason) => console.error("Unhandled rejection:", reason?.message ?? reason));

start().catch((error) => {
  console.error("Server failed to start:", error);
  process.exit(1);
});
