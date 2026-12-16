const mongoose = require("mongoose");
const moment = require("moment");
const { StatusCodes } = require("http-status-codes");

const config = require("../../config/env");
const { hasErrors, rejectForm } = require("../../core/http");
const { addNumericFilters, createdAtRange, fieldSpec, pagination, sortSpec } = require("../../core/list-query");
const { imageProblem, storeUpload } = require("../../core/uploads");
const BankDetail = require("../../models/bank-detail.model");
const FundBonusSetting = require("../../models/fund-bonus-setting.model");
const FundRequest = require("../../models/fund-request.model");
const OngoingTransaction = require("../../models/ongoing-transaction.model");
const PaymentSetting = require("../../models/payment-setting.model");
const User = require("../../models/user.model");
const WalletTransaction = require("../../models/wallet-transaction.model");
const WithdrawRequest = require("../../models/withdraw-request.model");
const { TRANSACTION_TYPES, balances, credit, debit } = require("../../services/wallet.service");

const LISTABLE_TRANSACTION_TYPES = ["fund_request", "withdraw_request", "winning_amount", "referal", "bonus", "bet_amount", "game_refund", "bet_refund"];
const REQUEST_STATUSES = ["under_process", "approved", "rejected"];

// Static table-game info returned alongside the deposit account.
const GAME_DECK_INFO = {
  noOfDeck: 2,
  printed_joker: "2 per deck.",
  drop: { first: 20, consucative_3_miss: 40, middle_drop: 40, drop: 40 },
  move_times: 25,
  extra_time: 25,
};

const amountLimits = async () => PaymentSetting.findOne({ type: "amount_setting" });

const transactions = async (req, res) => {
  const userId = req.user.userId;
  const { amount_type, transaction_type, is_withdrawable, numericFilters, sort, fields } = req.query;

  const query = { user_id: userId };
  if (is_withdrawable) query.is_withdrawable = is_withdrawable === "true";
  if (["cr", "dr"].includes(String(amount_type))) query.amount_type = amount_type;
  if (LISTABLE_TRANSACTION_TYPES.includes(String(transaction_type))) query.transaction_type = transaction_type;
  const createdAt = createdAtRange(req.query);
  if (createdAt) query.createdAt = createdAt;
  addNumericFilters(query, numericFilters, ["amount", "balance_before", "balance_after"]);

  const { skip, limit } = pagination(req.query);
  let cursor = WalletTransaction.find(query).sort(sortSpec(sort, "createdAt"));
  if (fields) cursor = cursor.select(fieldSpec(fields));
  const rows = await cursor.skip(skip).limit(limit);

  const data = rows.map((row) => ({
    amountType: row.amount_type,
    amount: row.amount,
    balance_before: row.balance_before,
    balance_after: row.balance_after,
    transaction_type: row.transaction_type,
    note: row.note ?? "",
    game: row.game ?? "",
    createdAt: row.createdAt,
    formatedDate: moment(row.createdAt).format("DD-MM-YYYY"),
  }));

  const upiTransaction = await OngoingTransaction.aggregate([
    { $match: { user_id: new mongoose.Types.ObjectId(userId) } },
    { $lookup: { from: "paymentcallbackdetails", localField: "userTrasnactionId", foreignField: "apiReferenceId", as: "callbackDetails" } },
    { $unwind: "$callbackDetails" },
    { $project: { _id: 0, amount: "$callbackDetails.amount", createdAt: 1, status: 1 } },
  ]);

  res.status(StatusCodes.OK).json({
    message: "Transaction List",
    status: true,
    data: { data, upiTransaction, nbHits: rows.length },
  });
};

// Uploads that arrive without a field name come through as
// `files.undefined` with a generic content type; treat those as images.
const proofImage = (files) => {
  const file = files?.image ?? files?.undefined;
  if (file?.mimetype === "application/octet-stream") {
    const extension = file.name.split(".").pop() || "png";
    file.mimetype = `image/${extension}`;
  }
  return file;
};

const addFundRequest = async (req, res) => {
  const userId = req.user.userId;
  const { amount, utr_no = null } = req.body;

  const limits = await amountLimits();
  if (!limits) {
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ message: "Payment settings not configured.", status: false });
  }
  const minAmount = limits.min_fund_amount || 0;
  const maxAmount = limits.max_fund_amount || Infinity;

  if (await FundRequest.exists({ user_id: userId, status: "under_process" })) {
    return res.status(StatusCodes.BAD_REQUEST).json({ message: "You have already submitted a fund request.", status: false });
  }

  const formErrors = {};
  if (!amount) formErrors.amount = "Amount is required.";
  else if (Number.isNaN(Number(amount)) || amount <= 0) formErrors.amount = "Amount is not valid.";
  else if (Number(amount) < minAmount) formErrors.amount = `Amount should be at least ${minAmount}.`;
  else if (Number(amount) > maxAmount) formErrors.amount = `Amount should not exceed ${maxAmount}.`;

  const image = proofImage(req.files);
  const problem = imageProblem(image);
  if (problem) formErrors.image = problem;

  if (hasErrors(formErrors)) {
    return res.status(StatusCodes.BAD_REQUEST).json({ message: formErrors.image || formErrors.amount, status: false, errors: formErrors });
  }

  const fundRequest = await FundRequest.create({
    user_id: userId,
    amount,
    utr_no,
    image: await storeUpload(image, "fund-requests"),
    status: "under_process",
  });

  res.status(StatusCodes.OK).json({ data: fundRequest, message: "Fund request successfully added.", status: true });
};

const listRequests = (Model, { defaultSort, baseUrl, alwaysSelect }) => async (req, res) => {
  const { status, numericFilters, sort, fields } = req.query;
  const query = { user_id: req.user.userId };
  if (REQUEST_STATUSES.includes(String(status))) query.status = status;
  const createdAt = createdAtRange(req.query);
  if (createdAt) query.createdAt = createdAt;
  addNumericFilters(query, numericFilters, ["amount"]);

  const { skip, limit } = pagination(req.query);
  let cursor = Model.find(query).sort(sortSpec(sort, defaultSort));
  if (fields) {
    const selected = fields.split(",").map((field) => field.trim());
    if (alwaysSelect && !selected.includes(alwaysSelect)) selected.push(alwaysSelect);
    cursor = cursor.select(selected.join(" "));
  }
  const rows = await cursor.skip(skip).limit(limit);
  return { rows, extra: baseUrl ? { base_url: config.baseUrl } : {} };
};

const fundRequests = async (req, res) => {
  const { rows, extra } = await listRequests(FundRequest, { defaultSort: "createdAt", baseUrl: true })(req, res);
  res.status(StatusCodes.OK).json({ message: "Fund Request List", status: true, data: { data: rows, nbHits: rows.length, ...extra } });
};

const withdrawRequests = async (req, res) => {
  const { rows } = await listRequests(WithdrawRequest, { defaultSort: "-createdAt", alwaysSelect: "remarks" })(req, res);
  res.status(StatusCodes.OK).json({ message: "Withdraw Request List", status: true, data: { data: rows, nbHits: rows.length } });
};

// Withdrawals need a saved bank account and at least one approved deposit;
// the amount is debited immediately and refunded if an admin rejects it.
const addWithdrawRequest = async (req, res) => {
  const userId = req.user.userId;

  const limits = await amountLimits();
  if (!limits) {
    return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ message: "Withdrawal settings not configured.", status: false });
  }
  const minAmount = limits.min_withdrawal_amount || 0;
  const maxAmount = limits.max_withdrawal_amount || Infinity;

  const bankDetail = await BankDetail.findOne({ user_id: userId }).select("bank ifsc_code ac_no ac_holder_name -_id");
  if (!bankDetail) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Add your bank details before withdrawing.", code: "BANK_DETAILS_REQUIRED", status: false });

  if (!(await FundRequest.exists({ user_id: userId, status: "approved" }))) {
    return res.status(StatusCodes.BAD_REQUEST).json({ message: "You must have an approved fund request to withdraw.", status: false });
  }

  const { amount } = req.body;
  const wallet = await balances(userId);
  const formErrors = {};
  if (!amount) formErrors.amount = "Amount is required.";
  else if (Number.isNaN(Number(amount)) || Number(amount) <= 0) formErrors.amount = "Amount is not valid.";
  else if (Number(amount) < minAmount) formErrors.amount = `Amount should be at least ${minAmount}.`;
  else if (Number(amount) > maxAmount) formErrors.amount = `Amount should not exceed ${maxAmount}.`;
  else if (wallet.wallet_balance < Number(amount)) formErrors.amount = `Available withdrawable amount is ₹${wallet.wallet_balance}.`;
  if (hasErrors(formErrors)) return rejectForm(res, formErrors, "Validation error.");

  const debited = await debit(userId, amount, "withdraw_request");
  if (!debited.status) return res.status(StatusCodes.BAD_REQUEST).json({ message: debited.message, status: false });

  const withdrawRequest = await WithdrawRequest.create({ user_id: userId, amount, status: "under_process", bank_detail: bankDetail });
  res.status(StatusCodes.OK).json({ data: withdrawRequest, message: "Withdrawal request placed successfully.", status: true });
};

// Active deposit account (admin-configured) plus static game info.
const depositSettings = async (req, res) => {
  const bank_detail = await BankDetail.findOne({ user_id: null, is_active: 1, is_default: 1, is_deleted: false });
  res.status(StatusCodes.OK).json({ message: "Game Setting", status: true, data: { bank_detail, game_deck_info: GAME_DECK_INFO } });
};

const walletBalance = async (req, res) => {
  const wallet = await balances(req.user.userId);
  res.status(StatusCodes.OK).json({
    message: "Wallet Ballance",
    status: true,
    data: {
      balance: Number(wallet.wallet_balance).toFixed(2),
      bonus_balance: Number(wallet.bonus_wallet_balance).toFixed(2),
    },
  });
};

const fundBonusRules = async (req, res) => {
  const list = await FundBonusSetting.find().sort({ min_amount: 1 });
  res.status(StatusCodes.OK).json({ status: true, data: list });
};

// ---- Server-to-server wallet endpoints (require INTERNAL_API_KEY) ----

const walletByMobile = async (req, res) => {
  const mobile = req.body?.mobile?.trim() || null;
  if (!mobile) return res.status(StatusCodes.BAD_REQUEST).send({ status: false, message: "Invalid Provided Data" });
  const user = await User.findOne({ mobile }).select("mobile name wallet_balance");
  if (!user) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "User does not exist" });
  res.status(StatusCodes.OK).json({ status: true, message: "Fetched User Details", data: { wallet_balance: user.wallet_balance } });
};

// Credit/debit the authenticated player's main wallet on behalf of an
// integrated service.
const adjustWallet = async (req, res) => {
  const { userId } = req.user;
  if (!userId) return res.status(StatusCodes.BAD_REQUEST).json({ message: "User-Id Not Found.", status: false });

  const direction = req.body.transaction_type || "";
  const amount = parseInt(req.body.amount, 10) || "";
  if (!direction || !amount) {
    return res.status(StatusCodes.BAD_REQUEST).json({ message: "Inedequate Information. Provide Required Details.", status: false });
  }
  if (!(await User.exists({ _id: userId }))) {
    return res.status(StatusCodes.OK).json({ message: "User-Details Not Found.", status: true });
  }

  if (direction === "credit") {
    await credit(userId, amount, "direct_credit");
  } else if (direction === "debit") {
    const result = await debit(userId, amount, "direct_debit");
    if (!result.status) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Insufficient Balance Amount", status: false });
  }
  res.status(StatusCodes.OK).json({ message: "Wallet-Amount Updated Successfully", status: true });
};

// Records an arbitrary credit/debit for a player (by id).
const recordWalletTransaction = async (req, res) => {
  const { userId, amount, transactionType, amount_type } = req.body;

  const formErrors = {};
  if (!userId) formErrors.userId = "User-Id is required.";
  if (!amount) formErrors.amount = "Amount is required.";
  if (!transactionType) formErrors.transactionType = "Transaction-Narration is required.";
  if (!amount_type) formErrors.amount_type = "Amount-Type is required.";
  if (hasErrors(formErrors)) return rejectForm(res, formErrors);
  if (!["cr", "dr"].includes(amount_type)) return rejectForm(res, { amount_type: "Invalid Amount-Type" });
  if (!TRANSACTION_TYPES.includes(transactionType)) return rejectForm(res, { transactionType: "Invalid Transaction-Narration" });

  if (!(await User.exists({ _id: userId }))) {
    return res.status(StatusCodes.BAD_REQUEST).json({ message: "User not valid.", status: false });
  }

  // Always the main wallet, whatever the narration.
  const result =
    amount_type === "cr"
      ? await credit(userId, amount, transactionType, false, { mainWallet: true })
      : await debit(userId, amount, transactionType, { mainWallet: true });
  if (!result.status) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Insufficient User's Wallet Balance." });
  }
  const balance = typeof result.balance === "object" ? result.balance.wallet_balance : result.balance;
  res.status(StatusCodes.OK).send({ status: true, message: "Transaction Add", userWalletBalance: balance });
};

module.exports = {
  transactions,
  addFundRequest,
  fundRequests,
  withdrawRequests,
  addWithdrawRequest,
  depositSettings,
  walletBalance,
  fundBonusRules,
  walletByMobile,
  adjustWallet,
  recordWalletTransaction,
};
