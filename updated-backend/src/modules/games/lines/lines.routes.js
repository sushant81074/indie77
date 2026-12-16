const express = require("express");

const { authenticateUser, requireAdmin } = require("../../../middleware/authenticate");
const game = require("./lines.controller");

// /api/v1/lines
const router = express.Router();
router.get("/config", authenticateUser, game.config);
router.post("/bet", authenticateUser, game.bet);
router.get("/history", authenticateUser, game.history);

// /api/v1/lines/admin
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/config", game.adminConfig);
adminRouter.put("/config", game.adminUpdate);
adminRouter.get("/bets", game.adminBets);

module.exports = { router, adminRouter };
