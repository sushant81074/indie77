const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const config = require("../../../config/env");
const { randomPlayers } = require("../../../services/showcase.service");
const SevenUpDownBetting = require("../../../models/games/seven-up-down/betting.model");
const SevenUpDownOption = require("../../../models/games/seven-up-down/option.model");
const SevenUpDownRoom = require("../../../models/games/seven-up-down/room.model");
const SevenUpDownRoomCommission = require("../../../models/games/seven-up-down/room-commission.model");
const { placeRoundBet } = require("../shared/round-bet");
const { myBets, myBetDetail, recentRounds, roundWithPlayerTotals, winningBets } = require("../shared/round-history");
const { formattedTimes } = require("../shared/round-room");
const { rounds, declareResults } = require("./seven-up-down.service");

const HISTORY = { Betting: SevenUpDownBetting, rooms: "sevenupanddownrooms", options: "sevenupanddownoptions" };

const room = async (req, res) => {
  const round = await rounds.currentRoom();
  if (!round) return res.status(StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS).json({ status: false, message: "Unavailable for legal reasons" });
  res.status(StatusCodes.OK).json({ message: "Room created", data: round, status: true, formattedData: formattedTimes(round) });
};

const options = async (req, res) => {
  const data = await SevenUpDownOption.find({}).sort({ id: 1 }).select("-_id -__v -createdAt -updatedAt");
  res.status(StatusCodes.OK).json({ message: "Options list", data, status: true });
};

const betting = placeRoundBet({
  game: "sevenUp",
  Room: SevenUpDownRoom,
  Betting: SevenUpDownBetting,
  RoomCommission: SevenUpDownRoomCommission,
  settingFilter: () => ({ game_slug: "seven_up_and_down" }),
  isValidOption: (option) => option >= 1 && option <= 3,
});

const declareResult = async (req, res) => res.status(StatusCodes.OK).json(await declareResults());

const singleRoomWinner = async (req, res) => {
  const round = await SevenUpDownRoom.findOne({ room_id: Number(req.query.roomId) }).lean();
  if (!round) return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "Room not found" });
  const winner = await SevenUpDownOption.findOne({ id: round.winner_option });
  if (!winner) return res.status(StatusCodes.NOT_FOUND).json({ Status: false, error: "Winning option not found" });

  res.status(StatusCodes.OK).json({
    status: true,
    data: {
      room_id: round.room_id,
      room_start_time: round.room_start_time,
      room_close_time: round.room_close_time,
      room_bet_close_time: round.room_bet_close_time,
      room_status: round.room_status,
      winner_option: { option_name: winner.option_name, option_value: winner.option_value, times: winner.times },
      winner_cards: round.winner_cards,
      createdAt: round.createdAt,
    },
  });
};

const userWinningAmount = async (req, res) => {
  const round = await SevenUpDownRoom.findOne({ room_id: Number(req.query.room_id) });
  if (!round) return res.status(StatusCodes.NOT_FOUND).json({ error: "Room not found." });
  const bet = await SevenUpDownBetting.findOne({
    room_id: round._id,
    choose_option_id: round.winner_option,
    user_id: new mongoose.Types.ObjectId(req.user.userId),
  });
  if (!bet) return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "Betting information not found." });
  const { winning_amt, platform_service_amt, choose_option_id, updatedAt } = bet;
  res.status(StatusCodes.OK).json({ status: true, data: { winning_amt, platform_service_amt, choose_option_id, winning_date: updatedAt } });
};

const fetchResult = async (req, res) => {
  const { roomId } = req.query;
  const closed = await SevenUpDownRoom.exists({ room_id: Number(roomId), room_close_time: { $lte: Date.now() } });
  if (!closed) {
    return res.status(StatusCodes.OK).json({ status: true, result_declare: false, message: "Result not declared yet or room not found" });
  }
  const result = await roundWithPlayerTotals({
    Room: SevenUpDownRoom,
    bettings: "sevenupanddownbettings",
    roomId,
    userId: req.user.userId,
    project: {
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
    },
  });
  res.status(StatusCodes.OK).json({
    status: true,
    result_declare: true,
    message: "Result Fetched Successfully!",
    data: result,
    baseUrl: config.baseUrl,
  });
};

const showcasePlayers = (req, res) =>
  res.status(StatusCodes.OK).json({ status: true, message: "Player Fetched Successfully! ", data: randomPlayers(6) });

module.exports = {
  room,
  options,
  betting,
  myGames: myBets(HISTORY),
  myGameDetail: myBetDetail(HISTORY),
  declareResult,
  singleRoomWinner,
  winningHistory: recentRounds(SevenUpDownRoom),
  userWinningAmount,
  userWinningHistory: winningBets({ Betting: SevenUpDownBetting, projection: { __v: 0, _id: 0, room_id: 0, user_id: 0 } }),
  fetchResult,
  showcasePlayers,
};
