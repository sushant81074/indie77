const express = require("express");

const { authenticateUser, requireAdmin, requireInternalKey } = require("../../../middleware/authenticate");
const admin = require("./win-go.admin.controller");
const game = require("./win-go.controller");

// /api/v1/color
const router = express.Router();
router.get("/room", game.room);
router.get("/options", authenticateUser, game.options);
router.get("/my-games", authenticateUser, game.myGames);
router.get("/game/:id", authenticateUser, game.myGameDetail);
router.post("/betting", authenticateUser, game.betting);
router.get("/declare-result", requireInternalKey, game.declareResult);
router.get("/winning-history", authenticateUser, game.winningHistory);
router.get("/winning-detail", authenticateUser, game.roundResult);
router.get("/batting-history", authenticateUser, game.recentResults);
router.get("/fetch-games", authenticateUser, game.gameTypes);
router.get("/fetch-all-room-bet", authenticateUser, game.allRoundResults);
router.get("/fetch-game-history", game.gameHistory);
router.get("/user-specific-bet", authenticateUser, game.playerRoundResult);

// /api/v1/color/admin
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/current-room-stats", admin.currentRoomStats);
adminRouter.get("/room-details", admin.roomDetails);
adminRouter.get("/bat-details-byRoom", admin.betsByRoom);
adminRouter.post("/choose-winner", admin.chooseWinner);
adminRouter.get("/options", admin.options);

module.exports = { router, adminRouter };
