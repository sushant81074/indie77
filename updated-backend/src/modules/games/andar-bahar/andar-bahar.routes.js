const express = require("express");

const { authenticateUser, requireAdmin, requireInternalKey } = require("../../../middleware/authenticate");
const AndarBaharBetting = require("../../../models/games/andar-bahar/betting.model");
const AndarBaharCustomWinner = require("../../../models/games/andar-bahar/custom-winner.model");
const AndarBaharOption = require("../../../models/games/andar-bahar/option.model");
const AndarBaharRoom = require("../../../models/games/andar-bahar/room.model");
const { roundAdmin } = require("../shared/round-admin");
const game = require("./andar-bahar.controller");

// /api/v1/andar-bahar
const router = express.Router();
router.get("/room", authenticateUser, game.room);
router.get("/options", authenticateUser, game.options);
router.get("/my-games", authenticateUser, game.myGames);
router.get("/game/:id", authenticateUser, game.myGameDetail);
router.post("/betting", authenticateUser, game.betting);
router.get("/declare-result", requireInternalKey, game.declareResult);
router.get("/winning-history", authenticateUser, game.roundResult);
router.get("/fetch-result", authenticateUser, game.fetchResult);
router.get("/fetch-winning-history", authenticateUser, game.winningHistory);

// /api/v1/andar-bhar/admin
const admin = roundAdmin({
  Room: AndarBaharRoom,
  Betting: AndarBaharBetting,
  Option: AndarBaharOption,
  CustomWinner: AndarBaharCustomWinner,
  rooms: "andarbaharrooms",
  options: "andarbaharoptions",
  statsPath: "andar-bhar/admin/current-room-stats",
});
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/current-room-stats", admin.currentRoomStats);
adminRouter.get("/room-details", admin.roomDetails);
adminRouter.get("/bat-details-byRoom", admin.betsByRoom);
adminRouter.post("/choose-winner", admin.chooseWinner);
adminRouter.get("/options", admin.options);

module.exports = { router, adminRouter };
