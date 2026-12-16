const { StatusCodes } = require("http-status-codes");

const { hasErrors } = require("../../../core/http");
const { withLock } = require("../../../core/keyed-lock");
const wallet = require("../../../services/wallet.service");
const { betRef, newBetId } = require("../../../services/bets.service");
const PlinkoBet = require("../../../models/games/plinko/bet.model");
const PlinkoOption = require("../../../models/games/plinko/option.model");
const PlinkoReserveFund = require("../../../models/games/plinko/reserve-fund.model");
const PlinkoSetting = require("../../../models/games/plinko/setting.model");
const { RISKS, ROWS, RTP, TABLES, drop, maxMultiplier, normaliseRisk } = require("./plinko.engine");

const DEFAULT_ROWS = 16;
const LIMITS = { min_bet: 10, max_bet: 10000, max_payout: 1000000 };

const pad = (value) => String(value).padStart(2, "0");
const formatDate = (date) => {
  const d = new Date(date);
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const limitsOf = (setting) => Object.fromEntries(Object.entries(LIMITS).map(([key, fallback]) => [key, setting?.[key] ?? fallback]));
const reject = (res, formErrors) => res.status(StatusCodes.BAD_REQUEST).json({ message: "Validation Error occurs.", formErrors, status: false });

/** GET config: the boards, their payout tables and the bet limits. */
const config = async (req, res) => {
  const setting = await PlinkoSetting.findOne().lean();
  res.status(StatusCodes.OK).json({
    status: true,
    data: { rtp: RTP, rows: ROWS, defaultRows: DEFAULT_ROWS, risks: RISKS, tables: TABLES, enabled: setting?.game_status !== false, ...limitsOf(setting) },
  });
};

/**
 * POST betting `{ amount, risk | betType, rows }`. `risk` is low/medium/high
 * (the old betType colours green/yellow/red still work) and `rows` 8-16
 * (default 16). The stake is debited, the drop decided and its payout
 * credited at once; the response has the ball's `path` for the animation.
 */
const startBet = async (req, res) => {
  const userId = req.user.userId;
  const amount = Number(req.body.amount);
  const risk = normaliseRisk(req.body.risk ?? req.body.betType);
  const rows = req.body.rows == null || req.body.rows === "" ? DEFAULT_ROWS : Number(req.body.rows);

  const setting = await PlinkoSetting.findOne();
  if (!setting || setting.game_status === false) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Plinko is not available right now." });
  const limits = limitsOf(setting);

  const formErrors = {};
  if (!req.body.amount) formErrors.amount = "Amount is required.";
  else if (!(amount > 0) || wallet.round2(amount) !== amount) formErrors.amount = "Amount is not a valid.";
  else if (amount < limits.min_bet) formErrors.amount = `Minimum bet is ₹${limits.min_bet}.`;
  else if (amount > limits.max_bet) formErrors.amount = `Maximum bet is ₹${limits.max_bet}.`;
  if (!risk) formErrors.risk = "Risk must be low, medium or high.";
  if (!ROWS.includes(rows)) formErrors.rows = `Rows must be between ${ROWS[0]} and ${ROWS[ROWS.length - 1]}.`;
  if (!hasErrors(formErrors) && amount * maxMultiplier(rows, risk) > limits.max_payout) {
    formErrors.amount = `The most a drop can pay is ₹${limits.max_payout}; lower the bet or the risk.`;
  }
  if (hasErrors(formErrors)) return reject(res, formErrors);

  return withLock(`bet:${userId}`, async () => {
    const available = await wallet.availableForBet(userId, amount);
    if (available === false) return res.status(StatusCodes.UNAUTHORIZED).json({ message: "Access Denied", status: false });
    if (available < amount) return reject(res, { amount: "Balance insufficent to play game." });
    const betId = newBetId();
    const tags = { game: "plinko", bet: betRef(PlinkoBet, betId) };
    const debit = await wallet.debit(userId, amount, "bet_amount", tags);
    if (!debit.status) return reject(res, { amount: debit.message });

    const result = drop(rows, risk);
    const payout = wallet.round2(amount * result.multiplier);
    const bet = await PlinkoBet.create({
      _id: betId,
      userId,
      bet_amount: amount,
      betType: risk,
      risk,
      rows,
      path: result.path,
      slot: result.slot,
      multiple_percentage: result.multiplier,
      payout,
      is_win: payout >= amount,
    });
    if (payout > 0) await wallet.credit(userId, payout, "winning_amount", true, tags);

    // The stake goes into the reserve fund and the payout comes out of it.
    const change = wallet.round2(amount - payout);
    const before = await PlinkoSetting.findOneAndUpdate({ _id: setting._id }, [{ $set: { reserveFund: { $round: [{ $add: [{ $ifNull: ["$reserveFund", 0] }, change] }, 2] } } }], { new: false });
    await PlinkoReserveFund.create({ betId: bet._id, betAmount: amount, beforeBetReserveAmount: before.reserveFund, afterBetReserveAmount: wallet.round2((before.reserveFund ?? 0) + change) });

    res.status(StatusCodes.OK).json({
      status: true,
      message: "Bet Add SuccessFully",
      betId: bet._id,
      rows,
      risk,
      path: result.path,
      slot: result.slot,
      loc: result.slot,
      multiplier: result.multiplier,
      winAmount: payout,
    });
  });
};

const history = async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  const bets = await PlinkoBet.find({ userId: req.user.userId }).sort({ createdAt: -1 }).limit(limit).select("createdAt bet_amount multiple_percentage betType risk rows slot payout is_win");
  res.status(StatusCodes.OK).json({
    status: true,
    message: "Bet History Fetched Successfully",
    data: bets.map((bet) => ({
      _id: bet._id,
      createdAt: formatDate(bet.createdAt),
      bet_amount: bet.bet_amount,
      multiple_percentage: bet.multiple_percentage,
      betType: bet.betType,
      risk: bet.risk ?? normaliseRisk(bet.betType),
      rows: bet.rows,
      slot: bet.slot,
      is_win: bet.is_win,
      win_amount: bet.payout ?? (bet.is_win ? wallet.round2(bet.bet_amount * bet.multiple_percentage) : 0),
    })),
  });
};

const optionList = async (req, res) => {
  const data = await PlinkoOption.find();
  if (data.length === 0) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Uff!! Option Are Not Available" });
  res.status(StatusCodes.OK).json({ status: true, message: "Options Fetched SuccessFully", data });
};

module.exports = { config, startBet, history, optionList };
