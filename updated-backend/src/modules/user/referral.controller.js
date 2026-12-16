const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const WinGoBetting = require("../../models/games/win-go/betting.model");
const FundRequest = require("../../models/fund-request.model");
const User = require("../../models/user.model");
const UserCommission = require("../../models/user-commission.model");

const objectId = (id) => new mongoose.Types.ObjectId(id);
const REFERRAL_DEPTH = 5;

// Players who signed up with this player's referral code.
const referredPlayers = (userIdOf) => async (req, res) => {
  const referData = await User.aggregate([
    { $match: { _id: objectId(userIdOf(req)) } },
    {
      $lookup: {
        from: "users",
        let: { referralCode: "$referral_code" },
        pipeline: [
          { $match: { $expr: { $eq: ["$referred_by", "$$referralCode"] } } },
          { $project: { _id: 0, name: 1, mobile: 1, email: 1 } },
        ],
        as: "referred_users",
      },
    },
    { $project: { _id: 1, name: 1, total_refer_users: { $size: "$referred_users" }, referred_users: 1 } },
  ]);
  res.status(StatusCodes.OK).send({ status: true, message: "Refer Details Fetched SuccessFully!..", referData });
};

// Approved deposits per depositor (or each depositor's first deposit).
const depositLookup = (as, localField, { firstOnly = false } = {}) => ({
  $lookup: {
    from: "fundrequests",
    localField,
    foreignField: "user_id",
    as,
    pipeline: [
      { $match: { status: "approved" } },
      ...(firstOnly
        ? [{ $sort: { createdAt: 1 } }, { $group: { _id: "$user_id", firstDeposit: { $first: "$amount" } } }]
        : [{ $group: { _id: "$user_id", totalAmount: { $sum: "$amount" } } }]),
    ],
  },
});

// Direct referrals vs. the whole downline: sign-ups and deposits.
const teamSummary = (userIdOf) => async (req, res) => {
  const referData = await User.aggregate([
    { $match: { _id: objectId(userIdOf(req)) } },
    {
      $lookup: {
        from: "users",
        localField: "referral_code",
        foreignField: "referred_by",
        as: "direct_subordinates",
        pipeline: [{ $project: { _id: 1, name: 1, email: 1, mobile: 1, referral_code: 1 } }],
      },
    },
    {
      $graphLookup: {
        from: "users",
        startWith: "$direct_subordinates.referral_code",
        connectFromField: "referral_code",
        connectToField: "referred_by",
        maxDepth: REFERRAL_DEPTH,
        depthField: "level",
        as: "team_subordinates",
      },
    },
    depositLookup("direct_deposits", "direct_subordinates._id"),
    depositLookup("team_deposits", "team_subordinates._id"),
    depositLookup("direct_first_deposits", "direct_subordinates._id", { firstOnly: true }),
    depositLookup("team_first_deposits", "team_subordinates._id", { firstOnly: true }),
    {
      $project: {
        _id: 1,
        name: 1,
        email: 1,
        mobile: 1,
        direct_subordinates_count: { $size: "$direct_subordinates" },
        team_subordinates_count: { $size: "$team_subordinates" },
        DirectSubordinatesDepositNumber: { $size: "$direct_deposits" },
        TeamSubordinatesDepositNumber: { $size: "$team_deposits" },
        DirectSubordinatesDepositAmount: { $sum: "$direct_deposits.totalAmount" },
        TeamSubordinatesDepositAmount: { $sum: "$team_deposits.totalAmount" },
        NumberOfDirectSubOrdinateThatHaveDoneFirstDeposit: { $size: "$direct_first_deposits" },
        NumberOfTeamSubOrdinateThatHaveDoneFirstDeposit: { $size: "$team_first_deposits" },
      },
    },
  ]);
  res.status(StatusCodes.OK).send({ status: true, message: "Refer Details Fetched SuccessFully!..", referData });
};

// Unsettled commission for a day range (defaults to yesterday).
const commissionTotal = (userIdOf) => async (req, res) => {
  const userId = userIdOf(req);
  const { fromDate, toDate } = req.query;
  const from = fromDate ? new Date(fromDate) : new Date();
  const to = toDate ? new Date(toDate) : new Date();
  if (!fromDate && !toDate) {
    from.setDate(from.getDate() - 1);
    to.setDate(to.getDate() - 1);
  }
  from.setHours(0, 0, 0, 0);
  to.setHours(23, 59, 59, 999);

  const [totals] = await UserCommission.aggregate([
    { $match: { user_id: objectId(userId), isSettled: false, createdAt: { $gte: from, $lte: to } } },
    { $group: { _id: "$user_id", totalUnsettledAmount: { $sum: "$commission_amount" } } },
  ]);

  res.status(StatusCodes.OK).json({
    status: true,
    data: { userId, fromDate: from.toISOString(), toDate: to.toISOString(), totalUnsettledAmount: totals?.totalUnsettledAmount ?? 0 },
  });
};

const downline = (userId, depthField, extraMatch = {}) => [
  { $match: { _id: objectId(userId), ...extraMatch } },
  {
    $graphLookup: {
      from: "users",
      startWith: "$referral_code",
      connectFromField: "referral_code",
      connectToField: "referred_by",
      maxDepth: REFERRAL_DEPTH,
      depthField,
      as: "referral_team",
    },
  },
];

// Downline betting (Win Go) and commission stats for one day (default yesterday).
const bettingStats = (userIdOf) => async (req, res) => {
  const userId = userIdOf(req);
  const targetDate = req.query.date ? new Date(req.query.date) : new Date();
  if (!req.query.date) targetDate.setDate(targetDate.getDate() - 1);
  const startOfDay = new Date(targetDate);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(targetDate);
  endOfDay.setHours(23, 59, 59, 999);

  const tree = await User.aggregate(downline(userId, "level"));
  if (!tree.length) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "User not found" });

  const team = tree[0].referral_team;
  const teamIds = team.map((member) => member._id);

  const [bets] = await WinGoBetting.aggregate([
    { $match: { user_id: { $in: teamIds }, createdAt: { $gte: startOfDay, $lte: endOfDay } } },
    { $group: { _id: null, totalBetters: { $addToSet: "$user_id" }, totalBetAmount: { $sum: "$bet_amount" }, totalBets: { $sum: 1 } } },
    { $project: { _id: 0, totalBetters: { $size: "$totalBetters" }, totalBetAmount: 1, totalBets: 1 } },
  ]);
  const [commissions] = await UserCommission.aggregate([
    { $match: { user_id: objectId(userId), createdAt: { $gte: startOfDay, $lte: endOfDay } } },
    {
      $group: {
        _id: null,
        totalCommission: { $sum: "$commission_amount" },
        settledCommission: { $sum: { $cond: [{ $eq: ["$isSettled", true] }, "$commission_amount", 0] } },
        unsettledCommission: { $sum: { $cond: [{ $eq: ["$isSettled", false] }, "$commission_amount", 0] } },
      },
    },
    { $project: { _id: 0, totalCommission: 1, settledCommission: 1, unsettledCommission: 1 } },
  ]);

  const levelStats = team.reduce((counts, member) => {
    const key = `level${member.level || 1}Users`;
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {});

  res.status(StatusCodes.OK).json({
    status: true,
    data: {
      date: targetDate.toISOString().split("T")[0],
      userId,
      totalTeamMembers: teamIds.length,
      ...levelStats,
      bettingStats: bets || { totalBetters: 0, totalBetAmount: 0, totalWinningAmount: 0, totalBets: 0, netBetAmount: 0 },
      commissionStats: commissions || { totalCommission: 0, settledCommission: 0, unsettledCommission: 0 },
    },
  });
};

const totalsByUser = (Model, match, field, as) => Model.aggregate([{ $match: match }, { $group: { _id: "$user_id", [as]: { $sum: field } } }]);

// Downline members at one level (1-6) for a UTC day, with their deposits,
// Win Go bets and the commission earned from them.
const referralsByLevel = (userIdOf) => async (req, res) => {
  const userId = userIdOf(req);
  const date = req.query.date || new Date().toISOString().split("T")[0];
  const level = parseInt(req.query.level, 10);
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;

  if (!level || level < 1 || level > 6) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Invalid or missing 'level'. It must be between 1 and 6." });
  }

  const createdAt = { $gte: new Date(`${date}T00:00:00.000Z`), $lte: new Date(`${date}T23:59:59.999Z`) };

  if (!(await User.exists({ _id: objectId(userId), is_deleted: false }))) {
    return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "User not found" });
  }

  const members = await User.aggregate([
    ...downline(userId, "depth", { is_deleted: false }),
    { $project: { referral_team: 1 } },
    { $unwind: "$referral_team" },
    { $replaceRoot: { newRoot: "$referral_team" } },
    { $project: { _id: 1, mobile: 1, name: 1, referral_code: 1, referred_by: 1, depth: 1, createdAt: 1 } },
  ]);

  const atLevel = members.filter((member) => member.depth === level - 1);
  const pageMembers = atLevel.slice((page - 1) * limit, page * limit);
  const pageIds = pageMembers.map((member) => member._id);
  const allIds = atLevel.map((member) => member._id);

  const [deposits, bets, commissions] = await Promise.all([
    totalsByUser(FundRequest, { user_id: { $in: pageIds }, status: "approved", createdAt }, "$amount", "totalDeposit"),
    totalsByUser(WinGoBetting, { user_id: { $in: pageIds }, createdAt }, "$bet_amount", "totalBet"),
    totalsByUser(UserCommission, { user_id: { $in: pageIds }, createdAt }, "$commission_amount", "totalCommission"),
  ]);
  const byUser = (rows) => Object.fromEntries(rows.map((row) => [String(row._id), row]));
  const depositMap = byUser(deposits);
  const betMap = byUser(bets);
  const commissionMap = byUser(commissions);

  const users = pageMembers.map((member) => {
    const uid = String(member._id);
    return {
      uid,
      level,
      name: member.name || "",
      mobile: member.mobile || "",
      depositAmount: depositMap[uid]?.totalDeposit || 0,
      betAmount: betMap[uid]?.totalBet || 0,
      commission: commissionMap[uid]?.totalCommission || 0,
      time: member.createdAt,
    };
  });

  const [[betTotals], [depositTotals], [commissionTotals]] = await Promise.all([
    WinGoBetting.aggregate([
      { $match: { user_id: { $in: allIds }, createdAt } },
      { $group: { _id: null, totalBetAmount: { $sum: "$bet_amount" }, totalBets: { $sum: 1 }, totalBetters: { $addToSet: "$user_id" } } },
      { $project: { totalBetAmount: 1, totalBets: 1, totalBetters: { $size: "$totalBetters" } } },
    ]),
    FundRequest.aggregate([
      { $match: { user_id: { $in: allIds }, status: "approved", createdAt } },
      { $group: { _id: null, totalDeposit: { $sum: "$amount" }, depositCount: { $sum: 1 }, firstDepositors: { $addToSet: "$user_id" } } },
      { $project: { totalDeposit: 1, depositCount: 1, firstDepositors: { $size: "$firstDepositors" } } },
    ]),
    UserCommission.aggregate([
      { $match: { user_id: { $in: allIds }, createdAt } },
      { $group: { _id: null, totalCommission: { $sum: "$commission_amount" } } },
    ]),
  ]);

  res.status(StatusCodes.OK).json({
    status: true,
    level,
    page,
    limit,
    totalUsers: atLevel.length,
    users,
    totals: {
      depositAmount: depositTotals?.totalDeposit || 0,
      depositCount: depositTotals?.depositCount || 0,
      firstDepositors: depositTotals?.firstDepositors || 0,
      betAmount: betTotals?.totalBetAmount || 0,
      totalBets: betTotals?.totalBets || 0,
      totalBetters: betTotals?.totalBetters || 0,
      commission: commissionTotals?.totalCommission || 0,
    },
  });
};

// The same reports serve players (their own downline) and admins (any
// player's, via ?userId=).
const referralReports = (userIdOf) => ({
  referredPlayers: referredPlayers(userIdOf),
  teamSummary: teamSummary(userIdOf),
  commissionTotal: commissionTotal(userIdOf),
  bettingStats: bettingStats(userIdOf),
  referralsByLevel: referralsByLevel(userIdOf),
});

module.exports = { referralReports };
