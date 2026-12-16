const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const { hasErrors, rejectForm } = require("../../../core/http");
const { withLock } = require("../../../core/keyed-lock");
const { addNumericFilters, createdAtRange, pagination } = require("../../../core/list-query");
const { distributeBetCommission } = require("../../../services/commission.service");
const wallet = require("../../../services/wallet.service");
const { betTags, newBetId } = require("../../../services/bets.service");
const K3Betting = require("../../../models/games/k3/betting.model");
const K3Option = require("../../../models/games/k3/option.model");
const K3Room = require("../../../models/games/k3/room.model");
const K3RoomCommission = require("../../../models/games/k3/room-commission.model");
const { gameSetting, platformCharge } = require("../shared/round-bet");
const { betRowsPipeline } = require("../shared/round-history");
const { activeRoomFilter, formattedTimes } = require("../shared/round-room");
const { OPTION_IDS, selectionsFor } = require("./k3.rules");
const { rounds } = require("./k3.service");

const MESSAGE = "Validation Error occurred.";
const reject = (res, formErrors) => rejectForm(res, formErrors, MESSAGE);

const room = async (req, res) => {
  const { type } = req.query;
  const round = type ? await rounds.currentRoom(type) : null;
  if (!round) return res.status(StatusCodes.UNAVAILABLE_FOR_LEGAL_REASONS).json({ status: false, message: "Unavailable for legal reasons" });
  res.status(StatusCodes.OK).json({ message: "Room Detail", data: round, status: true, formattedData: formattedTimes(round) });
};

const options = async (req, res) => {
  const data = await K3Option.find({}).sort({ id: 1 }).select("-_id -__v -createdAt -updatedAt");
  res.status(StatusCodes.OK).json({ message: "Options list", data, status: true });
};

/**
 * POST betting: `{ option: [ids], select_format: [{ <id>: [choices] }],
 * amount, room, room_type }`. Each choice is a separate bet of `amount`
 * (options that need no choice are one bet); the total is debited at once.
 */
const betting = async (req, res) => {
  const userId = req.user.userId;
  const { option, amount, room, room_type } = req.body;
  const formats = Array.isArray(req.body.select_format) ? req.body.select_format : [];

  const formErrors = {};
  if (!amount) formErrors.amount = "Amount is required.";
  else if (isNaN(Number(amount)) || amount <= 0) formErrors.amount = "Amount is not valid.";
  if (!Array.isArray(option) || option.length === 0) formErrors.option = "Option is required and should be an array.";
  else if (option.some((id) => !OPTION_IDS.includes(Number(id)))) formErrors.option = "One or more options are not valid.";
  if (!room) formErrors.room = "Room is required.";
  else if (isNaN(Number(room))) formErrors.room = "Room is not valid.";
  if (!room_type) formErrors.room_type = "Room type is required.";
  if (hasErrors(formErrors)) return reject(res, formErrors);

  const setting = await gameSetting({ game_slug: "k3lotre", game_type: room_type });
  if (setting.min_betting_amount > amount) return reject(res, { amount: `Minimum bet amount is ₹ ${setting.min_betting_amount}.` });

  const picks = [];
  for (const id of option.map(Number)) {
    const entry = formats.find((format) => format && format[id] !== undefined);
    if (!entry) return reject(res, { option: `Select format for option ${id} is missing.` });
    const selections = selectionsFor(id, entry[id]);
    if (selections.length === 0) return reject(res, { option: `Select at least one choice for option ${id}.` });
    for (const selection of selections) picks.push({ optionId: id, selection });
  }

  return withLock(`bet:${userId}`, async () => {
    const now = Date.now();
    const round = await K3Room.findOne({ room_id: room, room_type, ...activeRoomFilter(now) });
    if (!round) return reject(res, { room: "Room does not exist." });
    if (round.room_bet_close_time < now) return reject(res, { room: "Room has closed for betting." });

    const total = wallet.round2(Number(amount) * picks.length);
    const available = await wallet.availableForBet(userId, total);
    if (available === false) return res.status(StatusCodes.UNAUTHORIZED).json({ message: "Access Denied", status: false });
    if (available < total) return reject(res, { amount: "Balance insufficient to play game." });
    // Each pick is its own bet with its own stake entry.
    const betIds = picks.map(() => newBetId());
    const debit = await wallet.debitEach(userId, betIds.map((id) => ({ amount: Number(amount), options: betTags(K3Betting, id) })));
    if (!debit.status) return reject(res, { amount: debit.message });

    const charge = platformCharge(Number(amount), setting);
    const stake = wallet.round2(Number(amount) - charge);
    await K3Betting.insertMany(
      picks.map((pick, i) => ({
        _id: betIds[i],
        room_id: round._id,
        user_id: userId,
        choose_option_id: pick.optionId,
        select_format: pick.selection,
        bet_amount: stake,
        platform_service_amt: charge,
      }))
    );

    if (setting.referral_bet_commission_status) {
      await distributeBetCommission({
        game: "k3lotre",
        bettorId: userId,
        betAmount: wallet.round2(stake * picks.length),
        maxLevels: setting.referral_bet_commission_level,
        roomId: round._id,
        RoomCommission: K3RoomCommission,
      });
    }
    res.status(StatusCodes.OK).json({ message: "Bet has been placed successfully.", status: true });
  });
};

// The round's result and how the player did on it.
const fetchResult = async (req, res) => {
  const { room_id, room_type } = req.query;
  const round = await K3Room.findOne({ room_id: Number(room_id), room_type });
  if (!round) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Room not found." });
  if (round.winner_option.length === 0) {
    return res.status(StatusCodes.OK).json({ status: true, is_declared: false, message: "Result Is Not Declared Yet!.." });
  }

  const [bets, winnerOptions] = await Promise.all([
    K3Betting.find({ room_id: round._id, user_id: req.user.userId }).select("winning_amt"),
    K3Option.find({ id: { $in: round.winner_option } }),
  ]);
  const totalWin = wallet.round2(bets.reduce((sum, bet) => sum + (bet.winning_amt || 0), 0));
  res.status(StatusCodes.OK).json({
    status: true,
    result: {
      room_id: round.room_id,
      is_declared: true,
      is_play: bets.length > 0,
      is_win: totalWin > 0,
      total_win_amount: totalWin,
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
  const createdAt = createdAtRange(req.query);
  if (createdAt) filter.createdAt = createdAt;
  addNumericFilters(filter, req.query.numericFilters, ["winning_amt", "platform_service_amt", "bet_amount"]);

  const pipeline = [...betRowsPipeline({ rooms: "k3lotrerooms", options: "k3lotreoptions", extraFields: { select_format: 1 } }), { $match: filter }];
  const { page, limit, skip } = pagination(req.query);
  let query = K3Betting.aggregate(pipeline).sort(req.query.sort ? req.query.sort.split(",").join(" ") : "-createdAt");
  if (req.query.fields) query = query.project(req.query.fields.split(",").join(" "));
  const [data, [count]] = await Promise.all([query.skip(skip).limit(limit), K3Betting.aggregate([...pipeline, { $count: "total" }])]);

  const total = count?.total ?? 0;
  const totalPages = Math.ceil(total / limit);
  res.status(StatusCodes.OK).json({
    message: "Game List",
    status: true,
    data,
    pagination: {
      total,
      totalPages,
      currentPage: page,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
      nextPage: page < totalPages ? page + 1 : null,
      previousPage: page > 1 ? page - 1 : null,
    },
  });
};

// Settled rounds of one type, newest first.
const gameHistory = async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const pageSize = parseInt(req.query.pageSize, 10) || 10;
  const match = { room_type: req.query.room_type, "winner_option.0": { $exists: true } };
  const [data, totalRooms] = await Promise.all([
    K3Room.aggregate([
      { $match: match },
      { $sort: { createdAt: -1 } },
      { $skip: (page - 1) * pageSize },
      { $limit: pageSize },
      { $lookup: { from: "k3lotreoptions", localField: "winner_option", foreignField: "id", as: "winner_option_details" } },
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
    K3Room.countDocuments(match),
  ]);
  res.status(StatusCodes.OK).json({
    message: "Latest room records fetched successfully.",
    data,
    pagination: { totalRooms, totalPages: Math.ceil(totalRooms / pageSize), currentPage: page, pageSize },
    status: true,
  });
};

module.exports = { room, options, betting, fetchResult, myGames, gameHistory };
