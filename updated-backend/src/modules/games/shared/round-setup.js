// The round games in the lobby (Win Go, K3, 5D, Car, Zoo and Number Roulette) only open rounds
// for the rows they have in `games`, and Win Go's big / small and Zoo Roulette need their
// options. Nothing but the local test server ever made those rows, so a new database had these
// games in its lobby without a single round. Run at start-up: it adds what is missing and never
// changes a row that is there, so an admin's settings and switched-off games stay as they are.
const Game = require("../../../models/game.model");
const WinGoOption = require("../../../models/games/win-go/option.model");
const ZooRouletteOption = require("../../../models/games/zoo-roulette/option.model");

const SETTING = { room_timimer: 30, bet_close_timer: 20, display_result_timer: 22, min_betting_amount: 10, platform_charges: 2, multibet_status: true };

// Each room type runs rounds of its own length ("wingo3min": 3 minutes); bets close 10 s before
// the end and the result shows 8 s before it.
const timingOf = (type) => {
  const [, count, unit] = /(\d+)(sec|min)$/.exec(type);
  const seconds = Number(count) * (unit === "min" ? 60 : 1);
  return { room_timimer: seconds, bet_close_timer: seconds - 10, display_result_timer: seconds - 8 };
};

const LENGTHS = ["30sec", "1min", "3min", "5min"];
const typed = (game_name, game_slug, prefix, setting = {}) =>
  LENGTHS.map((length) => ({ game_name, game_slug, game_type: `${prefix}${length}`, setting: { ...SETTING, ...setting, ...timingOf(length) } }));

const GAMES = [
  ...typed("Win Go", "color_game", "wingo", { platform_charges: 0 }),
  ...typed("K3", "k3lotre", "k3lotre"),
  ...typed("5D", "fived", "fiveD"),
  { game_name: "Car Roulette", game_slug: "car_roulette", setting: SETTING },
  { game_name: "Zoo Roulette", game_slug: "zoo_roulette", setting: SETTING },
  { game_name: "Roulette", game_slug: "roulette_game", setting: SETTING },
];

const WIN_GO_SIZES = [
  { id: 14, option_name: "small", option_value: [4, 5, 6, 7, 8] },
  { id: 15, option_name: "big", option_value: [9, 10, 11, 12, 13] },
];

// `times` is set to the fair multiplier by shared/fair-display.js.
const ZOO_OPTIONS = ["pegeon", "parrot", "eagle", "peacock", "monkey", "rabbit", "tiger", "panda", "shark", "beast", "bird"].map((name, i) => ({
  id: i + 1,
  option_name: name,
  option_value: name,
  times: i < 8 ? 8 : i === 8 ? 24 : 2,
}));

const addMissing = async (Model, rows, filterOf) => {
  const result = await Model.bulkWrite(
    rows.map((row) => ({ updateOne: { filter: filterOf(row), update: { $setOnInsert: row }, upsert: true } })),
    { ordered: false },
  );
  return result.upsertedCount;
};

const ensureRoundGames = async () => {
  const byId = ({ id }) => ({ id });
  const options = (await addMissing(WinGoOption, WIN_GO_SIZES, byId)) + (await addMissing(ZooRouletteOption, ZOO_OPTIONS, byId));
  const games = await addMissing(
    Game,
    GAMES.map((game) => ({ ...game, game_status: true })),
    // Untyped games match whether their row says `game_type: null` or nothing.
    ({ game_slug, game_type = null }) => ({ game_slug, game_type }),
  );
  if (games || options) console.log(`Round games set up: ${games} games and ${options} options added.`);
  return { games, options };
};

module.exports = { ensureRoundGames };
