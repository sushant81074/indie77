const express = require("express");

const { authenticateUser, requireAdmin } = require("../../../middleware/authenticate");
const game = require("./crash.controller");

// /api/v1/crash/:game (see crash.games.js)
const router = express.Router();
router.get("/:game/state", authenticateUser, game.state);
router.get("/:game/my-bets", authenticateUser, game.myBets);
router.post("/:game/bet", authenticateUser, game.bet);
router.post("/:game/cancel", authenticateUser, game.cancel);
router.post("/:game/cashout", authenticateUser, game.cashout);

// /api/v1/crash/admin
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/overview", game.adminOverview);
adminRouter.put("/:game/config", game.adminUpdateConfig);
adminRouter.post("/:game/next-crash", game.adminNextCrash);
adminRouter.post("/:game/crash-now", game.adminCrashNow);
adminRouter.get("/:game/rounds", game.adminRounds);
adminRouter.get("/:game/rounds/:roundNo/bets", game.adminRoundBets);

module.exports = { router, adminRouter };
