const cron = require("node-cron");

const andarBahar = require("../modules/games/andar-bahar/andar-bahar.service");
const carRoulette = require("../modules/games/car-roulette/car-roulette.service");
const dragonTiger = require("../modules/games/dragon-tiger/dragon-tiger.service");
const fiveD = require("../modules/games/five-d/five-d.service");
const fortuneWheel = require("../modules/games/fortune-wheel/fortune-wheel.service");
const k3 = require("../modules/games/k3/k3.service");
const numberRoulette = require("../modules/games/number-roulette/number-roulette.service");
const sevenUpDown = require("../modules/games/seven-up-down/seven-up-down.service");
const winGo = require("../modules/games/win-go/win-go.service");
const zooRoulette = require("../modules/games/zoo-roulette/zoo-roulette.service");

const GAMES = { winGo, carRoulette, andarBahar, dragonTiger, fortuneWheel, numberRoulette, sevenUpDown, zooRoulette, k3, fiveD };

// Settles every round game's due rounds, every second. One game's failure
// doesn't stop the others; each game skips a tick while its previous run
// is still going.
const settleAll = () =>
  Promise.all(
    Object.entries(GAMES).map(([name, game]) =>
      game.declareResults().catch((error) => console.error(`Result job (${name}) failed:`, error.message))
    )
  );

const startRoundResultsJob = () => cron.schedule("*/1 * * * * *", settleAll, { scheduled: true, timezone: "Asia/Kolkata" });

module.exports = { startRoundResultsJob, settleAll };
