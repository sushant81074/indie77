const express = require("express");

const { authenticateUser, requireAdmin } = require("../../../middleware/authenticate");
const game = require("./hilo.controller");

// /api/v1/hilo
const router = express.Router();
router.get("/config", authenticateUser, game.config);
router.get("/deal", authenticateUser, game.deal);
router.get("/active", authenticateUser, game.active);
router.post("/start", authenticateUser, game.start);
router.post("/guess", authenticateUser, game.guess);
router.post("/skip", authenticateUser, game.skip);
router.post("/collect", authenticateUser, game.collect);
router.get("/history", authenticateUser, game.history);

// /api/v1/hilo/admin
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/config", game.adminConfig);
adminRouter.put("/config", game.adminUpdate);
adminRouter.get("/games", game.adminGames);

module.exports = { router, adminRouter };
