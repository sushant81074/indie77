const express = require("express");

const { authenticateUser, requireAdmin, requireInternalKey } = require("../../../middleware/authenticate");
const SevenUpDownBetting = require("../../../models/games/seven-up-down/betting.model");
const SevenUpDownCustomWinner = require("../../../models/games/seven-up-down/custom-winner.model");
const SevenUpDownOption = require("../../../models/games/seven-up-down/option.model");
const SevenUpDownRoom = require("../../../models/games/seven-up-down/room.model");
const { roundAdmin } = require("../shared/round-admin");
const game = require("./seven-up-down.controller");

// /api/v1/sevenupdown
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
router.get("/fetch-random-player", game.showcasePlayers);

// /api/v1/seven_up_down/admin
const admin = roundAdmin({
  Room: SevenUpDownRoom,
  Betting: SevenUpDownBetting,
  Option: SevenUpDownOption,
  CustomWinner: SevenUpDownCustomWinner,
  rooms: "sevenupanddownrooms",
  options: "sevenupanddownoptions",
  statsPath: "seven_up_down/admin/current-room-stats",
  payout: {
    winning_amount: {
      $multiply: ["$bet_amount", { $switch: { branches: [{ case: { $eq: ["$result.id", 3] }, then: 1.5 }, { case: { $in: ["$result.id", [1, 2]] }, then: 4 }], default: 1 } }],
    },
  },
});
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.get("/current-room-stats", admin.currentRoomStats);
adminRouter.get("/room-details", admin.roomDetails);
adminRouter.get("/bat-details-byRoom", admin.betsByRoom);
adminRouter.post("/choose-winner", admin.chooseWinner);
adminRouter.get("/options", admin.options);

module.exports = { router, adminRouter };
