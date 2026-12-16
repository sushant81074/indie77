const express = require("express");
const Joi = require("joi");

const { requireAdmin } = require("../../middleware/authenticate");
const winGoAdmin = require("../games/win-go/win-go.admin.controller");
const { referralReports } = require("../user/referral.controller");
const account = require("./account.controller");
const bank = require("./bank.controller");
const games = require("./games.controller");
const players = require("./players.controller");
const reports = require("./reports.controller");
const requests = require("./requests.controller");
const settings = require("./settings.controller");
const team = require("./team.controller");
const agent = require("./agent.controller");
const sportsMoney = require("./sports-money.controller");
const siteSettings = require("./site.controller");
const commissions = require("./commission.controller");

const router = express.Router();
const referral = referralReports((req) => req.query.userId);

const bankUpdateSchema = Joi.object({
  bank_id: Joi.string().required(),
  is_deleted: Joi.boolean(),
  is_default: Joi.boolean(),
  is_active: Joi.boolean(),
  upi_id: Joi.string(),
});

const validateBankUpdate = (req, res, next) => {
  const { error } = bankUpdateSchema.validate(req.body);
  if (error) return res.status(400).json({ status: false, error: error.details[0].message });
  next();
};

router.post("/login", account.login);

// Everything below needs an admin session.
router.use(requireAdmin);

router.post("/log-out", account.logout);
// The signed-in admin's role, and the team (owners only; core/admin-roles.js).
router.get("/me", team.me);
router.get("/team", team.list);
router.post("/team", team.create);
router.patch("/team/:id", team.update);
router.put("/change-password", account.changePassword);

// An agent's own players (agents only; core/admin-roles.js).
router.get("/agent/summary", agent.summary);
router.get("/agent/players", agent.players);
// Agents make player IDs too (always their own players).
router.post("/agent/players", agent.addPlayer);
router.get("/agent/players/:id", agent.player);
router.get("/agent/players/:id/statement", agent.statement);
router.get("/agent/commissions", commissions.agentOwn);

router.get("/fetch-games", games.list);
router.post("/create-game", games.create);
router.put("/update-games/:id", games.update);

router.get("/fetch-bank-details", bank.list);
router.post("/add-bank-details", bank.create);
router.put("/update-bank-details", validateBankUpdate, bank.update);

router.get("/fetch-fund-request", requests.fundRequests);
router.put("/update-fund-request", requests.settleFundRequest);
router.get("/fetch-withdrawal", requests.withdrawRequests);
router.put("/update-withdraw-request", requests.settleWithdrawRequest);

router.get("/fetch-dashboard-count", reports.dashboard);
router.get("/fetch-graph-data", reports.profitLoss);

router.get("/fetch-current-room-stats", winGoAdmin.currentRoomStats);
router.get("/fetch-room-details", winGoAdmin.roomDetails);
router.get("/options", winGoAdmin.options);
router.post("/choose-custom-winner", winGoAdmin.chooseOpenRoomWinner);

// Players come from here (owners, admins, managers); agents use POST /agent/players.
router.post("/players", siteSettings.addPlayer);
router.get("/fetch-user-list", players.list);
router.get("/fetch-user-bettings", players.bettings);
router.get("/fetch-user-wallet-tranx", players.walletTransactions);
router.patch("/update-user-status", players.updateStatus);
router.post("/players/:userId/ban", players.ban);
router.post("/players/:userId/unban", players.unban);
router.get("/players/:userId/bans", players.banHistory);
router.get("/players/:userId/statement", players.statement);
router.put("/players/:userId/agent", players.assignAgent);
router.get("/agents", players.agents);
router.get("/bets", players.allBets);
// What sports betting moved through players' wallets (stakes, wins, refunds).
router.get("/sports/money", sportsMoney.money);
router.get("/bets/void-preview", players.voidPreview);
router.post("/bets/void", players.voidBet);
router.post("/update-user-balance", players.updateBalance);

// The player site: banners, notice, lobby order, sign-up switch, help WhatsApp (core/site.js).
router.get("/site", siteSettings.get);
router.put("/site/notice", siteSettings.saveNotice);
router.put("/site/lobby", siteSettings.saveLobby);
router.put("/site/signup", siteSettings.saveSignup);
router.put("/site/help", siteSettings.saveHelp);
router.post("/site/banners", siteSettings.addBanner);
router.put("/site/banners", siteSettings.saveBanners);
router.delete("/site/banners/:id", siteSettings.removeBanner);

// Commissions of managers and agents: shares of house profit, statements, invoices (services/agent-commission.service.js).
router.get("/commissions", commissions.overview);
router.get("/commissions/statement", commissions.statement);
router.put("/commissions/settings", commissions.saveSettings);
router.post("/commissions/close", commissions.close);
router.post("/commissions/reopen", commissions.reopen);
router.get("/commissions/invoices", commissions.invoices);
router.get("/commissions/invoices/:id", commissions.invoice);
router.patch("/commissions/invoices/:id", commissions.setPaid);

router.get("/get-payment-setting", settings.paymentSettings);
router.put("/update-payment-setting", settings.updatePaymentSettings);
router.put("/update-referal-setting", settings.updateCommissionSetting);
router.get("/fetch-commission-setting", settings.commissionSettings);
router.get("/fetch-commission-level", settings.commissionLevels);
router.post("/create-commission-level", settings.createCommissionLevel);
router.put("/update-commision-level/:id", settings.updateCommissionLevel);
router.post("/fund-bonus", settings.saveFundBonus);
router.get("/fund-bonus", settings.fundBonuses);
router.delete("/fund-bonus/:id", settings.deleteFundBonus);

router.get("/fetch-refer-history", referral.referredPlayers);
router.get("/fetch-team-details", referral.teamSummary);
router.get("/fetch-referral-betting-stats", referral.bettingStats);
router.get("/fetch-referral-level-wise", referral.referralsByLevel);

module.exports = router;
