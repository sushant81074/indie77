const { StatusCodes } = require("http-status-codes");

const { hasErrors, rejectForm } = require("../../core/http");
const Game = require("../../models/game.model");

const CREATABLE_SLUGS = ["rummy", "poker", "teenpatti", "color_game", "dragon_tiger", "andar_bahar", "car_roulette"];
const SLUG_HINT = ["color_game", "rummy", "poker", "teenpatti", "dragon_tiger", "andar_bahar", "car_roulette"];

// Admin API prefix for each game's per-room tools.
const ADMIN_PREFIX = {
  color_game: "color",
  dragon_tiger: "dragon-tiger",
  car_roulette: "car-roulette",
  andar_bahar: "andar-bhar",
  roulette_game: "roulette",
  fourtune_wheel: "fourtune",
  zoo_roulette: "zoo",
  seven_up_and_down: "seven_up_down",
  fived: "fived",
  k3lotre: "k3",
};

// Adds e.g. `optionRoutes: "color/admin/options"` to each game.
const routeField = (suffix) => ({
  $switch: {
    branches: Object.entries(ADMIN_PREFIX).map(([slug, prefix]) => ({
      case: { $eq: ["$game_slug", slug] },
      then: `${prefix}/admin/${suffix}`,
    })),
    default: null,
  },
});

const isEmptySetting = (setting) => setting == null || (typeof setting === "object" && Object.keys(setting).length === 0) || setting === "";

const list = async (req, res) => {
  const { name, status, sort, fields } = req.query;
  const match = { game_slug: { $not: /_number/ } };
  if (["0", "1"].includes(String(status))) match.game_status = status === "1";
  if (name) match.game_name = name;
  const { fromDate, toDate } = req.query;
  if (fromDate || toDate) {
    match.createdAt = {};
    if (fromDate) match.createdAt.$gte = new Date(new Date(fromDate).setHours(0, 0, 0));
    if (toDate) match.createdAt.$lt = new Date(new Date(toDate).setHours(23, 59, 59));
  }

  const pipeline = [{ $match: match }];
  if (fields) pipeline.push({ $project: Object.fromEntries(fields.split(",").map((field) => [field, 1])) });
  pipeline.push({
    $addFields: {
      currentRoomRoutes: routeField("current-room-stats"),
      optionRoutes: routeField("options"),
      betsByRoomRoutes: routeField("bat-details-byRoom"),
      roomDetailsRoutes: routeField("room-details"),
      customWinnerChooseRoutes: routeField("choose-winner"),
    },
  });
  if (sort) {
    pipeline.push({
      $sort: Object.fromEntries(
        sort.split(",").map((entry) => {
          const [field, order] = entry.split(":");
          return [field, order === "desc" ? -1 : 1];
        })
      ),
    });
  }

  const games = await Game.aggregate(pipeline);
  res.status(StatusCodes.OK).json({ message: "Game List", status: true, data: games, nbHits: games.length });
};

const parseSetting = (setting) => (typeof setting === "string" ? JSON.parse(setting) : setting);

const create = async (req, res) => {
  const { name, status, slug, game_type } = req.body;
  const { setting = {} } = req.body;

  const formErrors = {};
  if (!name) formErrors.name = "Name is required.";
  else if (typeof name !== "string") formErrors.name = "Name is not valid.";
  if (![1, 0].includes(Number(status))) formErrors.status = "Status is not valid option.";
  if (!slug) formErrors.slug = "Slug is required";
  else if (!CREATABLE_SLUGS.includes(slug)) formErrors.slug = `Slug not valid option and available option are ${SLUG_HINT.join(", ")}.`;
  if (isEmptySetting(setting)) formErrors.setting = "Setting is required.";
  if (hasErrors(formErrors)) return rejectForm(res, formErrors);

  await Game.findOneAndUpdate(
    { game_slug: slug, game_type },
    { $set: { game_name: name, game_status: !!status, setting: parseSetting(setting), game_type } },
    { upsert: true }
  );
  const game = await Game.findOne({ game_slug: slug }).select("-_id -updatedAt -__v");
  res.status(StatusCodes.OK).json({ message: "Game Add Successfully", data: game, status: true });
};

const update = async (req, res) => {
  const { name, status } = req.body;
  const { setting = {} } = req.body;

  const formErrors = {};
  if (!name) formErrors.name = "Name is required.";
  else if (typeof name !== "string") formErrors.name = "Name is not valid.";
  if (![1, 0].includes(Number(status))) formErrors.status = "Status is not valid option.";
  if (isEmptySetting(setting)) formErrors.setting = "Setting is required.";
  if (hasErrors(formErrors)) return rejectForm(res, formErrors);

  const game = await Game.findOne({ _id: req.params.id }).select("-__v -createdAt -updatedAt");
  if (!game) {
    return res.status(StatusCodes.BAD_REQUEST).json({ message: "Game does not exits.", formErrors: { game_id: "Game does not exit" }, status: false });
  }
  Object.assign(game, { game_name: name, game_status: status, setting: parseSetting(setting) });
  await game.save();
  res.status(StatusCodes.OK).json({ message: "Game update successfully", status: true, data: game });
};

module.exports = { list, create, update };
