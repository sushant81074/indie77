const express = require("express");
const { StatusCodes } = require("http-status-codes");

const { authenticateUser } = require("../../middleware/authenticate");
const Playcard = require("../../models/playcard.model");

const router = express.Router();

router.get("/", authenticateUser, async (req, res) => {
  const data = await Playcard.find().select("-_id");
  res.status(StatusCodes.OK).json({ data, status: true, message: "Rummy Cards" });
});

// Ranked cards only (no jokers); shared by poker and teen patti.
const rankedCards = async (req, res) => {
  const data = await Playcard.find({ rank: { $ne: null } }).select("-_id");
  res.status(StatusCodes.OK).json({ data, status: true, message: "Poker Cards" });
};
router.get("/poker", authenticateUser, rankedCards);
router.get("/teenpatti", authenticateUser, rankedCards);

module.exports = router;
