const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const { hasErrors, rejectForm } = require("../../../core/http");
const { withLock } = require("../../../core/keyed-lock");
const { addNumericFilters, createdAtRange, pagination } = require("../../../core/list-query");
const { distributeBetCommission } = require("../../../services/commission.service");
const wallet = require("../../../services/wallet.service");
const { betTags, newBetId } = require("../../../services/bets.service");
const FiveDBetting = require("../../../models/games/five-d/betting.model");
const FiveDOption = require("../../../models/games/five-d/option.model");
const FiveDRoom = require("../../../models/games/five-d/room.model");
const FiveDRoomCommission = require("../../../models/games/five-d/room-commission.model");
const { gameSetting, platformCharge } = require("../shared/round-bet");
const { betRowsPipeline } = require("../shared/round-history");
const { activeRoomFilter, formattedTimes } = require("../shared/round-room");
const { rounds } = require("./five-d.service");

const room = async (req, res) => {
  const { type } = req.query;
  const round = type ? await rounds.currentRoom(type) : null;
  if (!round) return res.status(StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS).json({ status: false, message: "Unavailable for legal reasons" });
  res.status(StatusCodes.OK).json({ message: "Room Detail", data: round, status: true, formattedData: formattedTimes(round) });
};

const options = async (req, res) => {
  const data = await FiveDOption.find({}).sort({ id: 1 }).select("-_id -__v -createdAt -updatedAt");
  res.status(StatusCodes.OK).json({ message: "Options list", data, status: true });
};

/**
 * POST betting: `{ option: [ids], amount, room, type }`. The amount is split
 * evenly over the options; each option is one bet.
 */
const betting = async (req, res) => {
  const userId = req.user.userId;
  const { option, amount, room, type } = req.body;
  if (!Array.isArray(option) || option.length === 0) {
    return rejectForm(res, { option: "Option must be an array with at least one value." });
  }

  const formErrors = {};
  if (!amount) formErrors.amount = "Amount is required.";
  else if (isNaN(Number(amount)) || amount <= 0) formErrors.amount = "Amount is not valid.";
  if (!room) formErrors.room = "Room is required.";
  else if (isNaN(Number(room))) formErrors.room = "Room is not valid.";
  if (hasErrors(formErrors)) return rejectForm(res, formErrors);

  const ids = option.map(Number);
  if (ids.some((id) => !(id >= 1 && id <= 74))) return rejectForm(res, { option: "One or more options are invalid." });
  const perOption = wallet.round2(amount / ids.length);
  if (perOption <= 0) return rejectForm(res, { amount: "Amount is too low to be divided among the selected options." });

  const setting = await gameSetting({ game_slug: "fived", game_type: type });
  if (setting.min_betting_amount > perOption) return rejectForm(res, { amount: `Minimum bet amount is ₹${setting.min_betting_amount} per option.` });

  return withLock(`bet:${userId}`, async () => {
    const now = Date.now();
    const round = await FiveDRoom.findOne({ room_id: room, room_type: type, ...activeRoomFilter(now) });
    if (!round) return rejectForm(res, { room: "Room does not exist." });
    if (round.room_bet_close_time < now) return rejectForm(res, { room: "Room has closed for betting." });

    const existing = await FiveDBetting.find({ user_id: userId, room_id: round._id });
    if (!setting.multibet_status && existing.some((bet) => ids.includes(bet.choose_option_id))) {
      return rejectForm(res, { room: "Room already has a bet on this option." });
    }

    const available = await wallet.availableForBet(userId, amount);
    if (available === false) return res.status(StatusCodes.UNAUTHORIZED).json({ message: "Access Denied", status: false });
    if (available < amount) return rejectForm(res, { amount: "Insufficient balance to play the game." });
    // Each option is its own bet with its own stake entry.
    const betIds = new Map(ids.map((id) => [id, existing.find((bet) => bet.choose_option_id === id)?._id ?? newBetId()]));
    const debit = await wallet.debitEach(userId, ids.map((id) => ({ amount: perOption, options: betTags(FiveDBetting, betIds.get(id)) })));
    if (!debit.status) return rejectForm(res, { amount: debit.message });

    const charge = platformCharge(perOption, setting);
    const stake = wallet.round2(perOption - charge);
    const data = [];
    for (const id of ids) {
      const previous = existing.find((bet) => bet.choose_option_id === id);
      data.push(
        await FiveDBetting.findOneAndUpdate(
          { user_id: userId, room_id: round._id, choose_option_id: id },
          {
            $set: {
              room_id: round._id,
              user_id: userId,
              choose_option_id: id,
              bet_amount: wallet.round2(stake + (previous?.bet_amount ?? 0)),
              platform_service_amt: wallet.round2(charge + (previous?.platform_service_amt ?? 0)),
            },
            $setOnInsert: { _id: betIds.get(id) },
          },
          { upsert: true, new: true }
        )
      );
    }

    if (setting.referral_bet_commission_status) {
      await distributeBetCommission({
        game: "fived",
        bettorId: userId,
        betAmount: Number(amount),
        maxLevels: setting.referral_bet_commission_level,
        roomId: round._id,
        RoomCommission: FiveDRoomCommission,
      });
    }
    res.status(StatusCodes.OK).json({ message: "Bets have been placed successfully.", data, status: true });
  });
};

const fetchResult = async (req, res) => {
  const { room_id, room_type } = req.query;
  const round = await FiveDRoom.findOne({ room_id: Number(room_id), room_type });
  if (!round) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Room not found." });
  if (round.winner_option.length === 0) {
    return res.status(StatusCodes.OK).json({ status: true, is_declared: false, message: "Result Is Not Declared Yet!.." });
  }

  const [bets, winnerOptions] = await Promise.all([
    FiveDBetting.find({ room_id: round._id, user_id: req.user.userId }).select("winning_amt bet_amount"),
    FiveDOption.find({ id: { $in: round.winner_option } }),
  ]);
  const totalWin = wallet.round2(bets.reduce((sum, bet) => sum + (bet.winning_amt || 0), 0));
  const totalBet = wallet.round2(bets.reduce((sum, bet) => sum + (bet.bet_amount || 0), 0));
  res.status(StatusCodes.OK).json({
    status: true,
    result: {
      room_id: round.room_id,
      is_declared: true,
      is_play: bets.length > 0,
      is_win: totalWin > 0,
      total_win_amount: totalWin,
      total_bet_amount: totalBet,
      winner_option: round.winner_option.map((id) => {
        const found = winnerOptions.find((item) => item.id === id);
        return found ? { option_name: found.option_name, option_value: found.option_value, image: found.image, times: found.times } : null;
      }),
      outcome: round.outcome,
    },
  });
};

const myGames = async (req, res) => {
  const filter = { "user._id": new mongoose.Types.ObjectId(req.user.userId) };
  if (req.query.option) filter["option.id"] = Number(req.query.option);
  if (req.query.room) filter["room.room_id"] = Number(req.query.room);
  if (req.query.room_type) filter["room.room_type"] = req.query.room_type;
  const createdAt = createdAtRange(req.query);
  if (createdAt) filter.createdAt = createdAt;
  addNumericFilters(filter, req.query.numericFilters, ["winning_amt", "platform_service_amt", "bet_amount"]);

  const pipeline = [...betRowsPipeline({ rooms: "5drooms", options: "5doptions", extraFields: { select_format: 1 } }), { $match: filter }];
  const { page, limit, skip } = pagination(req.query);
  let query = FiveDBetting.aggregate(pipeline).sort(req.query.sort ? req.query.sort.split(",").join(" ") : "-createdAt");
  if (req.query.fields) query = query.project(req.query.fields.split(",").join(" "));
  const [data, [count]] = await Promise.all([query.skip(skip).limit(limit), FiveDBetting.aggregate([...pipeline, { $count: "total" }])]);

  const totalDocuments = count?.total ?? 0;
  res.status(StatusCodes.OK).json({
    message: "Game List",
    status: true,
    data: { data, pagination: { totalDocuments, totalPages: Math.ceil(totalDocuments / limit), currentPage: page, limit }, nbHits: data.length },
  });
};

const gameHistory = async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const pageSize = parseInt(req.query.pageSize, 10) || 10;
  const match = { room_type: req.query.room_type, "winner_option.0": { $exists: true } };
  const [data, totalRooms] = await Promise.all([
    FiveDRoom.aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      { $skip: (page - 1) * pageSize },
      { $limit: pageSize },
      { $lookup: { from: "5doptions", localField: "winner_option", foreignField: "id", as: "winner_option_details" } },
      {
        $project: {
          room_id: 1,
          room_start_time: 1,
          room_close_time: 1,
          room_bet_close_time: 1,
          room_status: 1,
          winner_option_details: 1,
          room_type: 1,
          room_period: 1,
          outcome: 1,
        },
      },
    ]),
    FiveDRoom.countDocuments(match),
  ]);
  res.status(StatusCodes.OK).json({
    message: "Latest room records fetched successfully.",
    data,
    pagination: { totalRooms, totalPages: Math.ceil(totalRooms / pageSize), currentPage: page, pageSize },
    status: true,
  });
};

module.exports = { room, options, betting, fetchResult, myGames, gameHistory };
