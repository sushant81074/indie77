const express = require("express");

const { authenticateUser, requireInternalKey } = require("../../middleware/authenticate");
const payment = require("./payment.controller");
const profile = require("./profile.controller");
const { referralReports } = require("./referral.controller");
const wallet = require("./wallet.controller");
const { statementOf, gamesOf } = require("../../services/statement.service");

const router = express.Router();
const referral = referralReports((req) => req.user.userId);

router.get("/profile", authenticateUser, profile.profile);
router.post("/update-profile", authenticateUser, profile.updateProfile);
router.put("/bank-details", authenticateUser, profile.saveBankDetails);

router.get("/wallet-transactions", authenticateUser, wallet.transactions);
router.get("/wallet-balance", authenticateUser, wallet.walletBalance);
// The statement: every entry with its game, debit/credit and voids.
router.get("/statement", authenticateUser, async (req, res) => {
  const data = await statementOf(req.user.userId, req.query);
  res.json({ status: true, ...data, games: await gamesOf(req.user.userId) });
});
router.post("/add-fund-request", authenticateUser, wallet.addFundRequest);
router.get("/fund-requests", authenticateUser, wallet.fundRequests);
router.post("/add-withdraw-request", authenticateUser, wallet.addWithdrawRequest);
router.get("/withdraw-requests", authenticateUser, wallet.withdrawRequests);
router.get("/setting", authenticateUser, wallet.depositSettings);
router.get("/fetch-fund-bonus", wallet.fundBonusRules);

router.get("/fetch-refer-history", authenticateUser, referral.referredPlayers);
router.get("/fetch-team-details", authenticateUser, referral.teamSummary);
router.get("/fetch-user-commission", authenticateUser, referral.commissionTotal);
router.get("/fetch-referral-betting-stats", authenticateUser, referral.bettingStats);
router.get("/fetch-referral-level-wise", authenticateUser, referral.referralsByLevel);

router.post("/intiate-transaction", authenticateUser, payment.startUpiTransaction);
router.post("/get-status", authenticateUser, payment.upiTransactionStatus);
router.post("/upiCallback", payment.upiCallback);
router.post("/payment-upi", authenticateUser, payment.createUpiPayment);
router.post("/callback", payment.seamlessCallback);
router.get("/paymentStatus", payment.paymentStatus);
router.post("/paymentStatus", payment.paymentStatus);

// Server-to-server endpoints for integrated services.
router.post("/user-profile", requireInternalKey, profile.profileByMobile);
router.post("/user-wallet", requireInternalKey, wallet.walletByMobile);
router.post("/update-wallet", requireInternalKey, authenticateUser, wallet.adjustWallet);
router.post("/update-wallet-transaction", requireInternalKey, wallet.recordWalletTransaction);

module.exports = router;
