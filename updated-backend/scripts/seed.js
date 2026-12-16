// Loads reference data into an empty database:
//   node scripts/seed.js            everything below
//   node scripts/seed.js playcards  one set (see SEEDS)
// A set is skipped when its collection already has data.
const mongoose = require("mongoose");

const config = require("../src/config/env");
const Admin = require("../src/models/admin.model");
const AndarBaharOption = require("../src/models/games/andar-bahar/option.model");
const CarRouletteOption = require("../src/models/games/car-roulette/option.model");
const DragonTigerOption = require("../src/models/games/dragon-tiger/option.model");
const FiveDOption = require("../src/models/games/five-d/option.model");
const FortuneWheelOption = require("../src/models/games/fortune-wheel/option.model");
const K3Option = require("../src/models/games/k3/option.model");
const PlinkoOption = require("../src/models/games/plinko/option.model");
const PlinkoSetting = require("../src/models/games/plinko/setting.model");
const WinGoOption = require("../src/models/games/win-go/option.model");
const Playcard = require("../src/models/playcard.model");

const SEEDS = {
  admins: [Admin, require("./seed-data/admins")],
  playcards: [Playcard, require("./seed-data/playcards")],
  "win-go-options": [WinGoOption, require("./seed-data/win-go-options")],
  "fortune-wheel-options": [FortuneWheelOption, require("./seed-data/fortune-wheel-options")],
  "dragon-tiger-options": [DragonTigerOption, require("./seed-data/dragon-tiger-options")],
  "andar-bahar-options": [AndarBaharOption, require("./seed-data/andar-bahar-options")],
  "car-roulette-options": [CarRouletteOption, require("./seed-data/car-roulette-options")],
  "k3-options": [K3Option, require("./seed-data/k3-options")],
  "five-d-options": [FiveDOption, require("./seed-data/five-d-options")],
  "plinko-settings": [PlinkoSetting, require("./seed-data/plinko-settings")],
  "plinko-boards": [PlinkoOption, require("./seed-data/plinko-boards")],
};

const run = async () => {
  const requested = process.argv.slice(2);
  const unknown = requested.filter((name) => !SEEDS[name]);
  if (unknown.length > 0) throw new Error(`Unknown seed set(s): ${unknown.join(", ")}. Available: ${Object.keys(SEEDS).join(", ")}`);

  await mongoose.connect(config.mongoUrl);
  for (const name of requested.length > 0 ? requested : Object.keys(SEEDS)) {
    const [Model, rows] = SEEDS[name];
    if ((await Model.countDocuments()) > 0) {
      console.log(`${name}: already has data, skipped`);
      continue;
    }
    await Model.insertMany(rows);
    console.log(`${name}: inserted ${rows.length}`);
  }
};

run()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
