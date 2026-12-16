const express = require("express");

const { authenticateUser, requireAdmin } = require("../../../middleware/authenticate");
const game = require("./goal.controller");

// /api/v1/goal
const router = express.Router();
router.get("/config", authenticateUser, game.config);
router.get("/active", authenticateUser, game.active);
router.get("/history", authenticateUser, game.history);
router.post("/start", authenticateUser, game.start);
router.post("/kick", authenticateUser, game.kick);
router.post("/collect", authenticateUser, game.collect);

// /api/v1/goal/admin
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/config", game.adminConfig);
adminRouter.put("/config", game.adminUpdate);
adminRouter.get("/games", game.adminGames);

module.exports = { router, adminRouter };
