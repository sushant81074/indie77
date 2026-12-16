const express = require("express");

const { authenticateUser, requireAdmin, requireInternalKey } = require("../../../middleware/authenticate");
const admin = require("./aviator.admin.controller");
const game = require("./aviator.controller");

// /api/v1/aviator
const router = express.Router();
router.post("/new-game", requireInternalKey, game.newGame);
router.post("/play-game", authenticateUser, game.playGame);
router.post("/betting", authenticateUser, game.betting);
router.get("/aviatorPlayHistory", authenticateUser, game.playHistory);
router.post("/avaitorDemoData", authenticateUser, game.showcase);
router.get("/latestBets", authenticateUser, game.latestBets);
router.get("/fetchTopBets", game.topBets);

// /api/v1/aviator/admin
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/fetch-settings", admin.playSetting);
adminRouter.get("/plane-handler", admin.planeHandler);
adminRouter.get("/fetch-aviator-room-records", admin.roundRecords);
adminRouter.get("/fetchBettingRecords", admin.bettingRecords);
adminRouter.post("/set-plane-range-manually", admin.setPlaneRange);
adminRouter.post("/crashPlane", admin.crashPlane);
adminRouter.get("/fetch-current-plane", admin.currentPlane);
adminRouter.post("/add-flying-time", admin.addFlyingTime);
adminRouter.put("/update-flying-time", admin.updateFlyingTime);
adminRouter.get("/flying-time", admin.flyingTimes);

module.exports = { router, adminRouter };
