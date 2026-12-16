const { StatusCodes } = require("http-status-codes");

const config = require("../../config/env");

const AndarBaharBetting = require("../../models/games/andar-bahar/betting.model");
const ArcadePlay = require("../../models/games/arcade/play.model");
const AviatorBet = require("../../models/games/aviator/bet.model");
const CrashBet = require("../../models/games/crash/bet.model");
const DealBet = require("../../models/games/deal/bet.model");
const GoalRound = require("../../models/games/goal/round.model");
const HiloRound = require("../../models/games/hilo/round.model");
const LinesBet = require("../../models/games/lines/bet.model");
const TableBet = require("../../models/games/table/bet.model");
const CarRouletteBetting = require("../../models/games/car-roulette/betting.model");
const DragonTigerBetting = require("../../models/games/dragon-tiger/betting.model");
const FiveDBetting = require("../../models/games/five-d/betting.model");
const FortuneWheelBetting = require("../../models/games/fortune-wheel/betting.model");
const K3Betting = require("../../models/games/k3/betting.model");
const MinesBet = require("../../models/games/mines/bet.model");
const NumberRouletteBetting = require("../../models/games/number-roulette/betting.model");
const PlinkoBet = require("../../models/games/plinko/bet.model");
const SevenUpDownBetting = require("../../models/games/seven-up-down/betting.model");
const WinGoBetting = require("../../models/games/win-go/betting.model");
const ZooRouletteBetting = require("../../models/games/zoo-roulette/betting.model");
const FundRequest = require("../../models/fund-request.model");
const User = require("../../models/user.model");
const WithdrawRequest = require("../../models/withdraw-request.model");

const sumOf = async (Model, field, match = {}) => {
  const [row] = await Model.aggregate([{ $match: match }, { $group: { _id: null, total: { $sum: field } } }]);
  return row?.total || 0;
};

const amountsByStatus = (Model) =>
  Promise.all(["approved", "rejected", "under_process"].map((status) => sumOf(Model, "$amount", { status })));

// Daily stakes vs. payouts per game. Round games other than Win Go take
// their platform fee from the stake and record the stake without it, so it
// is added back: `totalBetAmount` is what players actually bet. (Win Go
// takes its fee from winnings, already left out of what it paid.)
const STAKE_WITH_FEE = { $add: ["$bet_amount", { $ifNull: ["$platform_service_amt", 0] }] };
const round = (Model) => ({ Model, betField: STAKE_WITH_FEE });
const GRAPH_SOURCES = {
  colorGame: { Model: WinGoBetting },
  k3: round(K3Betting),
  fiveD: round(FiveDBetting),
  car_roulette: round(CarRouletteBetting),
  zooRoulette: round(ZooRouletteBetting),
  DragonTiger: round(DragonTigerBetting),
  fortuneWheel: round(FortuneWheelBetting),
  rouletteGame: round(NumberRouletteBetting),
  "andar-bhar": round(AndarBaharBetting),
  sevenUpAndDown: round(SevenUpDownBetting),
  aviator: {
    Model: AviatorBet,
    betField: "$bettingAmount",
    winField: { $cond: ["$cahsoutBeforeFlewAway", "$winingAmount", 0] },
  },
  // Cash-outs before payouts were recorded count as 0 paid.
  mines: { Model: MinesBet, winField: { $ifNull: ["$payout", 0] } },
  plinko: {
    Model: PlinkoBet,
    winField: { $ifNull: ["$payout", { $cond: ["$is_win", { $multiply: ["$bet_amount", "$multiple_percentage"] }, 0] }] },
  },
  // The newer games: stake `amount`, paid `payout`, settled bets only.
  crashGames: { Model: CrashBet, betField: "$amount", winField: "$payout", match: { status: { $in: ["won", "lost"] } } },
  cardTables: { Model: TableBet, betField: "$amount", winField: "$payout", match: { status: { $in: ["won", "push", "half", "lost"] } } },
  lines: { Model: LinesBet, betField: "$amount", winField: "$payout" },
  hilo: { Model: HiloRound, betField: "$amount", winField: "$payout", match: { status: { $in: ["lost", "collected"] } } },
  bankersDeal: { Model: DealBet, betField: "$amount", winField: "$payout", match: { status: { $in: ["dealt", "settled"] } } },
  goal: { Model: GoalRound, betField: "$amount", winField: "$payout", match: { status: { $in: ["lost", "collected"] } } },
  arcade: { Model: ArcadePlay, betField: "$amount", winField: "$payout", match: { status: { $ne: "active" } } },
};
// `all` adds every game together, day by day.
const ALL = "all";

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

// Stakes per game from every source (the same ones as the profit graph):
// sources with a `game` field are split by it, the rest named once.
const stakesByGame = async (match = {}) => {
  const rows = await Promise.all(
    Object.entries(GRAPH_SOURCES).map(async ([key, { Model, betField = "$bet_amount", match: own = {} }]) => {
      const split = Boolean(Model.schema.path("game"));
      const groups = await Model.aggregate([{ $match: { ...own, ...match } }, { $group: { _id: split ? "$game" : null, total: { $sum: betField } } }]);
      return groups.map((g) => ({ key: split ? g._id : key, total: g.total || 0 }));
    }),
  );
  const totals = new Map();
  for (const { key, total } of rows.flat()) totals.set(key, (totals.get(key) ?? 0) + total);
  return totals;
};
const round2 = (value) => Math.round(value * 100) / 100;
// Names for the sources that aren't split by game.
const SOURCE_NAMES = {
  colorGame: "Win Go",
  k3: "K3",
  fiveD: "5D",
  car_roulette: "Car Roulette",
  zooRoulette: "Zoo Roulette",
  DragonTiger: "Dragon Tiger",
  fortuneWheel: "Fortune Wheel",
  rouletteGame: "Number Roulette",
  "andar-bhar": "Andar Bahar",
  sevenUpAndDown: "7 Up Down",
  aviator: "Aviator",
  mines: "Mines (classic)",
  plinko: "Plinko",
  lines: "Lines",
  hilo: "Crash Hi-Lo",
  bankersDeal: "Banker's Deal",
  goal: "Goal",
};

const dashboard = async (req, res) => {
  const today = { createdAt: { $gte: startOfToday() } };
  const [
    totalUsers,
    [fundApproved, fundRejected, fundPending],
    [withdrawApproved, withdrawRejected, withdrawPending],
    color,
    dragonTiger,
    aviator,
    andarBahar,
    carRoulette,
    allTime,
    todays,
  ] = await Promise.all([
    User.countDocuments({ is_active: true, isVerified: true }),
    amountsByStatus(FundRequest),
    amountsByStatus(WithdrawRequest),
    sumOf(WinGoBetting, "$bet_amount"),
    sumOf(DragonTigerBetting, "$bet_amount"),
    sumOf(AviatorBet, "$bettingAmount"),
    sumOf(AndarBaharBetting, "$bet_amount"),
    sumOf(CarRouletteBetting, "$bet_amount"),
    stakesByGame(),
    stakesByGame(today),
  ]);

  const { gameName } = require("../../services/bets.service");
  const byGame = [...allTime.entries()]
    .filter(([, total]) => total > 0)
    .map(([key, total]) => ({ key, name: SOURCE_NAMES[key] ?? gameName(key), amount: round2(total) }))
    .sort((a, b) => b.amount - a.amount);
  const sum = (map) => round2([...map.values()].reduce((a, b) => a + b, 0));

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
        totalColorBetAmount: color,
        totaldAdnTBetAmount: dragonTiger,
        totalAndarBharBetAmount: andarBahar,
        totalAviatorBettingDetailsAmount: aviator,
        totalCarRoultteBetAmount: carRoulette,
        // Every game.
        totalBetAmount: sum(allTime),
        todayBetAmount: sum(todays),
        byGame,
      },
    },
  });
};


// Days are calendar days in the business's timezone (REPORT_TIMEZONE, default India).
const DAY_MS = 24 * 60 * 60 * 1000;
const dailyTotals = ({ Model, betField = "$bet_amount", winField = "$winning_amt", match = {} }, startDay, endDay) =>
  Model.aggregate([
    // A day either side covers any timezone; the exact days are matched below.
    { $match: { ...match, createdAt: { $gte: new Date(Date.parse(startDay) - DAY_MS), $lte: new Date(Date.parse(endDay) + 2 * DAY_MS) } } },
    { $addFields: { day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: config.reportTimezone } } } },
    { $match: { day: { $gte: startDay, $lte: endDay } } },
    { $group: { _id: "$day", totalBetAmount: { $sum: betField }, totalWinningAmount: { $sum: winField } } },
  ]);

const profitLoss = async (req, res) => {
  const { gameName, startDate, endDate } = req.query;
  if (gameName !== ALL && !(gameName in GRAPH_SOURCES)) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Invalid Game Name" });
  if (!startDate || !endDate) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Start Date and End Date are required" });
  }

  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const startDay = String(startDate).slice(0, 10);
  const endDay = String(endDate).slice(0, 10);
  if (!DAY.test(startDay) || !DAY.test(endDay) || isNaN(Date.parse(startDay)) || isNaN(Date.parse(endDay)) || startDay > endDay) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Dates must be YYYY-MM-DD, start not after end" });
  }

  const sources = gameName === ALL ? Object.values(GRAPH_SOURCES) : [GRAPH_SOURCES[gameName]];
  const byDay = new Map();
  for (const rows of await Promise.all(sources.map((source) => dailyTotals(source, startDay, endDay)))) {
    for (const row of rows) {
      const day = byDay.get(row._id) ?? { _id: row._id, totalBetAmount: 0, totalWinningAmount: 0 };
      day.totalBetAmount += row.totalBetAmount;
      day.totalWinningAmount += row.totalWinningAmount;
      byDay.set(row._id, day);
    }
  }
  const round2 = (value) => Math.round(value * 100) / 100;
  const data = [...byDay.values()]
    .sort((a, b) => a._id.localeCompare(b._id))
    .map((day) => ({
      _id: day._id,
      totalBetAmount: round2(day.totalBetAmount),
      totalWinningAmount: round2(day.totalWinningAmount),
      totalProfit: round2(day.totalBetAmount - day.totalWinningAmount),
    }));
  res.status(StatusCodes.OK).json({ status: true, message: "Profit/Loss data fetched successfully", data });
};

module.exports = { dashboard, profitLoss };
