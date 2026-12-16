const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const Game = require("../../../models/game.model");
const WinGoBetting = require("../../../models/games/win-go/betting.model");
const WinGoOption = require("../../../models/games/win-go/option.model");
const WinGoRoom = require("../../../models/games/win-go/room.model");
const WinGoRoomCommission = require("../../../models/games/win-go/room-commission.model");
const { placeRoundBet } = require("../shared/round-bet");
const { myBets, myBetDetail, roundWinnings, roundWithWinnerOption, winningBets } = require("../shared/round-history");
const { formattedTimes } = require("../shared/round-room");
const { rounds, declareResults } = require("./win-go.service");

const roomTypeOf = (req) => req.query.room_type || req.query.type;

const room = async (req, res) => {
  const { type } = req.query;
  if (!type) return res.status(StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS).json({ status: false, message: "Unavailable for legal reasons" });
  const round = await rounds.currentRoom(type);
  if (!round) return res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ status: false, message: "Game settings not found" });
  res.status(StatusCodes.OK).json({ message: "Room Detail", data: round, status: true, formattedData: formattedTimes(round) });
};

const options = async (req, res) => {
  const data = await WinGoOption.find({}).sort({ id: 1 }).select("-_id -__v -createdAt -updatedAt");
  res.status(StatusCodes.OK).json({ message: "Options list", data, status: true });
};

// Win Go takes its platform charge from winnings, not from the stake.
const betting = placeRoundBet({
  game: "colorGame",
  Room: WinGoRoom,
  Betting: WinGoBetting,
  RoomCommission: WinGoRoomCommission,
  chargeOnBet: false,
  settingFilter: (body) => ({ game_slug: "color_game", game_type: body.room_type }),
  roomFilter: (body) => ({ room_type: body.room_type }),
  isValidOption: (option) => option >= 1 && option <= 15,
  extraErrors: (body) => (body.room_type ? {} : { room_type: "Room is required." }),
});

const myGames = myBets({
  Betting: WinGoBetting,
  rooms: "colorrooms",
  options: "coloroptions",
  roomMatch: (req) => ({ "roomDetail.room_type": roomTypeOf(req) }),
  numericFields: ["winning_amt", "platform_service_amt", "bet_amount", "choose_option_id"],
  paged: true,
});

const declareResult = async (req, res) => res.status(StatusCodes.OK).json(await declareResults());

// Settled rounds of every type, newest first, with a decorative "price".
const allRoundResults = async (req, res) => {
  const limit = parseInt(req.query.limit, 10) || 10;
  const page = parseInt(req.query.page, 10) || 1;
  const match = { winner_option: { $ne: 0 } };
  const [totalRooms, rooms] = await Promise.all([
    WinGoRoom.countDocuments(match),
    WinGoRoom.aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      { $lookup: { from: "coloroptions", localField: "winner_option", foreignField: "id", as: "winner_option_details" } },
      {
        $project: {
          _id: 1,
          room_id: 1,
          room_start_time: 1,
          room_close_time: 1,
          room_bet_close_time: 1,
          room_status: 1,
          room_type: 1,
          winner_option_details: { $arrayElemAt: ["$winner_option_details", 0] },
          room_period: 1,
          createdAt: 1,
          updatedAt: 1,
          price: { $round: [{ $add: [10000, { $multiply: [90000, { $rand: {} }] }] }, 2] },
        },
      },
    ]),
  ]);
  const totalPages = Math.ceil(totalRooms / limit);
  res.status(StatusCodes.OK).json({
    message: "Game List",
    status: true,
    data: {
      data: rooms,
      nbHits: rooms.length,
      totalPages,
      nextPage: page < totalPages ? `/api/rooms?page=${page + 1}&limit=${limit}` : null,
      previousPage: page > 1 ? `/api/rooms?page=${page - 1}&limit=${limit}` : null,
    },
  });
};

// Settled rounds of one type (the "game history" board).
const gameHistory = async (req, res) => {
  const pageSize = parseInt(req.query.limit, 10) || 10;
  const pageNumber = parseInt(req.query.page, 10) || 1;
  const startIndex = (pageNumber - 1) * pageSize;
  const query = { winner_option: { $ne: 0 }, ...(req.query.room_type ? { room_type: req.query.room_type } : {}) };

  const [totalRecords, rows] = await Promise.all([
    WinGoRoom.countDocuments(query),
    WinGoRoom.find(query, { __v: 0 }).sort({ createdAt: -1 }).skip(startIndex).limit(pageSize).select("room_id room_period winner_option room_type"),
  ]);
  const totalPage = Math.ceil(totalRecords / pageSize);
  res.status(StatusCodes.OK).json({
    message: "Game History Details",
    status: true,
    totalRecords,
    totalPage,
    pageSize,
    prevPage: pageNumber > 1,
    nextPage: pageNumber < totalPage,
    currentPage: pageNumber,
    range: `(${startIndex} - ${startIndex + rows.length - 1})`,
    gameHistoryDetails: rows,
  });
};

// GET winning-detail?room=&room_type=: the settled round and what the player won.
const roundResult = async (req, res) => {
  const roomId = Number(req.query.room);
  const roomType = req.query.room_type;
  if (!roomId || !roomType) {
    return res.status(StatusCodes.BAD_REQUEST).send({ status: false, message: "Room-Id does not exist. Kindly Provide required data." });
  }
  const match = { room_id: roomId, room_type: roomType };
  const row = await roundWinnings({ Room: WinGoRoom, bettings: "colorbettings", match, userId: req.user.userId });
  if (!row) return res.status(StatusCodes.BAD_REQUEST).send({ success: false, message: "Room-Detail are not available." });
  if (!row.room_details.winner_option) {
    return res.status(StatusCodes.UNPROCESSABLE_ENTITY).send({ success: false, message: "Result is yet to be declared." });
  }
  const message = await roundWithWinnerOption({ Room: WinGoRoom, options: "coloroptions", match });
  res.status(StatusCodes.OK).send({ success: true, message, totalRecords: message.length, total_winning_amount: row.total_winning_amount });
};

// Last ten rounds (any type) with their winning option.
const recentResults = async (req, res) => {
  const message = await WinGoRoom.aggregate([
    { $lookup: { from: "coloroptions", localField: "winner_option", foreignField: "id", as: "optionDetails" } },
    { $sort: { updatedAt: -1 } },
    { $unset: ["_id", "__v", "optionDetails.__v", "optionDetails._id"] },
    { $limit: 10 },
  ]);
  res.status(StatusCodes.OK).send({ success: true, message });
};

const gameTypes = async (req, res) => {
  const data = await Game.find({ game_slug: "color_game" }).select("game_type");
  res.status(StatusCodes.OK).json({ status: true, data });
};

/**
 * GET user-specific-bet: the player's stake and winnings on one round
 * (`data`, with win/loss) and the round's result (`result1`).
 */
const playerRoundResult = async (req, res) => {
  const { room_id } = req.query;
  const type = roomTypeOf(req);
  if (!room_id || !type) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Bad request!..🤨" });
  const match = { room_id: Number(room_id), room_type: type };

  const [data, result1] = await Promise.all([
    WinGoRoom.aggregate([
      { $match: match },
      { $lookup: { from: "colorbettings", localField: "_id", foreignField: "room_id", as: "betResult" } },
      { $unwind: "$betResult" },
      { $match: { "betResult.user_id": new mongoose.Types.ObjectId(req.user.userId) } },
      {
        $group: {
          _id: "$_id",
          room_id: { $first: "$room_id" },
          room_type: { $first: "$room_type" },
          room_period: { $first: "$room_period" },
          room_bet_close_time: { $first: "$room_bet_close_time" },
          total_bet_amount: { $sum: "$betResult.bet_amount" },
          total_winning_amount: { $sum: "$betResult.winning_amt" },
        },
      },
      {
        $addFields: {
          win_loss: {
            $cond: {
              if: { $gt: ["$total_winning_amount", "$total_bet_amount"] },
              then: { status: "win", amount: { $subtract: ["$total_winning_amount", "$total_bet_amount"] } },
              else: { status: "loss", amount: { $subtract: ["$total_bet_amount", "$total_winning_amount"] } },
            },
          },
        },
      },
      { $project: { _id: 0, room_id: 1, room_type: 1, room_period: 1, room_bet_close_time: 1, total_bet_amount: 1, total_winning_amount: 1, win_loss: 1 } },
    ]),
    roundWithWinnerOption({ Room: WinGoRoom, options: "coloroptions", match }),
  ]);
  res.status(StatusCodes.OK).json({ status: true, data, result1 });
};

module.exports = {
  room,
  options,
  betting,
  myGames,
  myGameDetail: myBetDetail({ Betting: WinGoBetting, rooms: "colorrooms", options: "coloroptions" }),
  declareResult,
  winningHistory: winningBets({ Betting: WinGoBetting, projection: { __v: 0 }, missingUserMessage: "Inedequate Information. Provide Required Details." }),
  roundResult,
  recentResults,
  gameTypes,
  allRoundResults,
  gameHistory,
  playerRoundResult,
};
