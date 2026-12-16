const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const { addNumericFilters, createdAtRange, pagination } = require("../../../core/list-query");

// Player and round fields kept out of bet history rows.
const HIDDEN_FIELDS = [
  "user.otp",
  "user.otp_expire",
  "user.role",
  "user.verificationToken",
  "user.isVerified",
  "user.aadhar_no",
  "user.aadhar_image",
  "user.image",
  "user.password",
  "user.passwordToken",
  "user.passwordTokenExpirationDate",
  "user.referral_code",
  "user.referred_by",
  "user.createdAt",
  "user.updatedAt",
  "user.__v",
  "user.verified",
  "room.updatedAt",
  "room.__v",
  "option._id",
  "option.__v",
  "option.createdAt",
  "option.updatedAt",
];

/**
 * Bets joined with their player, round and option:
 * `{ _id, user, room, option, bet_amount, platform_service_amt, winning_amt, createdAt }`.
 */
const betRowsPipeline = ({ rooms, options, roomMatch, extraFields }) => [
  { $lookup: { from: "users", localField: "user_id", foreignField: "_id", as: "userDetail" } },
  { $lookup: { from: rooms, localField: "room_id", foreignField: "_id", as: "roomDetail" } },
  ...(roomMatch ? [{ $match: roomMatch }] : []),
  ...(options ? [{ $lookup: { from: options, localField: "choose_option_id", foreignField: "id", as: "choose_option_detail" } }] : []),
  {
    $project: {
      _id: 1,
      user: { $arrayElemAt: ["$userDetail", 0] },
      room: { $arrayElemAt: ["$roomDetail", 0] },
      ...(options ? { option: { $arrayElemAt: ["$choose_option_detail", 0] } } : {}),
      bet_amount: 1,
      platform_service_amt: 1,
      winning_amt: 1,
      createdAt: 1,
      ...extraFields,
    },
  },
  { $unset: HIDDEN_FIELDS.filter((field) => options || !field.startsWith("option.")) },
];

const NUMERIC_FIELDS = ["winning_amt", "platform_service_amt", "bet_amount"];

const historyFilter = (userId, query, numericFields, optionField = "option.id") => {
  const filter = { "user._id": new mongoose.Types.ObjectId(userId) };
  if (query.option) filter[optionField] = Number(query.option);
  if (query.room) filter["room.room_id"] = Number(query.room);
  const createdAt = createdAtRange(query);
  if (createdAt) filter.createdAt = createdAt;
  return addNumericFilters(filter, query.numericFilters, numericFields);
};

/**
 * GET my-games: the player's bets, newest first by default.
 *
 * config: Betting, rooms, options (collection names), optional
 * roomMatch(req), numericFields, extraFields (bet fields to include),
 * optionField (what ?option= matches) and `paged` for the response variant
 * that also reports totals.
 */
const myBets = (config) => async (req, res) => {
  const pipeline = [
    ...betRowsPipeline({ rooms: config.rooms, options: config.options, roomMatch: config.roomMatch?.(req), extraFields: config.extraFields }),
    { $match: historyFilter(req.user.userId, req.query, config.numericFields ?? NUMERIC_FIELDS, config.optionField) },
  ];
  const { page, limit, skip } = pagination(req.query);

  let query = config.Betting.aggregate(pipeline).sort(req.query.sort ? req.query.sort.split(",").join(" ") : "-createdAt");
  if (req.query.fields) query = query.project(req.query.fields.split(",").join(" "));
  const rows = await query.skip(skip).limit(limit);

  if (!config.paged) {
    return res.status(StatusCodes.OK).json({ message: "Game List", status: true, data: { data: rows, nbHits: rows.length } });
  }

  const [count] = await config.Betting.aggregate([...pipeline, { $count: "total" }]);
  const totalDocuments = count?.total ?? 0;
  const totalPages = Math.ceil(totalDocuments / limit);
  res.status(StatusCodes.OK).json({
    message: "Game List",
    status: true,
    data: {
      data: rows,
      nbHits: rows.length,
      totalDocuments,
      totalPages,
      currentPage: page,
      nextPage: page < totalPages,
      prevPage: page > 1,
    },
  });
};

// GET game/:id: one of the player's bets.
const myBetDetail = (config) => async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(StatusCodes.OK).json({ message: "Game Bet Detail", status: true, data: {} });
  }
  const [row] = await config.Betting.aggregate([
    ...betRowsPipeline({ rooms: config.rooms, options: config.options, extraFields: config.extraFields }),
    { $match: { "user._id": new mongoose.Types.ObjectId(req.user.userId), _id: new mongoose.Types.ObjectId(req.params.id) } },
  ]);
  res.status(StatusCodes.OK).json({ message: "Game Bet Detail", status: true, data: row ?? {} });
};

// A player's winning bets, paged in memory as before.
const winningBets = ({ Betting, projection, missingUserMessage = "Inedequate Information. Provide User-Id." }) => async (req, res) => {
  const { userId } = req.user;
  if (!userId) return res.status(StatusCodes.BAD_REQUEST).json({ message: missingUserMessage, status: false });

  const pageSize = Number(req.query.limit) || 10;
  const pageNumber = Number(req.query.page) || 1;
  const startIndex = (pageNumber - 1) * pageSize;
  const endIndex = startIndex + pageSize;

  const bets = await Betting.find({ user_id: new mongoose.Types.ObjectId(userId), winning_amt: { $gt: 0 } }, projection).sort({ createdAt: -1 });
  res.status(StatusCodes.OK).json({
    message: "Winning History Details",
    status: true,
    totalRecords: bets.length,
    totalPage: Math.ceil(bets.length / pageSize),
    pageSize,
    currentPage: pageNumber,
    range: `(${startIndex} - ${endIndex})`,
    bettingDetails: bets.slice(startIndex, endIndex),
  });
};

// Last ten rounds with their winners.
const recentRounds = (Room) => async (req, res) => {
  const data = await Room.find({}).sort({ createdAt: -1 }).limit(10).select("room_id winner_option createdAt");
  res.status(StatusCodes.OK).json({ status: true, data });
};

/**
 * A round plus the player's totals on it:
 * `{ ...round, totalWinningAmount, totalBetAmount, is_play, is_win }`.
 */
const roundWithPlayerTotals = async ({ Room, bettings, roomId, userId, project }) => {
  const [row] = await Room.aggregate([
    { $match: { room_id: Number(roomId) } },
    {
      $lookup: {
        from: bettings,
        let: { roomId: "$_id" },
        pipeline: [
          { $match: { $expr: { $and: [{ $eq: ["$room_id", "$$roomId"] }, { $eq: ["$user_id", new mongoose.Types.ObjectId(userId)] }] } } },
          { $group: { _id: null, totalWinningAmount: { $sum: "$winning_amt" }, totalBetAmount: { $sum: "$bet_amount" }, count: { $sum: 1 } } },
        ],
        as: "bettings",
      },
    },
    { $unwind: { path: "$bettings", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        ...project,
        totalWinningAmount: { $ifNull: ["$bettings.totalWinningAmount", 0] },
        totalBetAmount: { $ifNull: ["$bettings.totalBetAmount", 0] },
        is_play: { $gt: [{ $ifNull: ["$bettings.count", 0] }, 0] },
        is_win: { $gt: [{ $ifNull: ["$bettings.totalWinningAmount", 0] }, { $ifNull: ["$bettings.totalBetAmount", 0] }] },
      },
    },
  ]);
  return row;
};

/**
 * `{ room_details, total_winning_amount }` for one round: the round and what
 * the player won on it.
 */
const roundWinnings = async ({ Room, bettings, match, userId }) => {
  const [row] = await Room.aggregate([
    { $match: match },
    { $lookup: { from: bettings, localField: "_id", foreignField: "room_id", as: "betdetails" } },
    {
      $addFields: {
        user_betdetails: {
          $filter: { input: "$betdetails", as: "bet", cond: { $eq: ["$$bet.user_id", new mongoose.Types.ObjectId(userId)] } },
        },
      },
    },
    {
      $group: {
        _id: "$_id",
        room_details: { $first: "$$ROOT" },
        total_winning_amount: { $sum: { $sum: "$user_betdetails.winning_amt" } },
      },
    },
    { $project: { "room_details.betdetails": 0, "room_details.user_betdetails": 0 } },
  ]);
  return row;
};

// A round with its winning option's details (`optionDetails`).
const roundWithWinnerOption = ({ Room, options, match }) =>
  Room.aggregate([
    { $match: match },
    { $lookup: { from: options, localField: "winner_option", foreignField: "id", as: "optionDetails" } },
    { $unset: ["_id", "__v", "optionDetails.__v", "optionDetails._id"] },
  ]);

module.exports = {
  betRowsPipeline,
  myBets,
  myBetDetail,
  winningBets,
  recentRounds,
  roundWithPlayerTotals,
  roundWinnings,
  roundWithWinnerOption,
};
