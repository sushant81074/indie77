const express = require("express");

const { authenticateUser, requireAdmin, requireInternalKey } = require("../../../middleware/authenticate");
const game = require("./number.controller");

// /api/v1/number
const router = express.Router();
router.post("/create-number-series", requireAdmin, game.addNumberSeries);
router.put("/update-number-series", requireAdmin, game.updateNumberSeries);
router.get("/get-betting-list", authenticateUser, game.currentBets);
router.post("/betting", authenticateUser, game.betting);
router.get("/room", authenticateUser, game.room);
router.get("/my-games", authenticateUser, game.myGames);
router.get("/game/:id", authenticateUser, game.myGameDetail);
router.get("/test", requireInternalKey, game.declareResult);
router.get("/fetch-game-slug", authenticateUser, game.markets);
router.get("/betting-history", authenticateUser, game.recentResults);
router.get("/room-history", authenticateUser, game.roundDetail);

module.exports = { router };
