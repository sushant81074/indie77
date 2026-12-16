const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const config = require("../../../config/env");
const FakeBet = require("../../../models/games/car-roulette/fake-bet.model");
const FortuneWheelBetting = require("../../../models/games/fortune-wheel/betting.model");
const FortuneWheelOption = require("../../../models/games/fortune-wheel/option.model");
const FortuneWheelRoom = require("../../../models/games/fortune-wheel/room.model");
const FortuneWheelRoomCommission = require("../../../models/games/fortune-wheel/room-commission.model");
const { placeRoundBet } = require("../shared/round-bet");
const { myBets, myBetDetail, roundWithWinnerOption, winningBets } = require("../shared/round-history");
const { formattedTimes } = require("../shared/round-room");
const { rounds, declareResults } = require("./fortune-wheel.service");

const HISTORY = { Betting: FortuneWheelBetting, rooms: "fortunewheelrooms", options: "fortunewheeloptions" };
const MAX_SHOWN_AMOUNT = 1000000;

const room = async (req, res) => {
  const round = await rounds.currentRoom();
  if (!round) return res.status(StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS).json({ status: false, message: "Unavailable for legal reasons" });
  res.status(StatusCodes.OK).json({ message: "Room Detail", data: round, status: true, formattedData: formattedTimes(round) });
};

const options = async (req, res) => {
  const data = await FortuneWheelOption.find({}).sort({ id: 1 }).select("-_id -__v -createdAt -updatedAt");
  res.status(StatusCodes.OK).json({ message: "Options list", data, status: true });
};

const betting = placeRoundBet({
  game: "fortuneWheel",
  Room: FortuneWheelRoom,
  Betting: FortuneWheelBetting,
  RoomCommission: FortuneWheelRoomCommission,
  settingFilter: () => ({ game_slug: "fortune_wheel_game" }),
  isValidOption: (option) => option >= 1 && option <= 13,
});

const declareResult = async (req, res) => res.status(StatusCodes.OK).json(await declareResults());

const roundResult = async (req, res) => {
  const roomId = Number(req.query.room);
  if (!roomId) {
    return res.status(StatusCodes.BAD_REQUEST).send({ status: false, message: "Room-Id does not exist. Kindly Provide required data." });
  }
  const round = await FortuneWheelRoom.findOne({ room_id: roomId });
  if (!round) return res.status(StatusCodes.BAD_REQUEST).send({ success: false, message: "Room-Detail are not available." });
  if (!round.winner_option) return res.status(StatusCodes.UNPROCESSABLE_ENTITY).send({ success: false, message: "Result is yet to be declared." });
  const message = await roundWithWinnerOption({ Room: FortuneWheelRoom, options: "fortunewheeloptions", match: { room_id: roomId } });
  res.status(StatusCodes.OK).send({ success: true, message, totalRecords: message.length });
};

const recentResults = async (req, res) => {
  const message = await FortuneWheelRoom.aggregate([
    { $lookup: { from: "fortunewheeloptions", localField: "winner_option", foreignField: "id", as: "optionDetails" } },
    { $sort: { updatedAt: -1 } },
    { $unset: ["_id", "__v", "optionDetails.__v", "optionDetails._id"] },
    { $limit: 10 },
  ]);
  res.status(StatusCodes.OK).send({ success: true, message });
};

/**
 * POST bet-amount: the "total bets" figure for a round, which keeps growing
 * while betting is open and is frozen afterwards.
 */
const fakeBetAmount = async (req, res) => {
  const { roomId, gameName } = req.body;
  if (!roomId || !gameName) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, data: null, message: "Kindly Provide Required Details for Further Processing" });
  }
  const [current, round] = await Promise.all([
    FakeBet.findOne({ gameName, roomId: Number(roomId) }),
    FortuneWheelRoom.findOne({ room_id: Number(roomId) }).select("room_bet_close_time"),
  ]);

  if (current && round && Date.now() >= round.room_bet_close_time) {
    return res.status(StatusCodes.OK).send({
      status: true,
      data: { gameName: current.gameName, gameAmount: current.gameAmount, roomId: current.roomId },
      message: "Data fetched successfully.",
    });
  }
  const next = Math.min(current?.gameAmount ? current.gameAmount + Math.floor(Math.random() * 10000) + 1 : 1000, MAX_SHOWN_AMOUNT);
  const fakeBet = await FakeBet.findOneAndUpdate({ gameName, roomId: Number(roomId) }, { gameAmount: next }, { upsert: true, new: true });
  res.status(StatusCodes.OK).send({ status: true, data: { gameName, gameAmount: fakeBet.gameAmount, roomId }, message: "Data updated successfully." });
};

const fetchResult = async (req, res) => {
  const data = await FortuneWheelRoom.aggregate([
    { $match: { room_id: Number(req.query.roomId) } },
    {
      $lookup: {
        from: "fortunewheelbettings",
        let: { roomId: "$_id" },
        pipeline: [
          { $match: { $expr: { $and: [{ $eq: ["$room_id", "$$roomId"] }, { $eq: ["$user_id", new mongoose.Types.ObjectId(req.user.userId)] }] } } },
          { $group: { _id: null, totalWinningAmount: { $sum: "$winning_amt" } } },
        ],
        as: "bettings",
      },
    },
    { $unwind: { path: "$bettings", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 1,
        room_id: 1,
        room_start_time: 1,
        room_close_time: 1,
        room_bet_close_time: 1,
        room_status: 1,
        winner_option: 1,
        winner_cards: 1,
        createdAt: 1,
        updatedAt: 1,
        totalWinningAmount: { $ifNull: ["$bettings.totalWinningAmount", 0] },
      },
    },
  ]);
  res.status(StatusCodes.OK).json({ status: true, message: "Result Fetched Successfully! ", data, baseUrl: config.baseUrl });
};

module.exports = {
  room,
  options,
  betting,
  myGames: myBets(HISTORY),
  myGameDetail: myBetDetail(HISTORY),
  declareResult,
  winningHistory: winningBets({ Betting: FortuneWheelBetting, projection: { __v: 0 }, missingUserMessage: "Inedequate Information. Provide Required Details." }),
  roundResult,
  recentResults,
  fakeBetAmount,
  fetchResult,
};
