const cron = require("node-cron");

const { MARKETS, declareResults, openRound } = require("../modules/games/number/number.service");

// The number markets open rounds on their own schedules and are settled
// every three seconds. Off unless ENABLE_NUMBER_MARKETS=true (they were
// not running before either).
const startNumberMarketJobs = () => {
  cron.schedule("*/3 * * * * *", () => declareResults().catch((error) => console.error("Number results failed:", error.message)), {
    scheduled: true,
    timezone: "Asia/Kolkata",
  });
  for (const { slug, cronTime, time } of MARKETS) {
    cron.schedule(cronTime, () => openRound(slug, time).catch((error) => console.error(`Number market ${slug} failed:`, error.message)), {
      scheduled: true,
      timezone: "Asia/Kolkata",
    });
  }
};

module.exports = { startNumberMarketJobs };
