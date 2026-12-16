const express = require("express");

const { authenticateUser, requireAdmin } = require("../../../middleware/authenticate");
const FiveDBetting = require("../../../models/games/five-d/betting.model");
const FiveDCustomWinner = require("../../../models/games/five-d/custom-winner.model");
const FiveDOption = require("../../../models/games/five-d/option.model");
const FiveDRoom = require("../../../models/games/five-d/room.model");
const { roundAdmin } = require("../shared/round-admin");
const game = require("./five-d.controller");

// /api/v1/5d
const router = express.Router();
router.get("/room", authenticateUser, game.room);
router.get("/options", authenticateUser, game.options);
router.get("/my-games", authenticateUser, game.myGames);
router.post("/betting", authenticateUser, game.betting);
router.get("/fetch-result", authenticateUser, game.fetchResult);
router.get("/history", authenticateUser, game.gameHistory);

// /api/v1/fived/admin
const admin = roundAdmin({
  Room: FiveDRoom,
  Betting: FiveDBetting,
  Option: FiveDOption,
  CustomWinner: FiveDCustomWinner,
  rooms: "5drooms",
  options: "5doptions",
  typed: true,
  multiWinner: true,
  // The result is a fair draw among the outcomes hitting this option.
  validateWinner: (optionId) => (optionId >= 1 && optionId <= 74 ? null : "Invalid Value."),
  statsPath: "fived/admin/current-room-stats",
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
