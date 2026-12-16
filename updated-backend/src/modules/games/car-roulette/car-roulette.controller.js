const { StatusCodes } = require("http-status-codes");

const config = require("../../../config/env");
const CarRouletteBetting = require("../../../models/games/car-roulette/betting.model");
const CarRouletteFakeBet = require("../../../models/games/car-roulette/fake-bet.model");
const CarRouletteOption = require("../../../models/games/car-roulette/option.model");
const CarRouletteRoom = require("../../../models/games/car-roulette/room.model");
const CarRouletteRoomCommission = require("../../../models/games/car-roulette/room-commission.model");
const { fakeBetAmount } = require("../shared/fake-bet");
const { placeRoundBet } = require("../shared/round-bet");
const { myBets, myBetDetail, roundWinnings, roundWithPlayerTotals, roundWithWinnerOption } = require("../shared/round-history");
const { formattedTimes } = require("../shared/round-room");
const { rounds, declareResults } = require("./car-roulette.service");

const HISTORY = { Betting: CarRouletteBetting, rooms: "carrouletterooms", options: "carrouletteoptions" };

const room = async (req, res) => {
  const round = await rounds.currentRoom();
  if (!round) return res.status(StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS).json({ status: false, message: "Unavailable for legal reasons" });
  const untilBetClose = round.room_bet_close_time - Date.now();
  res.status(StatusCodes.OK).json({
    message: "Room Detail",
    status: true,
    data: {
      ...round.toObject(),
      ...formattedTimes(round),
      second_diff_bet_close: Math.max(Math.floor((untilBetClose % 60000) / 1000), 0),
    },
  });
};

const options = async (req, res) => {
  const data = await CarRouletteOption.find({}).sort({ id: 1 }).select("-_id -__v -createdAt -updatedAt");
  res.status(StatusCodes.OK).json({ message: "Options list", data, status: true });
};

const betting = placeRoundBet({
  game: "carRoulette",
  Room: CarRouletteRoom,
  Betting: CarRouletteBetting,
  RoomCommission: CarRouletteRoomCommission,
  settingFilter: () => ({ game_slug: "car_roulette" }),
  isValidOption: (option) => option >= 1 && option <= 8,
});

const declareResult = async (req, res) => res.status(StatusCodes.OK).json(await declareResults());

// POST single-room-winner: the round, its winning car and what the player won.
const singleRoomWinner = async (req, res) => {
  const { roomId } = req.body;
  if (!roomId) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Validation Error" });
  const row = await roundWinnings({ Room: CarRouletteRoom, bettings: "carroulettebettings", match: { room_id: Number(roomId) }, userId: req.user.userId });
  if (!row) return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "Room not found" });
  const winnerOption = await CarRouletteOption.findOne({ id: row.room_details.winner_option });
  if (!winnerOption) return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "Winner option not found" });
  res.status(StatusCodes.OK).json({ status: true, room: [row], winnerOption, winningAmount: row.total_winning_amount });
};

const fetchResult = async (req, res) => {
  const { roomId } = req.query;
  const closed = await CarRouletteRoom.exists({ room_id: Number(roomId), room_close_time: { $lte: Date.now() } });
  if (!closed) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Result not declared yet or room not found" });
  const result = await roundWithPlayerTotals({
    Room: CarRouletteRoom,
    bettings: "carroulettebettings",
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
  res.status(StatusCodes.OK).json({ status: true, message: "Result Fetched Successfully!..", data: result, baseUrl: config.baseUrl });
};

// GET winning-detail?room=: the settled round with its winning car.
const roundResult = async (req, res) => {
  const roomId = Number(req.query.room);
  if (!roomId) {
    return res.status(StatusCodes.BAD_REQUEST).send({ status: false, message: "Room-Id does not exist. Kindly Provide required data." });
  }
  const row = await roundWinnings({ Room: CarRouletteRoom, bettings: "carroulettebettings", match: { room_id: roomId }, userId: req.user.userId });
  if (!row) return res.status(StatusCodes.BAD_REQUEST).send({ success: false, message: "Room-Detail are not available." });
  if (!row.room_details.winner_option) {
    return res.status(StatusCodes.UNPROCESSABLE_ENTITY).send({ success: false, message: "Result is yet to be declared." });
  }
  const message = await roundWithWinnerOption({ Room: CarRouletteRoom, options: "carrouletteoptions", match: { room_id: roomId } });
  res.status(StatusCodes.OK).send({ success: true, message, totalRecords: message.length, total_winning_amount: row.total_winning_amount });
};

module.exports = {
  room,
  options,
  betting,
  myGames: myBets(HISTORY),
  myGameDetail: myBetDetail(HISTORY),
  declareResult,
  fakeBetAmount: fakeBetAmount(CarRouletteFakeBet, "car-roulette"),
  singleRoomWinner,
  fetchResult,
  roundResult,
};
