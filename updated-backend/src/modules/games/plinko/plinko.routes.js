const express = require("express");
const { StatusCodes } = require("http-status-codes");

const { authenticateUser, requireAdmin } = require("../../../middleware/authenticate");
const PlinkoBet = require("../../../models/games/plinko/bet.model");
const PlinkoSetting = require("../../../models/games/plinko/setting.model");
const wallet = require("../../../services/wallet.service");
const game = require("./plinko.controller");

// /api/v1/plinko
const router = express.Router();
router.post("/betting", authenticateUser, game.startBet);
router.get("/history", authenticateUser, game.history);
router.get("/option-list", authenticateUser, game.optionList);
router.get("/config", authenticateUser, game.config);

// Every drop, newest first, optionally within startDate/endDate.
const betRecords = async (req, res) => {
  const page = Number(req.query.page ?? 1);
  const limit = Number(req.query.limit ?? 10);
  const { startDate, endDate } = req.query;
  if (!Number.isInteger(page) || page < 1) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Page must be a positive integer" });
  if (!Number.isInteger(limit) || limit < 1) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Limit must be a positive integer" });
  if (startDate && isNaN(Date.parse(startDate))) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Invalid start date format" });
  if (endDate && isNaN(Date.parse(endDate))) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Invalid end date format" });

  const filter = {};
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }
  const [betDetails, totalRecords] = await Promise.all([
    PlinkoBet.aggregate([
      { $match: filter },
      { $sort: { createdAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
      { $unwind: "$user" },
      {
        $project: {
          _id: 1,
          userId: 1,
          bet_amount: 1,
          multiple_percentage: 1,
          is_win: 1,
          rows: 1,
          risk: 1,
          slot: 1,
          payout: 1,
          createdAt: 1,
          updatedAt: 1,
          userName: "$user.name",
          userEmail: "$user.email",
          userMobile: "$user.mobile",
        },
      },
    ]),
    PlinkoBet.countDocuments(filter),
  ]);
  // Totals for the same range, so the actual return can be compared with the 93% target.
  const [totals] = await PlinkoBet.aggregate([
    { $match: filter },
    {
      $group: {
        _id: null,
        drops: { $sum: 1 },
        staked: { $sum: "$bet_amount" },
        paid: { $sum: { $ifNull: ["$payout", { $cond: ["$is_win", { $multiply: ["$bet_amount", "$multiple_percentage"] }, 0] }] } },
      },
    },
  ]);
  const summary = totals
    ? { drops: totals.drops, staked: wallet.round2(totals.staked), paid: wallet.round2(totals.paid), rtp: totals.staked > 0 ? totals.paid / totals.staked : null }
    : { drops: 0, staked: 0, paid: 0, rtp: null };
  const totalPages = Math.ceil(totalRecords / limit);
  res.json({
    status: true,
    betDetails,
    totalPages,
    currentPage: page,
    nextPage: page < totalPages ? page + 1 : null,
    prevPage: page > 1 ? page - 1 : null,
    totalRecords,
    summary,
  });
};

const settings = async (req, res) => res.json({ status: true, data: await PlinkoSetting.find() });

const updateSetting = async (req, res) => {
  const setting = await PlinkoSetting.findById(req.params.id).catch(() => null);
  if (!setting) return res.status(StatusCodes.NOT_FOUND).json({ error: "GameSetting not found" });
  const { calculationDuarationInSeconds, reserveFund, min_bet, max_bet, max_payout, game_status } = req.body;
  const amounts = { reserveFund, min_bet, max_bet, max_payout };
  for (const [key, value] of Object.entries(amounts)) {
    if (value !== undefined && !(Number(value) >= 0)) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: `${key} must be a number of 0 or more.` });
  }
  const minBet = Number(min_bet ?? setting.min_bet ?? 10);
  const maxBet = Number(max_bet ?? setting.max_bet ?? 10000);
  if (!(minBet > 0) || minBet > maxBet) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Minimum bet must be above 0 and not above the maximum bet." });
  if (calculationDuarationInSeconds !== undefined) setting.calculationDuarationInSeconds = calculationDuarationInSeconds;
  for (const [key, value] of Object.entries(amounts)) if (value !== undefined) setting[key] = Number(value);
  if (typeof game_status === "boolean") setting.game_status = game_status;
  await setting.save();
  res.json({ status: true, data: setting });
};

// /api/v1/plinko/admin
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/game-setting", settings);
adminRouter.post("/update-game-setting/:id", updateSetting);
adminRouter.get("/fetch-betting-records", betRecords);

module.exports = { router, adminRouter };
