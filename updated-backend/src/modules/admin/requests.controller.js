const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const config = require("../../config/env");
const { escapeRegex } = require("../../core/http");
const { addNumericFilters, createdAtRange, pagination, fieldSpec } = require("../../core/list-query");
const wallet = require("../../services/wallet.service");
const CommissionLevel = require("../../models/commission-level.model");
const FundBonusSetting = require("../../models/fund-bonus-setting.model");
const FundRequest = require("../../models/fund-request.model");
const User = require("../../models/user.model");
const WithdrawRequest = require("../../models/withdraw-request.model");

const STATUSES = ["under_process", "approved", "rejected"];

const filterFrom = (query) => {
  const filter = { status: query.status };
  const createdAt = createdAtRange(query);
  if (createdAt) filter.createdAt = createdAt;
  return addNumericFilters(filter, query.numericFilters, ["amount"]);
};

// "-createdAt,amount" → { createdAt: -1, amount: 1 }
const aggregateSort = (sort) => {
  if (!sort) return { createdAt: -1 };
  return Object.fromEntries(sort.split(",").map((field) => [field.replace("-", ""), field.startsWith("-") ? -1 : 1]));
};

const pageLinks = (page, limit, totalPages) => ({
  nextPage: page < totalPages ? `${config.baseUrl}?page=${page + 1}&limit=${limit}` : null,
  prevPage: page > 1 ? `${config.baseUrl}?page=${page - 1}&limit=${limit}` : null,
});

/**
 * Requests matching the list filters, with an optional free-text search
 * over the request's own and its player's fields.
 */
const findRequests = async (Model, query, searchFields, defaultSort) => {
  const filter = filterFrom(query);
  const { page, limit, skip } = pagination(query);
  const search = query.search?.trim();

  if (search) {
    const pattern = { $regex: escapeRegex(search), $options: "i" };
    const matching = [
      { $match: filter },
      { $lookup: { from: "users", localField: "user_id", foreignField: "_id", as: "user" } },
      { $unwind: "$user" },
      { $match: { $or: searchFields.map((field) => ({ [field]: pattern })) } },
    ];
    const [rows, [count]] = await Promise.all([
      Model.aggregate([...matching, { $sort: aggregateSort(query.sort) }, { $skip: skip }, { $limit: limit }]),
      Model.aggregate([...matching, { $count: "total" }]),
    ]);
    return { searched: true, rows, total: count?.total ?? 0, page, limit };
  }

  let cursor = Model.find(filter)
    .populate("user_id", "_id name email mobile")
    .sort(query.sort ? query.sort.split(",").join(" ") : defaultSort);
  const fields = fieldSpec(query.fields);
  if (fields) cursor = cursor.select(fields);
  const [rows, total] = await Promise.all([cursor.skip(skip).limit(limit), Model.countDocuments(filter)]);
  return { searched: false, rows, total, page, limit };
};

const malformed = (res, error) => res.status(StatusCodes.BAD_REQUEST).json({ status: false, error });

const fundRequests = async (req, res) => {
  if (!STATUSES.includes(String(req.query.status))) return malformed(res, "Malformed Request!..🙁");

  const { searched, rows, total, page, limit } = await findRequests(
    FundRequest,
    req.query,
    ["utr_no", "remarks", "user.name", "user.email", "user.mobile"],
    { createdAt: -1 }
  );
  const totalPages = Math.ceil(total / limit);
  res.status(StatusCodes.OK).json({
    message: searched ? "Fund Request List with Search" : "Fund Request List",
    status: true,
    data: {
      data: rows,
      limit,
      page,
      total,
      pagination: {
        totalItems: total,
        totalPages,
        currentPage: page,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
        ...pageLinks(page, limit, totalPages),
      },
      base_url: config.baseUrl,
    },
  });
};

const withdrawRequests = async (req, res) => {
  if (!STATUSES.includes(String(req.query.status))) return malformed(res, "Malformed Request");

  const { searched, rows, total, page, limit } = await findRequests(
    WithdrawRequest,
    req.query,
    ["user.name", "user.email", "user.mobile", "bank_detail.ac_holder_name", "bank_detail.ac_no", "bank_detail.bank", "bank_detail.ifsc_code"],
    "-createdAt"
  );
  const totalPages = Math.ceil(total / limit);
  res.status(StatusCodes.OK).json({
    message: searched ? "Withdraw Request List (Search)" : "Withdraw Request List",
    status: true,
    data: {
      data: rows,
      totalDocuments: total,
      totalPages,
      currentPage: page,
      ...pageLinks(page, limit, totalPages),
      base_url: config.baseUrl,
    },
  });
};

const depositBonus = (rule, amount) => {
  if (!rule) return 0;
  if (rule.bonus_type === "fixed") return rule.bonus_value;
  if (rule.bonus_type === "percentage") return (amount * rule.bonus_value) / 100;
  return 0;
};

// A player's first approved deposit pays every active commission level up
// their referral chain.
const payDepositCommission = async (player, amount) => {
  const levels = await CommissionLevel.find({ status: true }).sort({ level: 1 });
  let current = player;
  for (const level of levels) {
    if (!current?.referred_by) break;
    const referrer = await User.findOne({ referral_code: current.referred_by });
    if (!referrer) break;
    await wallet.credit(referrer._id, (amount * level.commission) / 100, "fund_commission");
    current = referrer;
  }
};

const settleFundRequest = async (req, res) => {
  const { fundRequestId, status, remarks = "" } = req.body;
  const pending = mongoose.isValidObjectId(fundRequestId) ? await FundRequest.findById(fundRequestId).select("status") : null;
  if (!pending) return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "Fund Request Not Found" });
  if (!["approved", "rejected"].includes(status)) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Fund Request Status Is Not Valid!.." });
  }
  if (pending.status !== "under_process") return res.status(StatusCodes.OK).json({ status: true, message: "Status Is Already Updated" });

  // Claim the request first so two admins (or a double click) can't both
  // settle it and credit the deposit twice.
  const changes = status === "rejected" ? { status, remarks } : { status };
  const claimed = await FundRequest.findOneAndUpdate({ _id: pending._id, status: "under_process" }, { $set: changes });
  if (!claimed) return res.status(StatusCodes.OK).json({ status: true, message: "Status Is Already Updated" });

  if (status === "approved") {
    const isFirstDeposit = !(await FundRequest.exists({ user_id: claimed.user_id, status: "approved", _id: { $ne: claimed._id } }));
    await wallet.credit(claimed.user_id, claimed.amount, "fund_request");

    const rule = await FundBonusSetting.findOne({
      is_active: true,
      min_amount: { $lte: claimed.amount },
      max_amount: { $gte: claimed.amount },
    }).sort({ min_amount: 1 });
    const bonus = depositBonus(rule, claimed.amount);
    if (bonus > 0) await wallet.credit(claimed.user_id, bonus, "fund_bonus");

    const player = await User.findOne({ _id: claimed.user_id });
    if (player?.referred_by && isFirstDeposit) await payDepositCommission(player, claimed.amount);
  }

  res.status(StatusCodes.OK).json({ status: true, message: "Fund Request Status Updated SuccessFully" });
};

const settleWithdrawRequest = async (req, res) => {
  const { withDrawReqId, status, remark } = req.body;
  if (!["approved", "rejected"].includes(status)) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Invalid status provided." });
  }

  const request = await WithdrawRequest.findById(withDrawReqId);
  if (!request) return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "Withdraw request not found." });

  const changes = { status };
  if (status === "rejected" && typeof remark === "string" && remark) changes.remarks = remark.trim();

  const claimed = await WithdrawRequest.findOneAndUpdate({ _id: request._id, status: "under_process" }, { $set: changes });
  if (!claimed) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Request already processed." });

  if (status === "rejected") await wallet.credit(claimed.user_id, claimed.amount, "withdraw_reject_refund");

  res.status(StatusCodes.OK).json({ status: true, message: "Withdrawal request status updated." });
};

module.exports = { fundRequests, withdrawRequests, settleFundRequest, settleWithdrawRequest };
