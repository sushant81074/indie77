const express = require("express");

const { authenticateUser, requireAdmin, requireInternalKey } = require("../../../middleware/authenticate");
const CarRouletteBetting = require("../../../models/games/car-roulette/betting.model");
const CarRouletteCustomWinner = require("../../../models/games/car-roulette/custom-winner.model");
const CarRouletteOption = require("../../../models/games/car-roulette/option.model");
const CarRouletteRoom = require("../../../models/games/car-roulette/room.model");
const { roundAdmin } = require("../shared/round-admin");
const game = require("./car-roulette.controller");

// /api/v1/car-roulette
const router = express.Router();
router.get("/room", authenticateUser, game.room);
router.get("/options", authenticateUser, game.options);
router.get("/my-games", authenticateUser, game.myGames);
router.get("/game/:id", authenticateUser, game.myGameDetail);
router.post("/betting", authenticateUser, game.betting);
router.post("/bet-amount", authenticateUser, game.fakeBetAmount);
router.post("/single-room-winner", authenticateUser, game.singleRoomWinner);
router.get("/declare-result", requireInternalKey, game.declareResult);
router.get("/fetch-result", authenticateUser, game.fetchResult);
router.get("/winning-detail", authenticateUser, game.roundResult);

// /api/v1/car-roulette/admin
const admin = roundAdmin({
  Room: CarRouletteRoom,
  Betting: CarRouletteBetting,
  Option: CarRouletteOption,
  CustomWinner: CarRouletteCustomWinner,
  rooms: "carrouletterooms",
  options: "carrouletteoptions",
  statsPath: "car-roulette/admin/current-room-stats",
});
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/current-room-stats", admin.currentRoomStats);
adminRouter.get("/room-details", admin.roomDetails);
adminRouter.get("/bat-details-byRoom", admin.betsByRoom);
adminRouter.post("/choose-winner", admin.chooseWinner);
adminRouter.get("/options", admin.options);

module.exports = { router, adminRouter };
