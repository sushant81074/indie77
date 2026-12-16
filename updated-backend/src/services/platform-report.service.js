const config = require("../config/env");
const FundRequest = require("../models/fund-request.model");
const User = require("../models/user.model");
const WalletTransaction = require("../models/wallet-transaction.model");
const WithdrawRequest = require("../models/withdraw-request.model");
const { gameName } = require("./bets.service");
const { round2 } = require("./wallet.service");

// The panel's business over a range of days, for the provider's control
// panel: what players staked and won (from the wallet ledger, so every game
// and the sportsbook count the same way), bonuses given, deposits,
// withdrawals, players, and the money players hold right now.
//
//   turnover  stakes less stakes refunded
//   GGR       turnover less winnings paid, less voids returned to players
//   NGR       GGR less bonuses and commissions credited to players

// Game money in the ledger.
const STAKE = ["bet_amount", "purchase_chip", "loss_amount"];
const WIN = ["winning_amount", "sell_chip"];
const REFUND = ["bet_refund", "game_refund"];
const VOID = ["bet_void"];
const GAME_TYPES = [...STAKE, ...WIN, ...REFUND, ...VOID];
// Credits that are a cost to the operator, not winnings.
const BONUS = ["bonus", "fund_bonus", "referal", "bet_commission", "fund_commission", "winning_commission"];
const DEPOSIT = ["fund_request", "upi_payment"];
const ADJUST = ["direct_credit", "direct_debit"];

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Checks a from/to pair of days (YYYY-MM-DD); returns an error message or null. */
const rangeProblem = (from, to) => {
  if (!DAY.test(String(from ?? "")) || !DAY.test(String(to ?? ""))) return "from and to must be days (YYYY-MM-DD).";
  if (isNaN(Date.parse(from)) || isNaN(Date.parse(to)) || from > to) return "from must not be after to.";
  if (Date.parse(to) - Date.parse(from) > 400 * DAY_MS) return "At most 400 days at a time.";
  return null;
};

const dayOf = (field) => ({ $dateToString: { format: "%Y-%m-%d", date: field, timezone: config.reportTimezone } });

// A day either side covers any timezone; the exact days are matched on the local day.
const within = (field, from, to) => [
  { $match: { [field]: { $gte: new Date(Date.parse(from) - DAY_MS), $lt: new Date(Date.parse(to) + 2 * DAY_MS) } } },
  { $addFields: { day: dayOf(`$${field}`) } },
  { $match: { day: { $gte: from, $lte: to } } },
];

const blank = () => ({ stakes: 0, wins: 0, refunds: 0, voids: 0, bonuses: 0, deposits: 0, deposit_count: 0, withdrawals: 0, withdrawal_count: 0, credits_by_admin: 0, debits_by_admin: 0 });

const add = (row, type, way, amount, count) => {
  const value = way === "cr" ? amount : -amount;
  if (STAKE.includes(type)) row.stakes += way === "dr" ? amount : -amount;
  else if (WIN.includes(type)) row.wins += value;
  else if (REFUND.includes(type)) row.refunds += value;
  else if (VOID.includes(type)) row.voids += value;
  else if (BONUS.includes(type)) row.bonuses += value;
  else if (DEPOSIT.includes(type) && way === "cr") {
    row.deposits += amount;
    row.deposit_count += count;
  } else if (type === "direct_credit") row.credits_by_admin += amount;
  else if (type === "direct_debit") row.debits_by_admin += amount;
};

const finish = (row) => {
  const turnover = row.stakes - row.refunds;
  const ggr = turnover - row.wins - row.voids;
  const out = { ...row, turnover, ggr, ngr: ggr - row.bonuses };
  for (const key of Object.keys(out)) if (typeof out[key] === "number" && !key.endsWith("count")) out[key] = round2(out[key]);
  return out;
};

/** The report for `from`..`to` (days in REPORT_TIMEZONE, inclusive). */
const report = async ({ from, to }) => {
  const types = [...GAME_TYPES, ...BONUS, ...DEPOSIT, ...ADJUST];
  const [ledger, withdrawals, players, newPlayers, activeRows, depositorRows, held, pending] = await Promise.all([
    WalletTransaction.aggregate([
      { $match: { transaction_type: { $in: types } } },
      ...within("createdAt", from, to),
      { $group: { _id: { day: "$day", game: "$game", type: "$transaction_type", way: "$amount_type" }, amount: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
    // Paid withdrawals, on the day they were approved.
    WithdrawRequest.aggregate([
      { $match: { status: "approved" } },
      ...within("updatedAt", from, to),
      { $group: { _id: "$day", amount: { $sum: { $ifNull: ["$sension_amount", "$amount"] } }, count: { $sum: 1 } } },
    ]),
    User.countDocuments({ is_deleted: { $ne: true } }),
    User.aggregate([...within("createdAt", from, to), { $group: { _id: "$day", count: { $sum: 1 } } }]),
    WalletTransaction.aggregate([{ $match: { transaction_type: { $in: STAKE }, amount_type: "dr" } }, ...within("createdAt", from, to), { $group: { _id: "$user_id" } }, { $count: "n" }]),
    WalletTransaction.aggregate([{ $match: { transaction_type: { $in: DEPOSIT }, amount_type: "cr" } }, ...within("createdAt", from, to), { $group: { _id: "$user_id" } }, { $count: "n" }]),
    User.aggregate([{ $match: { is_deleted: { $ne: true } } }, { $group: { _id: null, main: { $sum: "$wallet_balance" }, bonus: { $sum: "$bonus_wallet_balance" } } }]),
    Promise.all([
      FundRequest.aggregate([{ $match: { status: "under_process" } }, { $group: { _id: null, amount: { $sum: "$amount" }, count: { $sum: 1 } } }]),
      WithdrawRequest.aggregate([{ $match: { status: "under_process" } }, { $group: { _id: null, amount: { $sum: "$amount" }, count: { $sum: 1 } } }]),
    ]),
  ]);

  const total = blank();
  const days = new Map();
  const games = new Map();
  const dayRow = (day) => days.get(day) ?? days.set(day, { day, ...blank(), new_players: 0 }).get(day);
  for (const { _id, amount, count } of ledger) {
    add(total, _id.type, _id.way, amount, count);
    add(dayRow(_id.day), _id.type, _id.way, amount, count);
    if (GAME_TYPES.includes(_id.type)) {
      const key = _id.game || "other";
      if (!games.has(key)) games.set(key, { game: key, name: key === "other" ? "Other / older games" : gameName(key), ...blank(), bets: 0 });
      const row = games.get(key);
      add(row, _id.type, _id.way, amount, count);
      if (STAKE.includes(_id.type) && _id.way === "dr") row.bets += count;
    }
  }
  for (const { _id, amount, count } of withdrawals) {
    total.withdrawals += amount;
    total.withdrawal_count += count;
    dayRow(_id).withdrawals += amount;
    dayRow(_id).withdrawal_count += count;
  }
  let joined = 0;
  for (const { _id, count } of newPlayers) {
    joined += count;
    dayRow(_id).new_players = count;
  }

  const strip = ({ bonuses, deposits, deposit_count, withdrawals: w, withdrawal_count, credits_by_admin, debits_by_admin, ...rest }) => rest;
  const [fundsPending, withdrawalsPending] = pending;
  return {
    from,
    to,
    timezone: config.reportTimezone,
    currency: "INR",
    totals: { ...finish(total), net_deposits: round2(total.deposits - total.withdrawals) },
    players: { total: players, new: joined, active: activeRows[0]?.n ?? 0, depositors: depositorRows[0]?.n ?? 0 },
    // Right now, not for the range.
    balances: { main: round2(held[0]?.main ?? 0), bonus: round2(held[0]?.bonus ?? 0) },
    pending: {
      deposits: { amount: round2(fundsPending[0]?.amount ?? 0), count: fundsPending[0]?.count ?? 0 },
      withdrawals: { amount: round2(withdrawalsPending[0]?.amount ?? 0), count: withdrawalsPending[0]?.count ?? 0 },
    },
    daily: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)).map((row) => ({ ...finish(row), new_players: row.new_players })),
    games: [...games.values()].map((row) => ({ ...strip(finish(row)), bets: row.bets })).sort((a, b) => b.turnover - a.turnover),
  };
};

module.exports = { report, rangeProblem, within, blank, add, finish, GAME_TYPES, BONUS, DEPOSIT, STAKE };
