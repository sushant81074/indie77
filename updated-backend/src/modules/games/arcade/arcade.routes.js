const express = require("express");

const { authenticateUser, requireAdmin } = require("../../../middleware/authenticate");
const game = require("./arcade.controller");

// /api/v1/arcade/:game (see arcade.games.js for the keys)
const router = express.Router();
router.get("/:game/config", authenticateUser, game.config);
router.get("/:game/active", authenticateUser, game.active);
router.get("/:game/history", authenticateUser, game.history);
router.post("/:game/play", authenticateUser, game.play);
router.post("/:game/start", authenticateUser, game.start);
router.post("/:game/act", authenticateUser, game.act);
router.post("/:game/collect", authenticateUser, game.collect);

// /api/v1/arcade/admin/:game
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/:game/config", game.adminConfig);
adminRouter.put("/:game/config", game.adminUpdate);
adminRouter.get("/:game/plays", game.adminPlays);

module.exports = { router, adminRouter };
