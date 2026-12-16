const express = require("express");
const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const { authenticateUser, requireAdmin } = require("../../../middleware/authenticate");
const MinesBet = require("../../../models/games/mines/bet.model");
const MinesSetting = require("../../../models/games/mines/setting.model");
const { betRecords } = require("../shared/instant-admin");
const game = require("./mines.controller");

// /api/v1/mines
const router = express.Router();
router.post("/betting", authenticateUser, game.startBet);
router.post("/do-cashOut", authenticateUser, game.cashOut);
router.get("/option-list", authenticateUser, game.optionList);
router.get("/latest-bets", authenticateUser, game.latestBets);

const settings = async (req, res) => {
  const data = await MinesSetting.find({});
  if (data.length === 0) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "No Mines setting found" });
  res.status(StatusCodes.OK).json({ status: true, message: "Mines play setting fetched successfully", data });
};

const FIELD_TYPES = {
  bet_option: ["number", "Bet option must be a number"],
  calculationDuarationInSeconds: ["number", "Calculation duration must be a number"],
  bet_option_status: ["boolean", "Bet option status must be a boolean"],
  reserveFund: ["number", "Reserve fund must be a number"],
  referral_bet_commission_level: ["number", "Referral commission level must be a number"],
  referral_bet_commission_status: ["boolean", "Referral commission status must be a boolean"],
};

// Updates one board's settings (only the known fields).
const updateSetting = async (req, res) => {
  const errors = [];
  const changes = {};
  for (const [field, [type, msg]] of Object.entries(FIELD_TYPES)) {
    if (req.body[field] === undefined) continue;
    if (typeof req.body[field] !== type) errors.push({ msg, param: field });
    else changes[field] = req.body[field];
  }
  if (req.body.multipication_sequense !== undefined) {
    if (!Array.isArray(req.body.multipication_sequense)) errors.push({ msg: "Multiplication sequence must be an array", param: "multipication_sequense" });
    else changes.multipication_sequense = req.body.multipication_sequense;
  }
  if (errors.length > 0 || !mongoose.isValidObjectId(req.params.id)) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, errors });

  const data = await MinesSetting.findByIdAndUpdate(req.params.id, { $set: changes }, { new: true, runValidators: true });
  if (!data) return res.status(StatusCodes.NOT_FOUND).json({ status: true, message: "Game setting not found" });
  res.status(StatusCodes.OK).json({ status: true, data });
};

// /api/v1/mines/admin
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/game-setting", settings);
adminRouter.post("/update-game-setting/:id", updateSetting);
adminRouter.get("/fetch-betting-records", betRecords(MinesBet, { byUser: true }));
adminRouter.get("/fetch-latest-betting-records", betRecords(MinesBet, { byUser: false }));

module.exports = { router, adminRouter };
