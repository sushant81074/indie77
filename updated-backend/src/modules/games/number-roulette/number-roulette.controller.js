const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const config = require("../../../config/env");
const { withLock } = require("../../../core/keyed-lock");
const { distributeBetCommission } = require("../../../services/commission.service");
const wallet = require("../../../services/wallet.service");
const { betTags, newBetId } = require("../../../services/bets.service");
const RouletteBetting = require("../../../models/games/number-roulette/betting.model");
const RouletteRoom = require("../../../models/games/number-roulette/room.model");
const RouletteRoomCommission = require("../../../models/games/number-roulette/room-commission.model");
const { gameSetting, platformCharge } = require("../shared/round-bet");
const { myBets, myBetDetail, recentRounds, roundWinnings, roundWithPlayerTotals } = require("../shared/round-history");
const { activeRoomFilter } = require("../shared/round-room");
const { rounds, declareResults, GAME_SLUG, POCKETS } = require("./number-roulette.service");

const BET_TYPES = ["straight_up", "street", "corner", "six_line", "basket", "red_black", "odd_even", "high_low", "dozens", "columns", "split_bet"];
const INVALID = "Validation Error occurs.";
const HISTORY = {
  Betting: RouletteBetting,
  rooms: "rouletterooms",
  extraFields: { choose_option_id: 1, game_slug: 1 },
  optionField: "choose_option_id",
};

const room = async (req, res) => {
  const round = await rounds.currentRoom();
  if (!round) return res.status(StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS).json({ status: false, message: "Unavailable for legal reasons" });
  res.status(StatusCodes.OK).json({ message: "Room Detail", data: round, status: true });
};

const sameNumbers = (a, b) => a.length === b.length && a.every((number) => b.includes(number));

// `{ corner: { option: [1, 2, 4, 5], amount, room } }` → a checked bet, or an error.
const parseBet = (entry) => {
  const [betType, detail] = Object.entries(entry ?? {})[0] ?? [];
  if (!BET_TYPES.includes(betType) || !detail) return { error: INVALID };
  // Every entry must be a real pocket (null/"" would otherwise read as 0),
  // each covered once, since the payout is split over the covered numbers.
  const raw = Array.isArray(detail.option) ? detail.option : [detail.option];
  if (raw.length === 0 || raw.some((value) => value === null || value === "" || !POCKETS.includes(Number(value)))) return { error: INVALID };
  const numbers = raw.map(Number);
  if (new Set(numbers).size !== numbers.length) return { error: INVALID };
  const amount = Number(detail.amount);
  if (!(amount > 0)) return { error: "Validation Error occurs. " };
  if (!detail.room || isNaN(Number(detail.room))) return { error: "Validation Error occurs. " };
  return { betType, numbers, amount, room: Number(detail.room) };
};

/**
 * POST betting with `{ betdetail: [{ <betType>: { option, amount, room } }, ...] }`.
 * Every bet is checked before any money moves, then the total is debited
 * once; nothing is placed if any bet is invalid or the balance is short.
 */
const betting = async (req, res) => {
  const userId = req.user.userId;
  const entries = Array.isArray(req.body.betdetail) ? req.body.betdetail : [];
  const reject = (error, element) =>
    res.status(StatusCodes.BAD_REQUEST).json({
      status: false,
      message: "Betting Details Are Not Correct",
      data: [{ success: false, error, betdetail: element }],
    });
  if (entries.length === 0) return reject(INVALID, null);

  const setting = await gameSetting({ game_slug: GAME_SLUG });
  const bets = [];
  for (const entry of entries) {
    const bet = parseBet(entry);
    if (bet.error) return reject(bet.error, entry);
    if (setting.min_betting_amount > bet.amount) return reject(INVALID, entry);
    bets.push({ ...bet, entry });
  }

  return withLock(`bet:${userId}`, async () => {
    const now = Date.now();
    const roundIds = [...new Set(bets.map((bet) => bet.room))];
    const openRounds = await RouletteRoom.find({ room_id: { $in: roundIds }, ...activeRoomFilter(now), room_bet_close_time: { $gte: now } });
    const roundOf = new Map(openRounds.map((round) => [round.room_id, round]));
    for (const bet of bets) {
      if (!roundOf.has(bet.room)) return reject("Validation Error occurs.. room detail not found", bet.entry);
    }

    const placed = await RouletteBetting.find({ user_id: userId, room_id: { $in: openRounds.map((round) => round._id) } });
    for (const bet of bets) {
      bet.round = roundOf.get(bet.room);
      bet.existing = placed.find((row) => String(row.room_id) === String(bet.round._id) && sameNumbers(row.choose_option_id, bet.numbers));
      if (bet.existing && !setting.multibet_status) return reject(INVALID, bet.entry);
    }

    const total = wallet.round2(bets.reduce((sum, bet) => sum + bet.amount, 0));
    const available = await wallet.availableForBet(userId, total);
    if (available === false || available < total) return reject(INVALID, bets[0].entry);
    // Each spot is its own bet with its own stake entry.
    for (const bet of bets) bet.id = bet.existing?._id ?? newBetId();
    const debit = await wallet.debitEach(userId, bets.map((bet) => ({ amount: bet.amount, options: betTags(RouletteBetting, bet.id) })));
    if (!debit.status) return reject(INVALID, bets[0].entry);

    const results = [];
    for (const bet of bets) {
      const charge = platformCharge(bet.amount, setting);
      const stake = wallet.round2(bet.amount - charge);
      const betdetail = await RouletteBetting.findOneAndUpdate(
        { user_id: userId, room_id: bet.round._id, choose_option_id: bet.numbers, game_slug: GAME_SLUG },
        {
          $set: {
            room_id: bet.round._id,
            user_id: userId,
            choose_option_id: bet.numbers,
            bettype: bet.betType,
            bet_amount: wallet.round2(stake + (bet.existing?.bet_amount ?? 0)),
            platform_service_amt: wallet.round2(charge + (bet.existing?.platform_service_amt ?? 0)),
          },
          $setOnInsert: { _id: bet.id },
        },
        { upsert: true, new: true }
      );
      if (setting.referral_bet_commission_status) {
        await distributeBetCommission({
          game: "roulette",
          bettorId: userId,
          betAmount: stake,
          maxLevels: setting.referral_bet_commission_level,
          roomId: bet.round._id,
          RoomCommission: RouletteRoomCommission,
        });
      }
      results.push({ success: true, betdetail });
    }
    res.status(StatusCodes.OK).json({ status: true, message: "Betting Detail SuccessFully Placed", data: results });
  });
};

const declareResult = async (req, res) => res.status(StatusCodes.OK).json(await declareResults());

const roundWinningDetail = async (req, res) => {
  const row = await roundWinnings({
    Room: RouletteRoom,
    bettings: "roulettebettings",
    match: { room_id: Number(req.query.room_id), is_declared: true },
    userId: req.user.userId,
  });
  if (!row) return res.status(StatusCodes.OK).json({ status: true, is_declared: false, message: "Result Is Not Declared Yet!.." });
  res.json({
    status: true,
    is_declared: true,
    data: { room_id: row.room_details.room_id, winner_option: row.room_details.winner_option, total_winning_amount: row.total_winning_amount },
  });
};

const fetchResult = async (req, res) => {
  const { roomId } = req.query;
  const closed = await RouletteRoom.exists({ room_id: Number(roomId), room_close_time: { $lte: Date.now() } });
  if (!closed) {
    return res.status(StatusCodes.OK).json({ status: true, result_declare: false, message: "Result not declared yet or room not found" });
  }
  const result = await roundWithPlayerTotals({
    Room: RouletteRoom,
    bettings: "roulettebettings",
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
      is_declared: 1,
      createdAt: 1,
      updatedAt: 1,
    },
  });
  if (!result) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Room not found" });
  res.status(StatusCodes.OK).json({ status: true, message: "Result Fetched Successfully!", data: result, baseUrl: config.baseUrl });
};

module.exports = {
  room,
  betting,
  declareResult,
  myGames: myBets(HISTORY),
  myGameDetail: myBetDetail(HISTORY),
  roundWinningDetail,
  winningHistory: recentRounds(RouletteRoom),
  fetchResult,
};
