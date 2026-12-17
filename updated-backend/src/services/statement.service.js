const mongoose = require("mongoose");

const BetVoid = require("../models/bet-void.model");
const User = require("../models/user.model");
const WalletTransaction = require("../models/wallet-transaction.model");
const { KINDS: BET_KINDS, allGames, gameName, loadBet, parseRef } = require("./bets.service");
const { round2 } = require("./wallet.service");

// A player's statement: every wallet entry with its game, a plain label,
// debit or credit, the balance after it, and whether its bet was voided.
const LABELS = {
  bet_amount: "Bet",
  winning_amount: "Win",
  bet_refund: "Bet refund",
  game_refund: "Game refund",
  bet_void: "Bet voided",
  fund_request: "Deposit",
  upi_payment: "Deposit (UPI)",
  withdraw_request: "Withdrawal",
  withdraw_reject_refund: "Withdrawal returned",
  referal: "Referral bonus",
  fund_bonus: "Deposit bonus",
  bonus: "Bonus",
  bet_commission: "Bet commission",
  fund_commission: "Deposit commission",
  winning_commission: "Win commission",
  direct_credit: "Credit by admin",
  direct_debit: "Debit by admin",
  purchase_chip: "Chips bought",
  sell_chip: "Chips sold",
  loss_amount: "Loss",
};
const BET_TYPES = ["bet_amount", "winning_amount", "bet_refund", "game_refund", "bet_void"];

const money = (value) => `₹${Number(value).toFixed(2)}`;

/** The id players and admins quote for a bet (its document id; unique across games). */
const referenceOf = (bet) => parseRef(bet)?.id ?? null;

/**
 * One plain sentence per entry, e.g.
 * "₹73.00 debited for voiding Aviator game bet with reference id 6a5f…".
 */
const describe = ({ type, amount, credit, game, reference, forfeit = false }) => {
  const sum = money(amount);
  const way = credit ? "credited" : "debited";
  const name = game ? `${game} ` : "";
  const ref = reference ? ` with reference id ${reference}` : "";
  switch (type) {
    case "bet_amount":
      return `${sum} debited for ${name}game bet${ref}`;
    case "winning_amount":
      return `${sum} credited as winnings on ${name}game bet${ref}`;
    case "bet_refund":
      return `${sum} credited as refund of ${name}game bet${ref}`;
    case "game_refund":
      return `${sum} credited as refund of ${name}game bet${ref} (game switched off)`;
    case "bet_void":
      return `${sum} ${way} for voiding ${name}game bet${ref}${forfeit ? " (stake and winnings forfeited)" : ""}`;
    default:
      return `${sum} ${way} for ${(LABELS[type] ?? type).toLowerCase()}${game ? ` (${game})` : ""}`;
  }
};

// What each filter shows.
const KINDS = {
  all: {},
  bets: { transaction_type: { $in: BET_TYPES } },
  debits: { amount_type: "dr" },
  credits: { amount_type: "cr" },
  voids: { transaction_type: "bet_void" },
  money: { transaction_type: { $nin: BET_TYPES } },
};

const dateOf = (value, endOfDay) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return null;
  const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}+05:30`);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** Every stored form of a bet reference id ("<model>:<id>" for each kind of bet). */
const refsForId = (id) => (/^[0-9a-f]{24}$/i.test(String(id ?? "").trim()) ? Object.keys(BET_KINDS).map((kind) => `${kind}:${String(id).trim().toLowerCase()}`) : null);

/**
 * `{ rows, total, page, limit, totals: { debit, credit } }` for `userId`.
 * Options: page, limit (max 100), kind (see KINDS), game (key), from/to
 * (YYYY-MM-DD, IST), ref (a bet's reference id).
 */
const statementOf = async (userId, { page = 1, limit = 20, kind = "all", game, from, to, ref } = {}) => {
  const size = Math.min(100, Math.max(1, Number(limit) || 20));
  const current = Math.max(1, Number(page) || 1);
  const query = { user_id: new mongoose.Types.ObjectId(String(userId)), ...(KINDS[kind] ?? {}) };
  if (game && /^[\w-]{1,40}$/.test(String(game))) query.game = String(game);
  const start = dateOf(from, false);
  const end = dateOf(to, true);
  if (start || end) query.createdAt = { ...(start ? { $gte: start } : {}), ...(end ? { $lte: end } : {}) };
  if (ref) query.bet = { $in: refsForId(ref) ?? ["-"] };

  const [total, entries, [sums]] = await Promise.all([
    WalletTransaction.countDocuments(query),
    WalletTransaction.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip((current - 1) * size)
      .limit(size)
      .select("amount amount_type wallet_type balance_after transaction_type game bet note createdAt")
      .lean(),
    WalletTransaction.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          debit: { $sum: { $cond: [{ $eq: ["$amount_type", "dr"] }, "$amount", 0] } },
          credit: { $sum: { $cond: [{ $eq: ["$amount_type", "cr"] }, "$amount", 0] } },
        },
      },
    ]),
  ]);

  const betRefs = [...new Set(entries.map((e) => e.bet).filter(Boolean))];
  const voids = betRefs.length ? await BetVoid.find({ bet: { $in: betRefs } }).select("bet reason mode createdAt").lean() : [];
  const voidOf = new Map(voids.map((v) => [v.bet, v]));

  const rows = entries.map((e) => {
    const amount = round2(e.amount);
    const voided = e.bet ? voidOf.get(e.bet) : null;
    const reference = referenceOf(e.bet);
    const name = gameName(e.game);
    return {
      reference,
      description: describe({ type: e.transaction_type, amount, credit: e.amount_type === "cr", game: name, reference, forfeit: voided?.mode === "forfeit" }),
      _id: e._id,
      time: e.createdAt,
      type: e.transaction_type,
      // Shown as the entry's type: money out or money in.
      direction: e.amount_type === "cr" ? "Credit" : "Debit",
      label: LABELS[e.transaction_type] ?? e.transaction_type,
      game: e.game || "",
      game_name: name,
      wallet: e.wallet_type ?? "main",
      debit: e.amount_type === "dr" ? amount : 0,
      credit: e.amount_type === "cr" ? amount : 0,
      balance_after: round2(e.balance_after),
      note: e.note || "",
      bet: e.bet || null,
      voided: voided ? { at: voided.createdAt, reason: voided.reason, mode: voided.mode ?? "refund" } : null,
    };
  });

  return { rows, total, page: current, limit: size, totals: { debit: round2(sums?.debit ?? 0), credit: round2(sums?.credit ?? 0) } };
};

/** Every game, for the statement's game filter; `played` marks the ones this player has entries for. */
const gamesOf = async (userId) => {
  const keys = await WalletTransaction.distinct("game", { user_id: new mongoose.Types.ObjectId(String(userId)), game: { $nin: ["", null] } });
  const played = new Set(keys);
  return allGames(keys).map(({ key, name }) => ({ key, name, played: played.has(key) }));
};

/**
 * Every bet across players (newest first), one row each, for the admin's
 * "Bets & voids" page: `{ rows, total, page, limit }`.
 * Filters: ref (reference id), game (key), player (mobile, name or id),
 * from/to (YYYY-MM-DD, IST; the last 7 days when no ref or player is given),
 * status ("voided" | "active": not voided).
 */
const betsOf = async ({ page = 1, limit = 20, ref, game, player, from, to, status } = {}) => {
  const size = Math.min(100, Math.max(1, Number(limit) || 20));
  const current = Math.max(1, Number(page) || 1);
  const match = { bet: { $ne: null } };
  if (ref) match.bet = { $in: refsForId(ref) ?? ["-"] };
  if (game && /^[\w-]{1,40}$/.test(String(game))) match.game = String(game);
  if (player) {
    const text = String(player).trim();
    const users = mongoose.isValidObjectId(text)
      ? [{ _id: new mongoose.Types.ObjectId(text) }]
      : await User.find({ $or: [{ mobile: text }, { name: new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i") }] })
          .select("_id")
          .limit(50)
          .lean();
    match.user_id = { $in: users.map((u) => u._id) };
  }
  const start = dateOf(from, false) ?? (ref || player ? null : new Date(Date.now() - 7 * 24 * 3600 * 1000));
  const end = dateOf(to, true);
  if (start || end) match.createdAt = { ...(start ? { $gte: start } : {}), ...(end ? { $lte: end } : {}) };
  if (status === "voided" || status === "active") {
    const voided = await BetVoid.find(match.user_id ? { user: match.user_id } : {}).select("bet").lean();
    const refs = voided.map((v) => v.bet);
    const wanted = match.bet.$in; // a reference id search narrows it further
    if (status === "voided") match.bet = { $in: wanted ? refs.filter((r) => wanted.includes(r)) : refs };
    else match.bet = { $nin: [...refs, null], ...(wanted ? { $in: wanted } : {}) };
  }

  const amountIf = (cond) => ({ $sum: { $cond: [cond, "$amount", 0] } });
  const notVoid = { $ne: ["$transaction_type", "bet_void"] };
  const [result] = await WalletTransaction.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$bet",
        user: { $first: "$user_id" },
        game: { $first: "$game" },
        placed: { $min: "$createdAt" },
        staked: amountIf({ $and: [notVoid, { $eq: ["$amount_type", "dr"] }] }),
        returned: amountIf({ $and: [notVoid, { $eq: ["$amount_type", "cr"] }] }),
      },
    },
    { $sort: { placed: -1, _id: -1 } },
    { $facet: { rows: [{ $skip: (current - 1) * size }, { $limit: size }], total: [{ $count: "n" }] } },
  ]);
  const groups = result?.rows ?? [];
  const [users, voids, docs] = await Promise.all([
    User.find({ _id: { $in: groups.map((g) => g.user) } }).select("name mobile").lean(),
    BetVoid.find({ bet: { $in: groups.map((g) => g._id) } }).populate("admin", "name").lean(),
    Promise.all(groups.map((g) => loadBet(g._id).catch(() => null))),
  ]);
  const userOf = new Map(users.map((u) => [String(u._id), u]));
  const voidOf = new Map(voids.map((v) => [v.bet, v]));
  const rows = groups.map((g, i) => {
    const staked = round2(g.staked);
    const returned = round2(g.returned);
    const v = voidOf.get(g._id);
    const open = docs[i]?.doc?.status === "active";
    return {
      bet: g._id,
      reference: referenceOf(g._id),
      time: g.placed,
      player: { _id: g.user, name: userOf.get(String(g.user))?.name ?? null, mobile: userOf.get(String(g.user))?.mobile ?? null },
      game: g.game,
      game_name: gameName(g.game),
      staked,
      returned,
      result: v ? "voided" : open ? "in_play" : returned > staked ? "won" : returned > 0 ? "returned" : "no_win",
      voided: v ? { at: v.createdAt, reason: v.reason, mode: v.mode ?? "refund", by: v.admin?.name ?? null, adjustment: v.adjustment } : null,
    };
  });
  return { rows, total: result?.total?.[0]?.n ?? 0, page: current, limit: size };
};

module.exports = { betsOf, statementOf, gamesOf, describe, referenceOf, refsForId, LABELS, KINDS };
