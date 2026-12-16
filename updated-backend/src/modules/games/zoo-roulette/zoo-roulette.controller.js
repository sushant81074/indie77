const { StatusCodes } = require("http-status-codes");

const config = require("../../../config/env");
const ZooRouletteBetting = require("../../../models/games/zoo-roulette/betting.model");
const ZooRouletteFakeBet = require("../../../models/games/zoo-roulette/fake-bet.model");
const ZooRouletteOption = require("../../../models/games/zoo-roulette/option.model");
const ZooRouletteRoom = require("../../../models/games/zoo-roulette/room.model");
const ZooRouletteRoomCommission = require("../../../models/games/zoo-roulette/room-commission.model");
const { fakeBetAmount } = require("../shared/fake-bet");
const { placeRoundBet } = require("../shared/round-bet");
const { myBets, myBetDetail, recentRounds, roundWinnings, roundWithPlayerTotals } = require("../shared/round-history");
const { formattedTimes } = require("../shared/round-room");
const { rounds, declareResults } = require("./zoo-roulette.service");

const HISTORY = { Betting: ZooRouletteBetting, rooms: "zoorouletterooms", options: "zoorouletteoptions" };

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
  const data = await ZooRouletteOption.find({}).sort({ id: 1 }).select("-_id -__v -createdAt -updatedAt");
  res.status(StatusCodes.OK).json({ message: "Options list", data, status: true });
};

// Zoo answers validation failures with the failing field's message.
const betting = placeRoundBet({
  game: "zooRoulette",
  Room: ZooRouletteRoom,
  Betting: ZooRouletteBetting,
  RoomCommission: ZooRouletteRoomCommission,
  settingFilter: () => ({ game_slug: "zoo_roulette" }),
  isValidOption: (option) => option >= 1 && option <= 11,
  messageOf: (formErrors) => formErrors.amount || formErrors.room || formErrors.option,
});

const declareResult = async (req, res) => res.status(StatusCodes.OK).json(await declareResults());

const singleRoomWinner = async (req, res) => {
  const { roomId } = req.body;
  if (!roomId) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Validation Error" });
  const row = await roundWinnings({ Room: ZooRouletteRoom, bettings: "zooroulettebettings", match: { room_id: Number(roomId) }, userId: req.user.userId });
  if (!row) return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "Room not found" });
  const winnerOption = await ZooRouletteOption.findOne({ id: row.room_details.winner_option });
  if (!winnerOption) return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "Winner option not found" });
  res.status(StatusCodes.OK).json({ status: true, room: [row], winnerOption, winningAmount: row.total_winning_amount });
};

const fetchResult = async (req, res) => {
  const { roomId } = req.query;
  const round = await ZooRouletteRoom.findOne({ room_id: Number(roomId), room_close_time: { $lte: Date.now() } });
  if (!round) {
    return res.status(StatusCodes.OK).json({ status: true, result_declare: false, message: "Result not declared yet or room not found" });
  }
  const result = await roundWithPlayerTotals({
    Room: ZooRouletteRoom,
    bettings: "zooroulettebettings",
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
      createdAt: 1,
      updatedAt: 1,
    },
  });
  if (!result) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Room not found" });
  const winnerOption = await ZooRouletteOption.findOne({ id: Number(result.winner_option) }).select("id option_name option_value image");
  res.status(StatusCodes.OK).json({
    status: true,
    message: "Result Fetched Successfully!",
    data: { ...result, winner_option_details: winnerOption || {} },
    baseUrl: config.baseUrl,
  });
};

module.exports = {
  room,
  options,
  betting,
  myGames: myBets(HISTORY),
  myGameDetail: myBetDetail(HISTORY),
  declareResult,
  fakeBetAmount: fakeBetAmount(ZooRouletteFakeBet, "zoo-roulette"),
  singleRoomWinner,
  fetchResult,
  winningHistory: recentRounds(ZooRouletteRoom),
};
