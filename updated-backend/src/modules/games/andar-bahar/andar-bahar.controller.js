const { StatusCodes } = require("http-status-codes");

const config = require("../../../config/env");
const AndarBaharBetting = require("../../../models/games/andar-bahar/betting.model");
const AndarBaharOption = require("../../../models/games/andar-bahar/option.model");
const AndarBaharRoom = require("../../../models/games/andar-bahar/room.model");
const AndarBaharRoomCommission = require("../../../models/games/andar-bahar/room-commission.model");
const { placeRoundBet } = require("../shared/round-bet");
const { myBets, myBetDetail, recentRounds, roundWithPlayerTotals, roundWithWinnerOption } = require("../shared/round-history");
const { formattedTimes } = require("../shared/round-room");
const { rounds, declareResults, cardImagePath, withImage } = require("./andar-bahar.service");

const HISTORY = { Betting: AndarBaharBetting, rooms: "andarbaharrooms", options: "andarbaharoptions" };
const DETAIL_CARDS = ["andar_open_cards", "bahar_open_cards", "close_cards"];

const withCardImages = (detail) => {
  if (!detail) return detail;
  const next = { ...detail, match_card: withImage(detail.match_card) };
  for (const key of DETAIL_CARDS) if (Array.isArray(detail[key])) next[key] = detail[key].map(withImage);
  return next;
};

const room = async (req, res) => {
  const round = await rounds.currentRoom();
  if (!round) return res.status(StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS).json({ status: false, message: "Unavailable for legal reasons" });
  res.status(StatusCodes.OK).json({
    message: "Room Detail",
    data: round,
    status: true,
    openCardImg: round.open_card ? cardImagePath(round.open_card) : undefined,
    formattedData: formattedTimes(round),
  });
};

const options = async (req, res) => {
  const data = await AndarBaharOption.find({}).sort({ id: 1 }).select("-_id -__v -createdAt -updatedAt");
  res.status(StatusCodes.OK).json({ message: "Options list", data, status: true });
};

const betting = placeRoundBet({
  game: "andarBahar",
  Room: AndarBaharRoom,
  Betting: AndarBaharBetting,
  RoomCommission: AndarBaharRoomCommission,
  settingFilter: () => ({ game_slug: "andar_bahar" }),
  isValidOption: (option) => option >= 1 && option <= 2,
});

const declareResult = async (req, res) => res.status(StatusCodes.OK).json(await declareResults());

// One settled round with its winning option and the dealt cards.
const roundResult = async (req, res) => {
  const roomId = Number(req.query.room);
  if (!roomId) {
    return res.status(StatusCodes.BAD_REQUEST).send({ status: false, message: "Room-Id does not exist. Kindly Provide required data." });
  }
  const round = await AndarBaharRoom.findOne({ room_id: roomId });
  if (!round) return res.status(StatusCodes.BAD_REQUEST).send({ success: false, message: "Room-Detail are not available." });
  if (!round.winner_option) return res.status(StatusCodes.UNPROCESSABLE_ENTITY).send({ success: false, message: "Result is yet to be declared." });

  const rows = await roundWithWinnerOption({ Room: AndarBaharRoom, options: "andarbaharoptions", match: { room_id: roomId } });
  const message = rows.map((row) => ({ ...row, open_card: withImage(row.open_card), winner_detail: withCardImages(row.winner_detail) }));
  res.status(StatusCodes.OK).send({ success: true, message });
};

const fetchResult = async (req, res) => {
  const { roomId } = req.query;
  const closed = await AndarBaharRoom.exists({ room_id: Number(roomId), room_close_time: { $lte: Date.now() } });
  if (!closed) return res.status(StatusCodes.OK).json({ status: true, message: "Result not declared yet or room not found" });

  const result = await roundWithPlayerTotals({
    Room: AndarBaharRoom,
    bettings: "andarbaharbettings",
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
      winner_detail: 1,
      createdAt: 1,
      updatedAt: 1,
    },
  });
  if (result) result.winner_detail = withCardImages(result.winner_detail);
  res.status(StatusCodes.OK).json({ status: true, message: "Result Fetched Successfully!", data: result, baseUrl: config.baseUrl });
};

module.exports = {
  room,
  options,
  betting,
  myGames: myBets(HISTORY),
  myGameDetail: myBetDetail(HISTORY),
  declareResult,
  roundResult,
  fetchResult,
  winningHistory: recentRounds(AndarBaharRoom),
};
