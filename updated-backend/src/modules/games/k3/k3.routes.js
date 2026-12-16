const express = require("express");

const { authenticateUser, requireAdmin } = require("../../../middleware/authenticate");
const K3Betting = require("../../../models/games/k3/betting.model");
const K3CustomWinner = require("../../../models/games/k3/custom-winner.model");
const K3Option = require("../../../models/games/k3/option.model");
const K3Room = require("../../../models/games/k3/room.model");
const { roundAdmin } = require("../shared/round-admin");
const game = require("./k3.controller");

// /api/v1/k3lotre
const router = express.Router();
router.get("/room", authenticateUser, game.room);
router.get("/options", authenticateUser, game.options);
router.get("/my-games", authenticateUser, game.myGames);
router.post("/betting", authenticateUser, game.betting);
router.get("/fetch-result", authenticateUser, game.fetchResult);
router.get("/history", authenticateUser, game.gameHistory);

// /api/v1/k3/admin
const admin = roundAdmin({
  Room: K3Room,
  Betting: K3Betting,
  Option: K3Option,
  CustomWinner: K3CustomWinner,
  rooms: "k3lotrerooms",
  options: "k3lotreoptions",
  typed: true,
  multiWinner: true,
  // The result is a fair draw among the outcomes hitting this option.
  validateWinner: (optionId) => (optionId >= 1 && optionId <= 27 ? null : "Invalid Value."),
  statsPath: "k3/admin/current-room-stats",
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
