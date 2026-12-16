const cron = require("node-cron");

const AviatorDemoBet = require("../models/games/aviator/demo-bet.model");
const { cronTick, resetOnBoot, startShowcase } = require("../modules/games/aviator/aviator.state");

const KEEP_SHOWCASE_ROUNDS = 10;

// Showcase bets only matter for the latest rounds.
const pruneShowcase = async () => {
  const keep = await AviatorDemoBet.find().sort({ createdAt: -1 }).limit(KEEP_SHOWCASE_ROUNDS).select("_id");
  const { deletedCount } = await AviatorDemoBet.deleteMany({ _id: { $nin: keep.map((doc) => doc._id) } });
  console.log(`Aviator showcase cleanup removed ${deletedCount} rounds.`);
};

const startAviatorJobs = async () => {
  await resetOnBoot();
  startShowcase();
  cron.schedule(
    "* * * * * *",
    () => cronTick().catch((error) => console.error("Aviator tick failed:", error.message)),
    { scheduled: true, timezone: "Asia/Kolkata" }
  );
  cron.schedule("0 13 * * *", () => pruneShowcase().catch((error) => console.error("Aviator cleanup failed:", error.message)));
};

module.exports = { startAviatorJobs, pruneShowcase };
