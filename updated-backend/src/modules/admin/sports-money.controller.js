const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const { escapeRegex } = require("../../core/http");
const User = require("../../models/user.model");
const WalletTransaction = require("../../models/wallet-transaction.model");

// Sports money: what sports betting moved through players' wallets. Sports has
// no wallet of its own (the sportsbook takes a stake from the main wallet and
// pays wins and refunds back to it), so this reads the wallet ledger's sports
// entries: stakes taken, wins paid, stakes returned. GET /admin/sports/money.
//
//   ?from=&to=      ISO dates (to is exclusive); default the last 30 days
//   ?type=          stake | win | refund
//   ?player=        a player's id, mobile or part of their name
//   ?page=&limit=   newest first, up to 100 a page
//
// Any staff role that reads (not agents) may see it: core/admin-roles.js.

const TYPES = { stake: "bet_amount", win: "winning_amount", refund: "bet_refund" };
const KIND_OF = Object.fromEntries(Object.entries(TYPES).map(([kind, type]) => [type, kind]));
const DAY_MS = 86_400_000;
// The day a figure belongs to, in India time (as the rest of the panel reports).
const IST = "+05:30";

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const dateOr = (value, fallback) => {
  const d = value ? new Date(String(value)) : null;
  return d && !Number.isNaN(d.getTime()) ? d : fallback;
};

/** The players a search names: an id, a mobile number, or part of a name. */
const playersMatching = async (text) => {
  const q = String(text).trim();
  if (!q) return null;
  if (mongoose.isValidObjectId(q)) return [new mongoose.Types.ObjectId(q)];
  const rows = await User.find({ $or: [{ mobile: { $regex: `^${escapeRegex(q.replace(/\D/g, "") || q)}` } }, { name: { $regex: escapeRegex(q), $options: "i" } }] })
    .select("_id")
    .limit(200)
    .lean();
  return rows.map((u) => u._id);
};

const money = async (req, res) => {
  const to = dateOr(req.query.to, new Date(Date.now() + DAY_MS));
  const from = dateOr(req.query.from, new Date(to.getTime() - 31 * DAY_MS));
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const type = TYPES[String(req.query.type ?? "")];

  const match = { game: "sports", createdAt: { $gte: from, $lt: to } };
  const players = req.query.player ? await playersMatching(req.query.player) : null;
  if (players) match.user_id = { $in: players };

  const listMatch = type ? { ...match, transaction_type: type } : match;
  const [rows, total, sums, days] = await Promise.all([
    WalletTransaction.find(listMatch)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate({ path: "user_id", select: "name mobile" })
      .lean(),
    WalletTransaction.countDocuments(listMatch),
    WalletTransaction.aggregate([
      { $match: match },
      { $group: { _id: "$transaction_type", amount: { $sum: "$amount" }, count: { $sum: 1 }, players: { $addToSet: "$user_id" } } },
    ]),
    WalletTransaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: { day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: IST } }, type: "$transaction_type" },
          amount: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const sum = (t) => sums.find((s) => s._id === t) ?? { amount: 0, count: 0, players: [] };
  const stakes = sum("bet_amount");
  const wins = sum("winning_amount");
  const refunds = sum("bet_refund");
  const everyone = new Set([...stakes.players, ...wins.players, ...refunds.players].map(String));

  const byDay = new Map();
  for (const d of days) {
    const kind = KIND_OF[d._id.type];
    if (!kind) continue;
    const row = byDay.get(d._id.day) ?? { day: d._id.day, stakes: 0, wins: 0, refunds: 0, bets: 0 };
    row[`${kind}s`] = r2(row[`${kind}s`] + d.amount);
    if (kind === "stake") row.bets += d.count;
    byDay.set(d._id.day, row);
  }

  res.status(StatusCodes.OK).json({
    status: true,
    data: {
      from: from.toISOString(),
      to: to.toISOString(),
      totals: {
        stakes: r2(stakes.amount),
        stake_count: stakes.count,
        wins: r2(wins.amount),
        win_count: wins.count,
        refunds: r2(refunds.amount),
        refund_count: refunds.count,
        // What the panel kept: stakes taken less everything paid back.
        house: r2(stakes.amount - wins.amount - refunds.amount),
        players: everyone.size,
      },
      days: [...byDay.values()].map((d) => ({ ...d, house: r2(d.stakes - d.wins - d.refunds) })).sort((a, b) => (a.day < b.day ? 1 : -1)),
      rows: rows.map((t) => ({
        id: String(t._id),
        at: t.createdAt,
        kind: KIND_OF[t.transaction_type] ?? t.transaction_type,
        amount: r2(t.amount),
        balance_after: r2(t.balance_after),
        note: t.note ?? "",
        bet: t.bet ?? null,
        player: t.user_id && typeof t.user_id === "object" ? { id: String(t.user_id._id), name: t.user_id.name ?? "", mobile: t.user_id.mobile ?? "" } : { id: String(t.user_id ?? ""), name: "", mobile: "" },
      })),
      page,
      limit,
      total,
    },
  });
};

module.exports = { money };
