const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const wallet = require("../../../services/wallet.service");
const { betRef } = require("../../../services/bets.service");
const MinesBet = require("../../../models/games/mines/bet.model");
const MinesSetting = require("../../../models/games/mines/setting.model");

/**
 * POST betting: retired. This version of Mines decided the whole outcome at
 * the bet and sent it to the browser (`loc`), so a player could read it
 * before clicking a tile. Mines is played at /arcade/mines, which keeps the
 * layout on the server until the game ends. Bets already open can still
 * cash out below.
 */
const startBet = async (req, res) => res.status(StatusCodes.GONE).json({ status: false, message: "This version of Mines has moved. Play Mines in the lobby." });

/**
 * POST do-cashOut `{ betId, multipicationNumberRange }`: the multipliers the
 * player revealed, which must be a prefix of the bet's winning sequence.
 * Pays the stake back plus stake × each multiplier, once.
 */
const cashOut = async (req, res) => {
  const { betId, multipicationNumberRange: revealed } = req.body;
  if (!betId || !Array.isArray(revealed)) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Some parameters are missing!", status: false });
  if (!mongoose.isValidObjectId(betId)) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Bet not found!", status: false });

  const bet = await MinesBet.findOne({ _id: betId, userId: req.user.userId });
  if (!bet) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Bet not found!", status: false });
  if (bet.is_cashout) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Already cashed out!", status: false });

  const sequence = bet.multiple_percentage_sequence ?? [];
  const valid =
    bet.is_win &&
    revealed.length > 0 &&
    revealed.length <= sequence.length &&
    revealed.every((multiplier, index) => typeof multiplier === "number" && sequence[index] === multiplier);
  if (!valid) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Invalid cashout request", status: false });

  const winAmount = wallet.round2(revealed.reduce((sum, multiplier) => sum + bet.bet_amount * multiplier, 0));
  const totalPayout = wallet.round2(bet.bet_amount + winAmount);
  const claimed = await MinesBet.findOneAndUpdate({ _id: bet._id, is_cashout: false }, { $set: { is_cashout: true, payout: totalPayout } });
  if (!claimed) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Already cashed out!", status: false });

  await wallet.credit(req.user.userId, totalPayout, "winning_amount", true, { game: "mines-classic", bet: betRef(MinesBet, bet._id) });
  res.status(StatusCodes.OK).json({ message: "Cashout Successful", status: true, winAmount, totalPayout });
};

const optionList = async (req, res) => {
  const { game_option } = req.query;
  if (!game_option) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Game option parameter is required", status: false });
  const data = await MinesSetting.findOne({ bet_option: game_option }).select("multipication_sequense reserveFund");
  if (!data) return res.status(StatusCodes.BAD_REQUEST).json({ message: "Mines multiplication list is not available", status: false });
  res.status(StatusCodes.OK).json({ message: "Mine list fetched successfully", status: true, data });
};

const latestBets = async (req, res) => {
  // Never the stored outcome of a bet still open.
  const data = await MinesBet.find({ userId: req.user.userId }).sort({ createdAt: -1 }).limit(10).select("-multiple_percentage_sequence -is_win").lean();
  res.json({ status: true, data });
};

module.exports = { startBet, cashOut, optionList, latestBets };
