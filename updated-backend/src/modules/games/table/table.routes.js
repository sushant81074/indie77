const express = require("express");

const { authenticateUser, requireAdmin } = require("../../../middleware/authenticate");
const game = require("./table.controller");

// /api/v1/tables/:game (andarbahar, teenpatti, dtl, dragontiger, baccarat, blackjack)
const router = express.Router();
router.get("/:game/state", authenticateUser, game.state);
router.get("/:game/my-bets", authenticateUser, game.myBets);
router.post("/:game/bet", authenticateUser, game.bet);
router.post("/:game/clear", authenticateUser, game.clear);

// /api/v1/tables/admin
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/overview", game.adminOverview);
adminRouter.put("/:game/config", game.adminUpdateConfig);
adminRouter.post("/:game/result", game.adminSetResult);
adminRouter.get("/:game/rounds", game.adminRounds);
adminRouter.get("/:game/rounds/:roundNo/bets", game.adminRoundBets);

module.exports = { router, adminRouter };
