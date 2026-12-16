const express = require("express");

const { authenticateUser, requireAdmin, requireInternalKey } = require("../../../middleware/authenticate");
const ZooRouletteBetting = require("../../../models/games/zoo-roulette/betting.model");
const ZooRouletteCustomWinner = require("../../../models/games/zoo-roulette/custom-winner.model");
const ZooRouletteOption = require("../../../models/games/zoo-roulette/option.model");
const ZooRouletteRoom = require("../../../models/games/zoo-roulette/room.model");
const { roundAdmin } = require("../shared/round-admin");
const game = require("./zoo-roulette.controller");
const { ANIMALS } = require("./zoo-roulette.service");

// /api/v1/zoo-roulette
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
router.get("/fetch-winning-history", authenticateUser, game.winningHistory);

// /api/v1/zoo/admin
const admin = roundAdmin({
  Room: ZooRouletteRoom,
  Betting: ZooRouletteBetting,
  Option: ZooRouletteOption,
  CustomWinner: ZooRouletteCustomWinner,
  rooms: "zoorouletterooms",
  options: "zoorouletteoptions",
  statsPath: "zoo/admin/current-room-stats",
  validateWinner: (option) => (ANIMALS.includes(option) ? null : "Winner must be one of the animals (1-9)."),
});
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/current-room-stats", admin.currentRoomStats);
adminRouter.get("/room-details", admin.roomDetails);
adminRouter.get("/bat-details-byRoom", admin.betsByRoom);
adminRouter.post("/choose-winner", admin.chooseWinner);
adminRouter.get("/options", admin.options);

module.exports = { router, adminRouter };
