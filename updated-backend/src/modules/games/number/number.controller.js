const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const { withLock } = require("../../../core/keyed-lock");
const { distributeBetCommission } = require("../../../services/commission.service");
const wallet = require("../../../services/wallet.service");
const { betTags, newBetId } = require("../../../services/bets.service");
const Game = require("../../../models/game.model");
const NumberBetting = require("../../../models/games/number/betting.model");
const NumberControl = require("../../../models/games/number/control.model");
const NumberRoom = require("../../../models/games/number/room.model");
const NumberRoomCommission = require("../../../models/games/number/room-commission.model");
const { gameSetting, platformCharge } = require("../shared/round-bet");
const { myBets, myBetDetail } = require("../shared/round-history");
const { activeRoomFilter } = require("../shared/round-room");
const { GRIDS, declareResults, settingOf, DEFAULT_TIMES } = require("./number.service");

const HISTORY = { Betting: NumberBetting, rooms: "numberrooms", extraFields: { choose_option_id: 1, game_slug: 1 }, optionField: "choose_option_id" };
const INVALID = "Validation Error occurs.";

const addNumberSeries = async (req, res) => {
  const { numberSlug, numberSeries } = req.body;
  if (!numberSlug) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "numberSlug is required" });
  await NumberControl.create({ numberSlug, number_series: numberSeries || Array.from({ length: 100 }, (_, i) => i + 1), is_active: true });
  res.status(StatusCodes.OK).json({ status: true, message: "Document saved successfully" });
};

// `numberSlug` is the series document's id.
const updateNumberSeries = async (req, res) => {
  const { numberSlug, numberSeries, is_active } = req.body;
  if (!numberSeries) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "numberSeries is required" });
  await NumberControl.findByIdAndUpdate(numberSlug, { number_series: numberSeries, is_active });
  res.status(StatusCodes.OK).json({ status: true, message: "Document updated successfully" });
};

const room = async (req, res) => {
  const round = await NumberRoom.findOne({ ...activeRoomFilter(), room_game_slug: req.query.game_slug });
  if (!round) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Room Detail Not Found", status: false });
  res.status(StatusCodes.OK).json({ message: "Room Detail", data: round, status: true });
};

/**
 * POST betting: `{ betNumber: "[12, 47]", betAmount, room, game_slug }` —
 * `betAmount` on each number. Every number is checked before the total is
 * debited, so either all bets are placed or none.
 */
const betting = async (req, res) => {
  const userId = req.user.userId;
  const { betAmount, room, game_slug } = req.body;
  let numbers;
  try {
    numbers = typeof req.body.betNumber === "string" ? JSON.parse(req.body.betNumber) : req.body.betNumber;
  } catch {
    numbers = null;
  }
  const board = (GRIDS[game_slug] ?? []).flat();
  const amount = Number(betAmount);
  const fail = (error) => res.status(StatusCodes.BAD_REQUEST).json({ status: false, error });

  if (!Array.isArray(numbers) || numbers.length === 0 || !numbers.every((number) => board.includes(Number(number)))) {
    return fail({ option: "Choose numbers from the board." });
  }
  const formErrors = {};
  if (!betAmount) formErrors.amount = "Amount is required.";
  else if (!(amount > 0)) formErrors.amount = "Amount is not a valid.";
  if (!room) formErrors.room = "Room is required.";
  else if (isNaN(Number(room))) formErrors.room = "Room is not a valid.";
  if (Object.keys(formErrors).length > 0) return fail(formErrors);

  const setting = await gameSetting({ game_slug });
  if (setting.min_betting_amount > amount) return fail({ amount: `Minimum bet amount is ₹ ${setting.min_betting_amount}.` });

  return withLock(`bet:${userId}`, async () => {
    const now = Date.now();
    const round = await NumberRoom.findOne({ room_id: Number(room), room_game_slug: game_slug, ...activeRoomFilter(now) });
    if (!round) return fail({ room: "Room does not exit." });
    if (round.room_bet_close_time < now) return fail({ room: "Room has been close for betting." });

    const existing = await NumberBetting.find({ user_id: userId, room_id: round._id });
    if (existing.length > 0 && !setting.multibet_status) return fail({ room: "Room has been already betting." });

    const total = wallet.round2(amount * numbers.length);
    const available = await wallet.availableForBet(userId, total);
    if (available === false) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Error Amount Is Not Available", status: false });
    if (available < total) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Amount Is Not Enough", status: false });
    // Each number is its own bet with its own stake entry.
    const picked = numbers.map(Number);
    const betIds = new Map(picked.map((number) => [number, existing.find((bet) => bet.choose_option_id === number)?._id ?? newBetId()]));
    const debit = await wallet.debitEach(userId, picked.map((number) => ({ amount, options: betTags(NumberBetting, betIds.get(number)) })));
    if (!debit.status) return fail({ amount: debit.message });

    const charge = platformCharge(amount, setting);
    const stake = wallet.round2(amount - charge);
    for (const number of picked) {
      const previous = existing.find((bet) => bet.choose_option_id === number);
      await NumberBetting.findOneAndUpdate(
        { user_id: userId, room_id: round._id, choose_option_id: number, game_slug },
        {
          $set: {
            room_id: round._id,
            user_id: userId,
            choose_option_id: number,
            bet_amount: wallet.round2(stake + (previous?.bet_amount ?? 0)),
            platform_service_amt: wallet.round2(charge + (previous?.platform_service_amt ?? 0)),
          },
          $setOnInsert: { _id: betIds.get(number) },
        },
        { upsert: true, new: true }
      );
    }
    if (setting.referral_bet_commission_status) {
      await distributeBetCommission({
        game: "numberGame",
        bettorId: userId,
        betAmount: wallet.round2(stake * numbers.length),
        maxLevels: setting.referral_bet_commission_level,
        roomId: round._id,
        RoomCommission: NumberRoomCommission,
      });
    }
    res.status(StatusCodes.OK).json({ message: "Bet Added Successfully", status: true });
  });
};

const declareResult = async (req, res) => res.status(StatusCodes.OK).json(await declareResults());

// The markets that are configured, with their number boards.
const markets = async (req, res) => {
  const games = await Game.find({ game_slug: { $nin: ["color_game"] } });
  const data = games
    .filter((game) => GRIDS[game.game_slug])
    .map((game) => ({ gameDetail: game.game_slug, gameName: game.game_name, grids: GRIDS[game.game_slug] }));
  res.status(StatusCodes.OK).json({ status: true, statusCode: 200, data });
};

const recentResults = async (req, res) => {
  const { gameSlug } = req.query;
  if (!(await Game.exists({ game_slug: gameSlug }))) return res.status(StatusCodes.NOT_FOUND).json({ message: "Game not found" });
  const data = await NumberRoom.find({ room_game_slug: gameSlug, winner_option: { $ne: 0 } }).sort({ createdAt: -1 }).limit(10);
  res.status(StatusCodes.OK).json({ status: true, data });
};

// A round and what its winning number paid out in total.
const roundDetail = async (req, res) => {
  const round = await NumberRoom.findOne({ room_id: Number(req.query.roomId) });
  if (!round) return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "Room not found" });
  const [totals] = await NumberBetting.aggregate([
    { $match: { room_id: round._id, choose_option_id: round.winner_option } },
    { $group: { _id: null, total: { $sum: "$winning_amt" } } },
  ]);
  res.status(StatusCodes.OK).json({ status: true, data: { room: round, totalWinningAmount: totals?.total ?? 0 } });
};

// The player's bets on the market's latest round, with expected winnings.
const currentBets = async (req, res) => {
  const { game_slug } = req.query;
  if (!(await Game.exists({ game_slug, game_status: true }))) {
    return res.status(StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS).json({ status: false, message: "Unavailable for legal reasons" });
  }
  const round = await NumberRoom.findOne({ room_game_slug: game_slug }).sort({ createdAt: -1 });
  if (!round) return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "No active room found." });

  const { winning_multiply = DEFAULT_TIMES } = await settingOf(game_slug);
  const bets = await NumberBetting.find({ room_id: round._id, user_id: new mongoose.Types.ObjectId(req.user.userId) });
  res.status(StatusCodes.OK).json({
    status: true,
    data: {
      room_id: round.room_id,
      user_id: req.user.userId,
      total_bet_amount: wallet.round2(bets.reduce((sum, bet) => sum + bet.bet_amount, 0)),
      total_bet_list: bets.map((bet) => ({ ...bet.toObject(), expected_winning: bet.bet_amount * winning_multiply })),
    },
  });
};

module.exports = {
  addNumberSeries,
  updateNumberSeries,
  room,
  betting,
  declareResult,
  myGames: myBets(HISTORY),
  myGameDetail: myBetDetail(HISTORY),
  markets,
  recentResults,
  roundDetail,
  currentBets,
};
