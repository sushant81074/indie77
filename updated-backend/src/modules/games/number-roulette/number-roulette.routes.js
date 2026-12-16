const express = require("express");

const { authenticateUser, requireAdmin, requireInternalKey } = require("../../../middleware/authenticate");
const admin = require("./number-roulette.admin.controller");
const game = require("./number-roulette.controller");

// /api/v1/roulette
const router = express.Router();
router.get("/room", authenticateUser, game.room);
router.post("/betting", authenticateUser, game.betting);
router.get("/test", requireInternalKey, game.declareResult);
router.get("/my-games", authenticateUser, game.myGames);
router.get("/game-detail/:id", authenticateUser, game.myGameDetail);
router.get("/fetch-winning-detail", authenticateUser, game.roundWinningDetail);
router.get("/fetch-winning-history", authenticateUser, game.winningHistory);
router.get("/fetch-result", authenticateUser, game.fetchResult);

// /api/v1/roulette/admin
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/current-room-stats", admin.currentRoomStats);
adminRouter.get("/room-details", admin.roomDetails);
adminRouter.get("/bat-details-byRoom", admin.betsByRoom);
adminRouter.post("/choose-winner", admin.chooseWinner);

module.exports = { router, adminRouter };
