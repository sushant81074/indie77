// /api/v1/popular-games: the most opened games for the lobby, and the count
// the app sends when a signed-in player opens a game.
const express = require("express");
const { StatusCodes } = require("http-status-codes");

const { authenticateUser } = require("../../../middleware/authenticate");
const popular = require("./popular-games");

const router = express.Router();
// Public: the lobby shows it before login too.
router.get("/", async (req, res) => {
  const count = Math.min(Math.max(Number(req.query.count) || 12, 1), 30);
  res.json({ status: true, data: await popular.top(count) });
});
router.post("/visit", authenticateUser, async (req, res) => {
  const counted = await popular.visit(req.user.userId, String(req.body?.game ?? ""));
  if (!counted) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Unknown game." });
  res.json({ status: true });
});

module.exports = { router };
