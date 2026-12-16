const { StatusCodes } = require("http-status-codes");

const random = require("../../../core/random");
const { withLock } = require("../../../core/keyed-lock");
const LinesBet = require("../../../models/games/lines/bet.model");
const { configOf, updateConfig } = require("../../../services/game-config.service");
const wallet = require("../../../services/wallet.service");
const { betRef, newBetId } = require("../../../services/bets.service");
const { MAX_LINES, MAX_MULTIPLIER, MAX_TARGET, MIN_MULTIPLIER, MIN_TARGET, multiplierFor, targetsError } = require("./lines.math");

const KEY = "lines";
const BAD = (res, message) => res.status(StatusCodes.BAD_REQUEST).json({ status: false, message });

const config = async (req, res) => {
  const c = await configOf(KEY);
  res.json({
    status: true,
    data: { enabled: c.enabled, rtp: c.rtp, min_bet: c.min_bet, max_bet: c.max_bet, max_win: c.max_win, max_lines: MAX_LINES, min_target: MIN_TARGET, max_target: MAX_TARGET, min_multiplier: MIN_MULTIPLIER, max_multiplier: MAX_MULTIPLIER },
  });
};

/** POST bet `{ amount, targets: [t1, t2?, t3?] }`: draws each line at once. */
const bet = async (req, res) => {
  const userId = req.user.userId;
  const c = await configOf(KEY);
  if (!c.enabled) return BAD(res, "Lines is closed right now.");
  const amount = Number(req.body.amount);
  const targets = Array.isArray(req.body.targets) ? req.body.targets.map(Number) : null;
  if (!(amount > 0) || wallet.round2(amount) !== amount) return BAD(res, "Enter a valid amount.");
  if (amount < c.min_bet) return BAD(res, `Minimum bet is ₹${c.min_bet}.`);
  if (amount > c.max_bet) return BAD(res, `Maximum bet is ₹${c.max_bet}.`);
  const error = targetsError(targets, c.rtp);
  if (error) return BAD(res, error);
  const multiplier = multiplierFor(c.rtp, targets);
  if (amount * multiplier > c.max_win) return BAD(res, `The most a bet can win is ₹${c.max_win}; lower the bet or a target.`);

  return withLock(`bet:${userId}`, async () => {
    const available = await wallet.availableForBet(userId, amount);
    if (available === false) return res.status(StatusCodes.UNAUTHORIZED).json({ status: false, message: "Access Denied" });
    if (available < amount) return BAD(res, "Balance insufficient.");
    const betId = newBetId();
    const tags = { game: "lines", bet: betRef(LinesBet, betId) };
    const debit = await wallet.debit(userId, amount, "bet_amount", tags);
    if (!debit.status) return BAD(res, debit.message);

    const values = targets.map(() => random.integer(1, 100));
    const won = values.every((value, i) => value >= targets[i]);
    const payout = won ? wallet.round2(amount * multiplier) : 0;
    const row = await LinesBet.create({ _id: betId, user: userId, amount, targets, values, multiplier, won, payout });
    if (payout > 0) await wallet.credit(userId, payout, "winning_amount", true, tags);
    res.json({ status: true, data: { betId: row._id, targets, values, multiplier, won, payout } });
  });
};

const history = async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const rows = await LinesBet.find({ user: req.user.userId }).sort({ createdAt: -1 }).limit(limit).lean();
  res.json({ status: true, data: rows });
};

// ---- Admin ----
const adminConfig = async (req, res) => res.json({ status: true, data: await configOf(KEY, { fresh: true }) });
const adminUpdate = async (req, res) => {
  const { error, data } = await updateConfig(KEY, req.body);
  if (error) return BAD(res, error);
  res.json({ status: true, message: "Settings saved", data });
};
const adminBets = async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const [rows, total, [totals]] = await Promise.all([
    LinesBet.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate("user", "name mobile").lean(),
    LinesBet.countDocuments(),
    LinesBet.aggregate([{ $group: { _id: null, bets: { $sum: 1 }, staked: { $sum: "$amount" }, paid: { $sum: "$payout" } } }]),
  ]);
  res.json({
    status: true,
    data: rows,
    page,
    totalPages: Math.ceil(total / limit),
    summary: { bets: totals?.bets ?? 0, staked: wallet.round2(totals?.staked ?? 0), paid: wallet.round2(totals?.paid ?? 0), rtp: totals?.staked ? totals.paid / totals.staked : null },
  });
};

module.exports = { config, bet, history, adminConfig, adminUpdate, adminBets };
