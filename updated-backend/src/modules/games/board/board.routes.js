const express = require("express");

const { authenticateUser, requireAdmin } = require("../../../middleware/authenticate");
const board = require("./board.controller");
const cash = require("./pokercash.controller");
const chemmy = require("./chemmy.controller");
const bjc = require("./blackjack.controller");
const dlr = require("../dealer/dealer.controller");

// /api/v1/board/<game> (multiplayer games: snakes, ludo, rummy, teenpatti, clash, pokersng)
const router = express.Router();
// /api/v1/board/admin/<game>
const adminRouter = express.Router();
adminRouter.use(requireAdmin);

for (const [game, c] of Object.entries({ snakes: board.snakes, ludo: board.ludo, rummy: board.rummy, teenpatti: board.teenpatti, clash: board.clash, pokersng: board.pokersng, callbreak: board.callbreak, rummytour: board.rummytour, carrom: board.carrom, ...board.cardgames })) {
  router.get(`/${game}/lobby`, authenticateUser, c.lobby);
  router.post(`/${game}/join`, authenticateUser, c.join);
  router.get(`/${game}/history`, authenticateUser, c.history);
  router.get(`/${game}/match/:id`, authenticateUser, c.match);
  if (game === "rummy" || game === "rummytour") for (const step of ["draw", "discard", "declare", "drop"]) router.post(`/${game}/match/:id/${step}`, authenticateUser, c[step]);
  else if (["clash", "pokersng", "callbreak", "carrom", ...Object.keys(board.cardgames)].includes(game)) router.post(`/${game}/match/:id/move`, authenticateUser, c.gameMove);
  else if (game === "teenpatti") for (const step of ["see", "bet", "pack", "show", "sideshow", "answer"]) router.post(`/${game}/match/:id/${step}`, authenticateUser, c[step]);
  else router.post(`/${game}/match/:id/roll`, authenticateUser, c.roll);
  if (game === "ludo") router.post(`/${game}/match/:id/move`, authenticateUser, c.move);
  router.post(`/${game}/match/:id/leave`, authenticateUser, c.leave);

  adminRouter.get(`/${game}/tables`, c.adminTables);
  adminRouter.post(`/${game}/tables`, c.adminCreateTable);
  adminRouter.put(`/${game}/tables/:id`, c.adminUpdateTable);
  adminRouter.get(`/${game}/matches`, c.adminMatches);
  adminRouter.get(`/${game}/matches/:id`, c.adminMatch);
  adminRouter.post(`/${game}/matches/:id/cancel`, c.adminCancel);
}

// Poker cash tables: /api/v1/board/pokercash, /api/v1/board/admin/pokercash.
router.get("/pokercash/tables", authenticateUser, cash.tables);
router.get("/pokercash/history", authenticateUser, cash.history);
router.get("/pokercash/table/:id", authenticateUser, cash.table);
for (const step of ["sit", "leave", "topup", "sitin", "move"]) router.post(`/pokercash/table/:id/${step}`, authenticateUser, cash[step === "sitin" ? "sitIn" : step]);
adminRouter.get("/pokercash/tables", cash.adminTables);
adminRouter.post("/pokercash/tables", cash.adminCreate);
adminRouter.put("/pokercash/tables/:id", cash.adminUpdate);
adminRouter.get("/pokercash/tables/:id/log", cash.adminLog);
adminRouter.get("/pokercash/sessions", cash.adminSessions);
// Chemin de fer tables: /api/v1/board/chemmy, /api/v1/board/admin/chemmy.
router.get("/chemmy/tables", authenticateUser, chemmy.tables);
router.get("/chemmy/history", authenticateUser, chemmy.history);
router.get("/chemmy/table/:id", authenticateUser, chemmy.table);
for (const step of ["sit", "leave", "move"]) router.post(`/chemmy/table/:id/${step}`, authenticateUser, chemmy[step]);
adminRouter.get("/chemmy/tables", chemmy.adminTables);
adminRouter.post("/chemmy/tables", chemmy.adminCreate);
adminRouter.put("/chemmy/tables/:id", chemmy.adminUpdate);
adminRouter.get("/chemmy/tables/:id/log", chemmy.adminLog);
adminRouter.get("/chemmy/stakes", chemmy.adminStakes);
// Blackjack tables: /api/v1/board/blackjack, /api/v1/board/admin/blackjack.
router.get("/blackjack/tables", authenticateUser, bjc.tables);
router.get("/blackjack/history", authenticateUser, bjc.history);
router.get("/blackjack/table/:id", authenticateUser, bjc.table);
for (const step of ["sit", "leave", "bet", "clear", "insure", "decide"]) router.post(`/blackjack/table/:id/${step}`, authenticateUser, bjc[step]);
adminRouter.get("/blackjack/tables", bjc.adminTables);
adminRouter.post("/blackjack/tables", bjc.adminCreate);
adminRouter.put("/blackjack/tables/:id", bjc.adminUpdate);
adminRouter.get("/blackjack/tables/:id/log", bjc.adminLog);
adminRouter.get("/blackjack/bets", bjc.adminBets);
// Casino tables against the dealer: /api/v1/board/dealer/<game>, /api/v1/board/admin/dealer.
router.get("/dealer/:game/tables", authenticateUser, dlr.tables);
router.get("/dealer/:game/history", authenticateUser, dlr.history);
router.get("/dealer/:game/table/:id", authenticateUser, dlr.table);
for (const step of ["sit", "leave", "bet", "clear", "decide"]) router.post(`/dealer/:game/table/:id/${step}`, authenticateUser, dlr[step]);
adminRouter.get("/dealer/tables", dlr.adminTables);
adminRouter.post("/dealer/tables", dlr.adminCreate);
adminRouter.put("/dealer/tables/:id", dlr.adminUpdate);
adminRouter.get("/dealer/tables/:id/log", dlr.adminLog);
adminRouter.get("/dealer/bets", dlr.adminBets);

module.exports = { router, adminRouter };
