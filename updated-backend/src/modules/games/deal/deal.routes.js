const express = require("express");

const { authenticateUser, requireAdmin } = require("../../../middleware/authenticate");
const game = require("./deal.controller");

// /api/v1/deal
const router = express.Router();
router.get("/state", authenticateUser, game.state);
router.get("/my-bets", authenticateUser, game.myBets);
router.post("/bet", authenticateUser, game.bet);
router.post("/clear", authenticateUser, game.clear);
router.post("/accept", authenticateUser, game.accept);

// /api/v1/deal/admin
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/overview", game.adminOverview);
adminRouter.put("/config", game.adminUpdateConfig);
adminRouter.post("/result", game.adminSetResult);
adminRouter.get("/rounds", game.adminRounds);
adminRouter.get("/rounds/:roundNo/bets", game.adminRoundBets);

module.exports = { router, adminRouter };
