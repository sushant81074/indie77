const { StatusCodes } = require("http-status-codes");

const { withLock } = require("../../../core/keyed-lock");
const { getKey } = require("../../../core/redis");
const wallet = require("../../../services/wallet.service");
const { betRef, newBetId } = require("../../../services/bets.service");
const AviatorBet = require("../../../models/games/aviator/bet.model");
const AviatorDemoBet = require("../../../models/games/aviator/demo-bet.model");
const AviatorPlay = require("../../../models/games/aviator/play.model");
const AviatorRound = require("../../../models/games/aviator/total-bets.model");
const { KEYS, readState, currentGame, updateShowcase, round2 } = require("./aviator.state");
const { MAX_CRASH, MIN_AUTO_CASHOUT } = require("../crash/crash.math");

// A cash-out may lag the live multiplier by a tick, never lead it.
const CASHOUT_TOLERANCE = 0.01;

// POST new-game: opens a play-history record for the next game id.
const newGame = async (req, res) => {
  const last = await AviatorRound.findOne().sort({ gameId: -1 });
  const data = await AviatorRound.create({ gameId: (last ? last.gameId : 0) + 1 });
  res.status(201).json({ success: true, message: "Aviator play history created successfully", data });
};

const playGame = async (req, res) => res.status(StatusCodes.OK).json(await currentGame());

const placeBet = async (userId, amount, game, autoCashout = null) => {
  const gameId = Number(game.gameId);
  const betId = newBetId();
  const debit = await wallet.debit(userId, amount, "bet_amount", { mainWallet: true, game: "aviator", bet: betRef(AviatorBet, betId) });
  if (!debit.status) return { status: StatusCodes.BAD_REQUEST, body: { success: false, message: "Insufficient wallet balance" } };

  const bet = await AviatorBet.create({ _id: betId, userId, bettingAmount: amount, gameId, autoCashout });
  // Round totals for the admin; bets never move the crash point (drawn fairly per flight).
  await AviatorRound.updateOne(
    { gameId },
    { $inc: { totalBets: 1, totalAmount: amount, withoutWinnings: 1 }, $push: { betSequence: amount } },
    { upsert: true }
  );
  return { status: StatusCodes.OK, body: { success: true, message: "Aviator betting details created successfully", data: bet } };
};

// A bet is picked by its id when the panel knows it, else by its amount.
const pick = (userId, gameId, amount, betId) =>
  betId ? { _id: betId, userId, gameId } : { userId, gameId, bettingAmount: amount };

const cashOut = async (userId, amount, multiplier, game, betId) => {
  const gameId = Number(game.gameId);
  const state = await readState();
  if (!(multiplier > 1)) return { status: StatusCodes.BAD_REQUEST, body: { success: false, message: "Multiply numbers cannot be empty" } };
  if (multiplier > state.multiplier + CASHOUT_TOLERANCE) {
    return { status: StatusCodes.BAD_REQUEST, body: { success: false, message: "Cashout multiplier is ahead of the plane." } };
  }

  const stake = betId ? (await AviatorBet.findOne({ _id: betId, userId }).select("bettingAmount").lean())?.bettingAmount : amount;
  if (!stake) return { status: StatusCodes.NOT_FOUND, body: { success: false, message: "No valid betting details found for cashout" } };
  const winning = round2(stake * multiplier);
  const bet = await AviatorBet.findOneAndUpdate(
    { ...pick(userId, gameId, amount, betId), cahsoutBeforeFlewAway: false, refunded: { $ne: true } },
    { $set: { cahsoutBeforeFlewAway: true, multiplyNumber: multiplier, winingAmount: winning } },
    { new: true }
  );
  if (!bet) return { status: StatusCodes.NOT_FOUND, body: { success: false, message: "No valid betting details found for cashout" } };

  await AviatorRound.updateOne({ gameId }, { $inc: { withoutWinnings: -1, totalWinningsAmount: winning, totalAmount: -winning } });

  // The crash point stays secret until the plane flies away (a player with a
  // second bet could otherwise time it), so it is not in this reply.
  await wallet.credit(userId, winning, "winning_amount", true, { game: "aviator", bet: betRef(AviatorBet, bet._id) });
  return { status: StatusCodes.OK, body: { success: true, message: "Cashout successful", data: bet } };
};

// Takes back a bet before take-off (the player cancelled it or left the
// game): the stake is refunded and the bet can no longer be cashed out.
const cancelBet = async (userId, amount, game, betId) => {
  const gameId = Number(game.gameId);
  const bet = await AviatorBet.findOneAndUpdate(
    { ...pick(userId, gameId, amount, betId), cahsoutBeforeFlewAway: false, refunded: { $ne: true } },
    { $set: { refunded: true } },
    { sort: { createdAt: -1 }, new: true }
  );
  if (!bet) return { status: StatusCodes.NOT_FOUND, body: { success: false, message: "No bet to cancel in this round." } };
  await AviatorRound.updateOne({ gameId }, { $inc: { totalBets: -1, totalAmount: -bet.bettingAmount, withoutWinnings: -1 } });
  const refund = await wallet.credit(userId, bet.bettingAmount, "bet_refund", true, { game: "aviator", bet: betRef(AviatorBet, bet._id) });
  return { status: StatusCodes.OK, body: { success: true, message: "Bet cancelled", data: bet, wallet: refund?.balance } };
};

/**
 * POST betting `{ type: "bet" | "cancel" | "cashout", betAmount, multiplyNumbers?, autoCashout?, betId? }`:
 * bets are taken (and can be cancelled) while the round waits, cash-outs
 * while it flies. A
 * player's requests are handled one at a time.
 */
const betting = async (req, res) => {
  const { type } = req.body;
  const amount = Number(req.body.betAmount);
  if (!(amount > 0)) return res.status(StatusCodes.BAD_REQUEST).json({ success: false, message: "Bet Amount Is not Correct" });
  const userId = req.user.userId;
  const betId = typeof req.body.betId === "string" && /^[a-f\d]{24}$/i.test(req.body.betId) ? req.body.betId : null;
  const auto = req.body.autoCashout == null || req.body.autoCashout === "" ? null : Number(req.body.autoCashout);
  if (type === "bet" && auto != null && (!(auto >= MIN_AUTO_CASHOUT && auto <= MAX_CRASH) || round2(auto) !== auto)) {
    return res.status(StatusCodes.BAD_REQUEST).json({ success: false, message: `Auto cash-out must be ${MIN_AUTO_CASHOUT.toFixed(2)}x or more.` });
  }

  const result = await withLock(`aviator:${userId}`, async () => {
    const game = await AviatorPlay.findOne();
    if (!game) return { status: StatusCodes.BAD_REQUEST, body: { success: false, message: "Invalid request." } };
    if (type === "bet" && game.gameStage === "waiting") return placeBet(userId, amount, game, auto);
    if (type === "cancel") {
      if (game.gameStage !== "waiting") return { status: StatusCodes.BAD_REQUEST, body: { success: false, message: "The plane has taken off." } };
      return cancelBet(userId, amount, game, betId);
    }
    if (type === "cashout" && game.gameStage === "play" && (await readState()).cashoutAllowed) {
      return cashOut(userId, amount, Number(req.body.multiplyNumbers), game, betId);
    }
    return { status: StatusCodes.BAD_REQUEST, body: { success: false, message: "Invalid request." } };
  });
  res.status(result.status).json(result.body);
};

// Crash points of the last 21 finished rounds.
const playHistory = async (req, res) => {
  const data = await AviatorRound.find().sort({ createdAt: -1 }).skip(1).limit(30).select("flyRange");
  res.status(StatusCodes.OK).json({ success: true, message: "Aviator History Fetched SuccessFully", data });
};

const showcase = async (req, res) => {
  const { stateType, gameId, multiplyNumber } = req.body;
  await updateShowcase(stateType, gameId, Number(multiplyNumber));
  res.status(StatusCodes.OK).json({ status: true });
};

const latestBets = async (req, res) => {
  const { userId } = req.user;
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 10;
  const [total, bets] = await Promise.all([
    AviatorBet.countDocuments({ userId }),
    AviatorBet.find({ userId }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
  ]);
  const totalPages = Math.ceil(total / limit);
  res.json({
    status: true,
    message: "Bets Fetched Sucessfully",
    bets,
    nextPage: page < totalPages ? `/aviator/latestBets/${userId}?page=${page + 1}&limit=${limit}` : null,
    prevPage: page > 1 ? `/aviator/latestBets/${userId}?page=${page - 1}&limit=${limit}` : null,
    totalPages,
  });
};

const PERIODS = {
  today: () => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    return [start, end];
  },
  month: () => {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    end.setHours(23, 59, 59, 999);
    return [new Date(now.getFullYear(), now.getMonth(), 1), end];
  },
  year: () => {
    const year = new Date().getFullYear();
    return [new Date(year, 0, 1), new Date(year, 11, 31, 23, 59, 59, 999)];
  },
};

// Biggest showcase cash-outs of the day, month or year.
const topBets = async (req, res) => {
  const period = PERIODS[req.query.type];
  if (!period) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Invalid type parameter" });
  const [start, end] = period();
  const data = await AviatorDemoBet.aggregate([
    { $unwind: "$demoDataArr" },
    { $match: { "demoDataArr.multiplyNumber": { $exists: true }, createdAt: { $gte: start, $lt: end } } },
    { $sort: { "demoDataArr.multiplyNumber": -1 } },
    { $limit: 10 },
  ]);
  res.json({ status: true, message: "Bets Fetched Sucessfully", data });
};

module.exports = { newGame, playGame, betting, playHistory, showcase, latestBets, topBets };
