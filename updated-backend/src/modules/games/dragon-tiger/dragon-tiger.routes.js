const express = require("express");

const { authenticateUser, requireAdmin, requireInternalKey } = require("../../../middleware/authenticate");
const { roundAdmin } = require("../shared/round-admin");
const DragonTigerBetting = require("../../../models/games/dragon-tiger/betting.model");
const DragonTigerCustomWinner = require("../../../models/games/dragon-tiger/custom-winner.model");
const DragonTigerOption = require("../../../models/games/dragon-tiger/option.model");
const DragonTigerRoom = require("../../../models/games/dragon-tiger/room.model");
const game = require("./dragon-tiger.controller");

// /api/v1/dragon-tiger
const router = express.Router();
router.get("/room", game.room);
router.get("/options", authenticateUser, game.options);
router.get("/my-games", authenticateUser, game.myGames);
router.get("/game/:id", authenticateUser, game.myGameDetail);
router.post("/betting", authenticateUser, game.betting);
router.get("/declare-result", requireInternalKey, game.declareResult);
router.get("/fetch-single-result", authenticateUser, game.singleRoomWinner);
router.get("/fetch-winning-history", authenticateUser, game.winningHistory);
router.get("/fetch-winning", authenticateUser, game.userWinningAmount);
router.get("/user-winning-history", authenticateUser, game.userWinningHistory);
router.get("/fetch-result", authenticateUser, game.fetchResult);

// /api/v1/dragon-tiger/admin
const admin = roundAdmin({
  Room: DragonTigerRoom,
  Betting: DragonTigerBetting,
  Option: DragonTigerOption,
  CustomWinner: DragonTigerCustomWinner,
  rooms: "dragontigerrooms",
  options: "dragontigeroptions",
  statsPath: "dragon-tiger/admin/current-room-stats",
  payout: { winning_amount: { $multiply: ["$bet_amount", "$result.times"] } },
});
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/current-room-stats", admin.currentRoomStats);
adminRouter.get("/room-details", admin.roomDetails);
adminRouter.get("/bat-details-byRoom", admin.betsByRoom);
adminRouter.post("/choose-winner", admin.chooseWinner);
adminRouter.get("/options", admin.options);

module.exports = { router, adminRouter };
