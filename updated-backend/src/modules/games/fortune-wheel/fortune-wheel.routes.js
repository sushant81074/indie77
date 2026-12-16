const express = require("express");

const { authenticateUser, requireAdmin, requireInternalKey } = require("../../../middleware/authenticate");
const FortuneWheelBetting = require("../../../models/games/fortune-wheel/betting.model");
const FortuneWheelCustomWinner = require("../../../models/games/fortune-wheel/custom-winner.model");
const FortuneWheelOption = require("../../../models/games/fortune-wheel/option.model");
const FortuneWheelRoom = require("../../../models/games/fortune-wheel/room.model");
const { roundAdmin } = require("../shared/round-admin");
const game = require("./fortune-wheel.controller");

// /api/v1/fortuneWheel
const router = express.Router();
router.get("/room", authenticateUser, game.room);
router.get("/options", authenticateUser, game.options);
router.get("/my-games", authenticateUser, game.myGames);
router.get("/game/:id", authenticateUser, game.myGameDetail);
router.post("/betting", authenticateUser, game.betting);
router.get("/declare-result", requireInternalKey, game.declareResult);
router.get("/winning-history", authenticateUser, game.winningHistory);
router.get("/winning-detail", authenticateUser, game.roundResult);
router.get("/batting-history", authenticateUser, game.recentResults);
router.post("/bet-amount", authenticateUser, game.fakeBetAmount);
router.get("/fetch-result", authenticateUser, game.fetchResult);

// /api/v1/fourtune/admin
const admin = roundAdmin({
  Room: FortuneWheelRoom,
  Betting: FortuneWheelBetting,
  Option: FortuneWheelOption,
  CustomWinner: FortuneWheelCustomWinner,
  rooms: "fortunewheelrooms",
  options: "fortunewheeloptions",
  statsPath: "fourtune/admin/current-room-stats",
});
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/current-room-stats", admin.currentRoomStats);
adminRouter.get("/room-details", admin.roomDetails);
adminRouter.get("/bat-details-byRoom", admin.betsByRoom);
adminRouter.post("/choose-winner", admin.chooseWinner);
adminRouter.get("/options", admin.options);

module.exports = { router, adminRouter };
