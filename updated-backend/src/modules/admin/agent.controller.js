const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const config = require("../../config/env");
const site = require("../../core/site");
const { escapeRegex } = require("../../core/http");
const { pagination } = require("../../core/list-query");
const Admin = require("../../models/admin.model");
const FundRequest = require("../../models/fund-request.model");
const User = require("../../models/user.model");
const WalletTransaction = require("../../models/wallet-transaction.model");
const WithdrawRequest = require("../../models/withdraw-request.model");
const { statementOf, gamesOf } = require("../../services/statement.service");
const { createPlayer, Refused } = require("../../services/player-accounts.service");

// An agent's own area of the admin panel (core/admin-roles.js keeps
// /admin/agent/* to agents, and agents to it). Everything here is limited to
// the agent's own players (User.agent): a player who isn't theirs is "not found".

const PLAYER_FIELDS = "name email mobile dial_code wallet_balance bonus_wallet_balance status ban isVerified referral_code createdAt";

const agentId = (req) => new mongoose.Types.ObjectId(req.admin.id);
const notFound = (res) => res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Player not found." });

const playerView = (u) => ({
  id: String(u._id),
  name: u.name ?? null,
  mobile: u.mobile,
  email: u.email ?? null,
  balance: Number(u.wallet_balance ?? 0),
  bonus_balance: Number(u.bonus_wallet_balance ?? 0),
  status: u.status === false ? "banned" : "active",
  ban_reason: u.status === false ? u.ban?.reason ?? null : null,
  verified: Boolean(u.isVerified),
  joined_at: u.createdAt,
});

/** One of this agent's players (lean), or null. */
const ownPlayer = (req, id) => (mongoose.isValidObjectId(id) ? User.findOne({ _id: id, agent: agentId(req), role: "user" }).select(PLAYER_FIELDS).lean() : null);

const sumOf = async (Model, match) => (await Model.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } }]))[0] ?? { total: 0, count: 0 };

/** The agent's code (for sign-up links) and their players, money and play, all-time and this month. */
const summary = async (req, res) => {
  const me = await Admin.findById(req.admin.id).select("name agent_code").lean();
  const signupOpen = await site.signupOpen();
  const ids = (await User.find({ agent: agentId(req) }).select("_id").lean()).map((u) => u._id);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const users = { user_id: { $in: ids } };
  const [players, newThisMonth, balances, deposits, withdrawals, pendingDeposits, pendingWithdrawals, play] = await Promise.all([
    ids.length,
    User.countDocuments({ agent: agentId(req), createdAt: { $gte: monthStart } }),
    User.aggregate([{ $match: { agent: agentId(req) } }, { $group: { _id: null, main: { $sum: "$wallet_balance" }, bonus: { $sum: "$bonus_wallet_balance" }, banned: { $sum: { $cond: [{ $eq: ["$status", false] }, 1, 0] } } } }]),
    sumOf(FundRequest, { ...users, status: "approved" }),
    sumOf(WithdrawRequest, { ...users, status: "approved" }),
    sumOf(FundRequest, { ...users, status: "under_process" }),
    sumOf(WithdrawRequest, { ...users, status: "under_process" }),
    WalletTransaction.aggregate([
      { $match: { ...users, transaction_type: { $in: ["bet_amount", "winning_amount", "bet_refund", "game_refund"] } } },
      { $group: { _id: "$transaction_type", total: { $sum: "$amount" } } },
    ]),
  ]);
  const by = Object.fromEntries(play.map((p) => [p._id, p.total]));
  const stakes = (by.bet_amount ?? 0) - (by.bet_refund ?? 0) - (by.game_refund ?? 0);
  const wins = by.winning_amount ?? 0;
  const round = (n) => Math.round(Number(n || 0) * 100) / 100;
  res.json({
    status: true,
    data: {
      name: me?.name ?? null,
      agent_code: me?.agent_code ?? null,
      // Where a new player signs up with the code filled in (only while the panel's sign-up is open).
      signup_path: signupOpen && me?.agent_code ? `${config.playerAppPath.replace(/\/$/, "")}/#/register?referralCode=${encodeURIComponent(me.agent_code)}` : null,
      players,
      new_this_month: newThisMonth,
      banned: balances[0]?.banned ?? 0,
      balance: round(balances[0]?.main),
      bonus_balance: round(balances[0]?.bonus),
      deposits: { total: round(deposits.total), count: deposits.count, pending: round(pendingDeposits.total), pending_count: pendingDeposits.count },
      withdrawals: { total: round(withdrawals.total), count: withdrawals.count, pending: round(pendingWithdrawals.total), pending_count: pendingWithdrawals.count },
      stakes: round(stakes),
      wins: round(wins),
      ggr: round(stakes - wins),
    },
  });
};

const players = async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const query = { agent: agentId(req), role: "user" };
  if (req.query.status === "banned") query.status = false;
  else if (req.query.status === "active") query.status = { $ne: false };
  const search = String(req.query.search ?? "").trim().slice(0, 60);
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    query.$or = ["name", "email", "mobile"].map((field) => ({ [field]: pattern }));
  }
  const [total, rows] = await Promise.all([User.countDocuments(query), User.find(query).select(PLAYER_FIELDS).sort({ createdAt: -1 }).skip(skip).limit(limit).lean()]);
  res.json({ status: true, total, page, limit, data: rows.map(playerView) });
};

const player = async (req, res) => {
  const u = await ownPlayer(req, req.params.id);
  if (!u) return notFound(res);
  res.json({ status: true, data: playerView(u) });
};

/** The player's statement: bets, wins, deposits, withdrawals (read only). */
const statement = async (req, res) => {
  const u = await ownPlayer(req, req.params.id);
  if (!u) return notFound(res);
  const data = await statementOf(u._id, req.query);
  res.json({ status: true, ...data, games: await gamesOf(u._id) });
};

// Agents don't add players: an owner, admin or manager does (POST /admin/players), and may
// put the player under an agent.
/**
 * POST /admin/agent/players — an agent makes a player ID for themselves: { mobile, password, name?, email? }.
 * The player is always the agent's own (whatever the request says).
 */
const addPlayer = async (req, res) => {
  try {
    const { name, mobile, password, email } = req.body ?? {};
    const user = await createPlayer({ name, mobile, password, email, agent: req.admin.id, added_by: req.admin.id });
    res.status(StatusCodes.CREATED).json({ status: true, message: "Player added.", data: { id: String(user._id), name: user.name, mobile: user.mobile, referral_code: user.referral_code } });
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    res.status(error.status).json({ status: false, message: error.message });
  }
};

module.exports = { summary, players, player, statement, addPlayer };
