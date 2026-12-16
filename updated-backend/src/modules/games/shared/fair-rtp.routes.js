// /api/v1/fair-rtp/admin/:game — the return to player of the older round
// games (shared/fair-odds.js). Changing it re-syncs their displayed odds.
const express = require("express");
const { StatusCodes } = require("http-status-codes");

const { requireAdmin } = require("../../../middleware/authenticate");
const { configOf, updateConfig } = require("../../../services/game-config.service");
const { syncFairOdds } = require("./fair-display");

const FAIR_GAMES = {
  "win-go": "Win Go",
  "fortune-wheel": "Fortune Wheel",
  k3: "K3",
  "five-d": "5D",
  "dragon-tiger": "Dragon Tiger",
  "andar-bahar": "Andar Bahar",
  "seven-up-down": "7 Up 7 Down",
  "car-roulette": "Car Roulette",
  "zoo-roulette": "Zoo Roulette",
  roulette: "Number Roulette",
  aviator: "Aviator",
};

const adminRouter = express.Router();
adminRouter.use(requireAdmin);

const known = (req, res) => {
  if (FAIR_GAMES[req.params.game]) return true;
  res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Unknown game." });
  return false;
};

adminRouter.get("/:game", async (req, res) => {
  if (!known(req, res)) return;
  const { rtp } = await configOf(`fair-${req.params.game}`, { fresh: true });
  res.json({ status: true, data: { key: req.params.game, name: FAIR_GAMES[req.params.game], rtp } });
});

adminRouter.put("/:game", async (req, res) => {
  if (!known(req, res)) return;
  const { error, data } = await updateConfig(`fair-${req.params.game}`, { rtp: req.body.rtp });
  if (error) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: error });
  await syncFairOdds();
  res.json({ status: true, message: "RTP updated", data: { key: req.params.game, name: FAIR_GAMES[req.params.game], rtp: data.rtp } });
});

module.exports = { adminRouter, FAIR_GAMES };
