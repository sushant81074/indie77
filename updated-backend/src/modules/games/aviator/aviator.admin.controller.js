const Joi = require("joi");
const { StatusCodes } = require("http-status-codes");

const { getKey, setKey } = require("../../../core/redis");
const AviatorBet = require("../../../models/games/aviator/bet.model");
const AviatorFlyingTime = require("../../../models/games/aviator/flying-time.model");
const AviatorPlay = require("../../../models/games/aviator/play.model");
const AviatorRound = require("../../../models/games/aviator/total-bets.model");
const { KEYS } = require("./aviator.state");

const playSetting = async (req, res) => {
  const data = await AviatorPlay.findOne({}).select("gameId gameStage gameTime gameFlyRange");
  if (!data) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "No aviator setting found" });
  res.status(StatusCodes.OK).json({ status: true, message: "Aviator play setting fetched successfully", data });
};

// The raw live state.
const planeHandler = async (req, res) => {
  res.status(StatusCodes.OK).send({
    status: true,
    message: "Aviator Plane Handler Fetched Successfully",
    data: {
      startSequense: await getKey(KEYS.multiplier),
      flewAwayCheck: await getKey(KEYS.flewAway),
      currentGameId: await getKey(KEYS.gameId),
      gameCurrentStage: await getKey(KEYS.stage),
      endRange: await getKey(KEYS.endRange),
      manualEndRange: (await getKey(KEYS.manualTarget)) || null,
    },
  });
};

const roundRecords = async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const [totalRecords, data] = await Promise.all([
    AviatorRound.countDocuments(),
    AviatorRound.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
  ]);
  const totalPages = Math.ceil(totalRecords / limit);
  res.status(StatusCodes.OK).send({
    status: true,
    message: "Aviator play history fetched successfully",
    data,
    pagination: { totalRecords, totalPages, currentPage: page, nextPage: page < totalPages ? page + 1 : null, prevPage: page > 1 ? page - 1 : null },
  });
};

const bettingRecords = async (req, res) => {
  const { gameId } = req.query;
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 10);
  if (!gameId || isNaN(gameId)) return res.status(StatusCodes.BAD_REQUEST).json({ error: "Game ID must be a valid number" });
  if (!Number.isInteger(page) || page < 1) return res.status(StatusCodes.BAD_REQUEST).json({ error: "Page must be a positive integer" });
  if (!Number.isInteger(limit) || limit < 1) return res.status(StatusCodes.BAD_REQUEST).json({ error: "Limit must be a positive integer" });

  const [bettingDetails, totalCount] = await Promise.all([
    AviatorBet.aggregate([
      { $match: { gameId: Number(gameId) } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "userDetails" } },
      { $unwind: "$userDetails" },
      {
        $project: {
          _id: 1,
          gameId: 1,
          name: "$userDetails.name",
          email: "$userDetails.email",
          mobile: "$userDetails.mobile",
          multiplyNumber: 1,
          lossAmount: 1,
          winingAmount: 1,
          cahsoutBeforeFlewAway: 1,
          bettingAmount: 1,
        },
      },
    ]),
    AviatorBet.countDocuments({ gameId: Number(gameId) }),
  ]);
  const totalPages = Math.ceil(totalCount / limit);
  res.json({ status: true, bettingDetails, totalPages, currentPage: page, nextPage: page < totalPages ? page + 1 : null, prevPage: page > 1 ? page - 1 : null });
};

// Sets where the current (or next) flight crashes. It used to force an
// immediate crash as well, so the target was never reached.
// Sets the crash point of the flight in the air, else of the round taking
// bets, else (in the few seconds after a crash) of the round about to open.
const setPlaneRange = async (req, res) => {
  const { endRange } = req.body;
  if (!endRange || isNaN(endRange) || Number(endRange) <= 1) {
    return res.status(StatusCodes.BAD_REQUEST).json({ error: "Crash point must be a number above 1" });
  }
  const target = Math.round(Number(endRange) * 100) / 100;
  const stage = await getKey(KEYS.stage);
  const gameId = Number(await getKey(KEYS.gameId));
  const game = await AviatorPlay.findOne().select("gameStage").lean();
  let forRound = gameId;
  if (stage === "play") {
    // Players have already seen the multiplier: a lower point can't apply now.
    const now = Number(await getKey(KEYS.multiplier)) || 1;
    if (target <= now + 0.05) {
      return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: `The flight is already at ${now.toFixed(2)}×; set a higher point or use Crash now.`, message: `The flight is already at ${now.toFixed(2)}×; set a higher point or use Crash now.` });
    }
    await setKey(KEYS.endRange, target);
  } else if (game?.gameStage === "waiting") {
    await setKey(KEYS.endRange, target);
  } else {
    forRound = gameId + 1; // the gap after a crash: the next round isn't open yet
  }
  await setKey(KEYS.manualTarget, target);
  await setKey(KEYS.manualFor, forRound);
  res.status(StatusCodes.OK).json({ status: true, message: `Round ${forRound} will crash at ${target}×`, data: { round: forRound, crashPoint: target } });
};

const crashPlane = async (req, res) => {
  const current = await getKey(KEYS.multiplier);
  if (!current || isNaN(current)) return res.status(StatusCodes.BAD_REQUEST).json({ error: "SomeThing is not fit!.." });
  await setKey(KEYS.flewAway, true);
  await setKey(KEYS.endRange, Number(current) + 0.5);
  res.status(StatusCodes.OK).json({ status: true, message: "Plane Crash successfully" });
};

const currentPlane = async (req, res) => {
  const gameId = await getKey(KEYS.gameId);
  if (!gameId || isNaN(gameId)) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "SomeThing is not fit!.." });
  const data = await AviatorRound.findOne({ gameId: Number(gameId) });
  if (!data) return res.status(StatusCodes.BAD_REQUEST).json({ error: "SomeThing is not fit!.." });
  res.status(StatusCodes.OK).send({ status: true, data, nessage: "Current Room Fetched Successfully!.. " });
};

const TIME = Joi.string().pattern(/^([0-1]\d|2[0-3]):([0-5]\d)$/).required();
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const flyingTimeFields = {
  startTime: TIME,
  endTime: TIME,
  minMultiplier: Joi.number().min(1).required(),
  maxMultiplier: Joi.number().greater(Joi.ref("minMultiplier")).required(),
  activeDays: Joi.array().items(Joi.string().valid(...DAYS)).required(),
  isActive: Joi.boolean().default(true),
  notes: Joi.string().optional(),
};

const flyingTimeDoc = (value) => ({
  timeRange: { startTime: value.startTime, endTime: value.endTime },
  flyRange: { minMultiplier: value.minMultiplier, maxMultiplier: value.maxMultiplier },
  activeDays: value.activeDays,
  isActive: value.isActive,
  notes: value.notes || "",
});

const addFlyingTime = async (req, res) => {
  const { error, value } = Joi.object(flyingTimeFields).validate(req.body);
  if (error) return res.status(StatusCodes.BAD_REQUEST).json({ success: false, message: error.details[0].message });
  const data = await AviatorFlyingTime.create(flyingTimeDoc(value));
  res.status(201).json({ success: true, data });
};

const updateFlyingTime = async (req, res) => {
  const { error, value } = Joi.object({ id: Joi.string().required(), ...flyingTimeFields }).validate(req.body);
  if (error) return res.status(StatusCodes.BAD_REQUEST).json({ success: false, message: error.details[0].message });
  const data = await AviatorFlyingTime.findByIdAndUpdate(value.id, flyingTimeDoc(value), { new: true }).catch(() => null);
  if (!data) return res.status(StatusCodes.NOT_FOUND).json({ success: false, message: "Rule not found" });
  res.status(StatusCodes.OK).json({ success: true, data });
};

const flyingTimes = async (req, res) => {
  const filter = {};
  if (req.query.day) filter.activeDays = req.query.day;
  if (req.query.activeOnly === "true") filter.isActive = true;
  const data = await AviatorFlyingTime.find(filter).sort({ createdAt: -1 });
  res.status(StatusCodes.OK).json({ success: true, count: data.length, data });
};

module.exports = {
  playSetting,
  planeHandler,
  roundRecords,
  bettingRecords,
  setPlaneRange,
  crashPlane,
  currentPlane,
  addFlyingTime,
  updateFlyingTime,
  flyingTimes,
};
