const { StatusCodes } = require("http-status-codes");

const config = require("../../config/env");
const FundRequest = require("../../models/fund-request.model");
const User = require("../../models/user.model");
const WalletTransaction = require("../../models/wallet-transaction.model");
const WithdrawRequest = require("../../models/withdraw-request.model");
const { allGames, gameName } = require("../../services/bets.service");
const { GAME_TYPES, add, blank, finish, within } = require("../../services/platform-report.service");

// The dashboard's numbers. Bets, winnings and profit come from the wallet ledger, where every
// game (and sports) writes the same kinds of entries, so a new game is in the reports by itself
// and the figures agree with commissions and the provider's billing (platform-report.service.js).

const sumOf = async (Model, field, match = {}) => {
  const [row] = await Model.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: field } } }]);
  return row?.total || 0;
};

const amountsByStatus = (Model) =>
  Promise.all(["approved", "rejected", "under_process"].map((status) => sumOf(Model, "$amount", { status })));

// Midnight today in the business's timezone (REPORT_TIMEZONE, default India).
const startOfToday = () => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: config.reportTimezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value]),
  );
  const local = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const offset = local - Math.floor(Date.now() / 1000) * 1000; // the zone's offset from UTC now
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day) - offset);
};

const round2 = (value) => Math.round(value * 100) / 100;

/** What was bet on each game (stakes less refunds), all time and since `today`: Map key → { total, today }. */
const stakesByGame = async (today) => {
  const groups = await WalletTransaction.aggregate([
    { $match: { transaction_type: { $in: GAME_TYPES } } },
    { $group: { _id: { game: "$game", type: "$transaction_type", way: "$amount_type", today: { $gte: ["$createdAt", today] } }, amount: { $sum: "$amount" } } },
  ]);
  const games = new Map();
  for (const { _id, amount } of groups) {
    const key = _id.game || "other";
    if (!games.has(key)) games.set(key, { total: blank(), today: blank() });
    const row = games.get(key);
    add(row.total, _id.type, _id.way, amount, 0);
    if (_id.today) add(row.today, _id.type, _id.way, amount, 0);
  }
  return new Map([...games].map(([key, row]) => [key, { total: finish(row.total).turnover, today: finish(row.today).turnover }]));
};

const dashboard = async (req, res) => {
  const [totalUsers, [fundApproved, fundRejected, fundPending], [withdrawApproved, withdrawRejected, withdrawPending], stakes] = await Promise.all([
    User.countDocuments({ is_active: true, isVerified: true }),
    amountsByStatus(FundRequest),
    amountsByStatus(WithdrawRequest),
    stakesByGame(startOfToday()),
  ]);

  const byGame = [...stakes.entries()]
    .filter(([, { total }]) => total > 0)
    .map(([key, { total }]) => ({ key, name: key === "other" ? "Other / older games" : gameName(key), amount: total }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
  const sum = (field) => round2([...stakes.values()].reduce((total, row) => total + row[field], 0));
  const staked = (key) => stakes.get(key)?.total ?? 0;

  res.status(StatusCodes.OK).json({
    status: true,
    DashboardData: {
      userData: { totalUsers },
      fundRequestData: {
        ApprovefundRequestAmount: fundApproved,
        rejectfundRequestAmount: fundRejected,
        underProcessfundRequestAmount: fundPending,
        approveWithdrawalAmount: withdrawApproved,
        rejectWithdrawalAmount: withdrawRejected,
        underProcessWithdrawalAmount: withdrawPending,
      },
      Betting_Data: {
        // The legacy per-game fields (kept for older clients).
        totalColorBetAmount: staked("win-go"),
        totaldAdnTBetAmount: staked("dragon-tiger"),
        totalAndarBharBetAmount: staked("andar-bahar"),
        totalAviatorBettingDetailsAmount: staked("aviator"),
        totalCarRoultteBetAmount: staked("car-roulette"),
        // Every game.
        totalBetAmount: sum("total"),
        todayBetAmount: sum("today"),
        byGame,
      },
    },
  });
};

// `all` adds every game together, day by day.
const ALL = "all";
// Names older admin apps ask with (one game, or a family of games).
const familyOf = {
  colorGame: () => ["win-go"],
  fiveD: () => ["five-d"],
  car_roulette: () => ["car-roulette"],
  zooRoulette: () => ["zoo-roulette"],
  DragonTiger: () => ["dragon-tiger"],
  fortuneWheel: () => ["fortune-wheel"],
  rouletteGame: () => ["roulette"],
  "andar-bhar": () => ["andar-bahar"],
  sevenUpAndDown: () => ["seven-up-down"],
  bankersDeal: () => ["bankersdeal"],
  crashGames: () => Object.keys(require("../games/crash/crash.games").CRASH_GAMES),
  cardTables: () => Object.keys(require("../games/table/table.games").TABLE_GAMES),
  arcade: () => Object.keys(require("../games/arcade/arcade.games").ARCADE_GAMES),
};

/** Every game the report can be read for, with any older ones that have entries. */
const reportGames = async () => allGames((await WalletTransaction.distinct("game", { transaction_type: { $in: GAME_TYPES } })).filter(Boolean));

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Bets, winnings and profit per day (the business's calendar days, REPORT_TIMEZONE) of one game
 * (`gameName`: its key, or "all"), and every game there is to pick from (`games`).
 */
const profitLoss = async (req, res) => {
  const { gameName: wanted, startDate, endDate } = req.query;
  const games = await reportGames();
  const keys = wanted === ALL ? null : games.some((g) => g.key === wanted) ? [wanted] : Object.hasOwn(familyOf, wanted) ? familyOf[wanted]() : [];
  if (keys && !keys.length) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Invalid Game Name" });
  if (!startDate || !endDate) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Start Date and End Date are required" });
  }
  const startDay = String(startDate).slice(0, 10);
  const endDay = String(endDate).slice(0, 10);
  if (!DAY.test(startDay) || !DAY.test(endDay) || isNaN(Date.parse(startDay)) || isNaN(Date.parse(endDay)) || startDay > endDay) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Dates must be YYYY-MM-DD, start not after end" });
  }

  const [range, ...byLocalDay] = within("createdAt", startDay, endDay);
  const rows = await WalletTransaction.aggregate([
    { $match: { ...range.$match, transaction_type: { $in: GAME_TYPES }, ...(keys ? { game: { $in: keys } } : {}) } },
    ...byLocalDay,
    { $group: { _id: { day: "$day", type: "$transaction_type", way: "$amount_type" }, amount: { $sum: "$amount" } } },
  ]);
  const days = new Map();
  for (const { _id, amount } of rows) {
    if (!days.has(_id.day)) days.set(_id.day, blank());
    add(days.get(_id.day), _id.type, _id.way, amount, 0);
  }
  const data = [...days.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, row]) => {
      const { turnover, wins, voids, ggr } = finish(row);
      // A voided bet's money back counts as paid to the player.
      return { _id: day, totalBetAmount: turnover, totalWinningAmount: round2(wins + voids), totalProfit: ggr };
    });
  res.status(StatusCodes.OK).json({ status: true, message: "Profit/Loss data fetched successfully", data, games });
};

module.exports = { dashboard, profitLoss };
