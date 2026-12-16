const { StatusCodes } = require("http-status-codes");

const { withLock } = require("../../../core/keyed-lock");
const GoalRound = require("../../../models/games/goal/round.model");
const { configOf, updateConfig } = require("../../../services/game-config.service");
const wallet = require("../../../services/wallet.service");
const { betRef, newBetId } = require("../../../services/bets.service");
const { COLUMNS, DIFFICULTIES, ROWS, ladder, layDefenders, multiplierAfter } = require("./goal.math");

const KEY = "goal";
const BAD = (res, message) => res.status(StatusCodes.BAD_REQUEST).json({ status: false, message });

/** What the player sees: the defenders only once the game is over. */
const view = (round) =>
  round && {
    _id: round._id,
    status: round.status,
    amount: round.amount,
    difficulty: round.difficulty,
    cleared: round.cleared,
    path: round.path,
    multiplier: round.multiplier,
    win: wallet.round2(round.amount * round.multiplier),
    next: round.status === "active" && round.cleared < COLUMNS ? multiplierAfter(round.difficulty, round.cleared + 1, round.rtp) : null,
    ladder: ladder(round.difficulty, round.rtp),
    payout: round.payout,
    defenders: round.status === "active" ? null : round.defenders,
  };

const config = async (req, res) => {
  const c = await configOf(KEY);
  res.json({
    status: true,
    data: {
      enabled: c.enabled,
      rtp: c.rtp,
      min_bet: c.min_bet,
      max_bet: c.max_bet,
      max_win: c.max_win,
      rows: ROWS,
      columns: COLUMNS,
      difficulties: Object.fromEntries(Object.entries(DIFFICULTIES).map(([key, defenders]) => [key, { defenders, ladder: ladder(key, c.rtp) }])),
    },
  });
};

const active = async (req, res) => {
  const round = await GoalRound.findOne({ user: req.user.userId, status: "active" }).lean();
  res.json({ status: true, data: view(round) });
};

/** POST start `{ amount, difficulty }`. */
const start = async (req, res) => {
  const userId = req.user.userId;
  const c = await configOf(KEY);
  if (!c.enabled) return BAD(res, "Goal is closed right now.");
  const amount = Number(req.body.amount);
  const difficulty = String(req.body.difficulty ?? "");
  if (!DIFFICULTIES[difficulty]) return BAD(res, "Pick easy, medium or hard.");
  if (!(amount > 0) || wallet.round2(amount) !== amount) return BAD(res, "Enter a valid amount.");
  if (amount < c.min_bet) return BAD(res, `Minimum bet is ₹${c.min_bet}.`);
  if (amount > c.max_bet) return BAD(res, `Maximum bet is ₹${c.max_bet}.`);
  if (amount * multiplierAfter(difficulty, 1, c.rtp) > c.max_win) return BAD(res, `The most a bet can win is ₹${c.max_win}; lower the bet.`);

  return withLock(`bet:${userId}`, async () => {
    if (await GoalRound.exists({ user: userId, status: "active" })) return BAD(res, "Finish your current game first.");
    const available = await wallet.availableForBet(userId, amount);
    if (available === false) return res.status(StatusCodes.UNAUTHORIZED).json({ status: false, message: "Access Denied" });
    if (available < amount) return BAD(res, "Balance insufficient.");
    const roundId = newBetId();
    const debit = await wallet.debit(userId, amount, "bet_amount", { game: "goal", bet: betRef(GoalRound, roundId) });
    if (!debit.status) return BAD(res, debit.message);
    const round = await GoalRound.create({ _id: roundId, user: userId, amount, rtp: c.rtp, difficulty, defenders: layDefenders(difficulty) });
    res.json({ status: true, data: view(round.toObject()) });
  });
};

const collectRound = async (round) => {
  const payout = wallet.round2(round.amount * round.multiplier);
  const done = await GoalRound.findOneAndUpdate({ _id: round._id, status: "active", cleared: round.cleared }, { $set: { status: "collected", payout } }, { new: true }).lean();
  if (done && payout > 0) await wallet.credit(done.user, payout, "winning_amount", true, { game: "goal", bet: betRef(GoalRound, done._id) });
  return done;
};

/**
 * POST kick `{ row, column }`: moves the ball into `row` of the next
 * column. `column` must be that column (0-based), so a repeated click or a
 * retried request can never kick twice.
 */
const kick = async (req, res) => {
  const userId = req.user.userId;
  const row = Number(req.body.row);
  const column = Number(req.body.column);
  if (!Number.isInteger(row) || row < 0 || row >= ROWS) return BAD(res, "Pick a row.");
  if (!Number.isInteger(column)) return BAD(res, "Missing column.");
  const c = await configOf(KEY);
  return withLock(`goal:${userId}`, async () => {
    const round = await GoalRound.findOne({ user: userId, status: "active" }).lean();
    if (!round) return BAD(res, "No game in play.");
    if (column !== round.cleared) return BAD(res, "The ball has already moved; refresh.");
    const next = multiplierAfter(round.difficulty, round.cleared + 1, round.rtp);
    if (round.amount * next > c.max_win) return BAD(res, `That would pass the ₹${c.max_win} maximum win; collect instead.`);

    const blocked = round.defenders[round.cleared].includes(row);
    const update = blocked
      ? { $set: { status: "lost", multiplier: 0 }, $push: { path: row } }
      : { $set: { multiplier: next }, $inc: { cleared: 1 }, $push: { path: row } };
    let updated = await GoalRound.findOneAndUpdate({ _id: round._id, status: "active", cleared: round.cleared }, update, { new: true }).lean();
    if (!updated) return BAD(res, "The game changed; refresh.");
    // The goal, or no further kick allowed under the maximum win: pay out.
    if (updated.status === "active") {
      const reachedGoal = updated.cleared >= COLUMNS;
      const capped = !reachedGoal && updated.amount * multiplierAfter(updated.difficulty, updated.cleared + 1, updated.rtp) > c.max_win;
      if (reachedGoal || capped) updated = (await collectRound(updated)) ?? updated;
    }
    res.json({ status: true, data: { ...view(updated), blocked } });
  });
};

/** POST collect: pays the win so far (after at least one cleared column). */
const collect = async (req, res) => {
  const userId = req.user.userId;
  return withLock(`goal:${userId}`, async () => {
    const round = await GoalRound.findOne({ user: userId, status: "active" }).lean();
    if (!round) return BAD(res, "No game in play.");
    if (round.cleared === 0) return BAD(res, "Clear a column first.");
    const done = await collectRound(round);
    if (!done) return BAD(res, "Already settled.");
    res.json({ status: true, data: view(done) });
  });
};

const history = async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const rows = await GoalRound.find({ user: req.user.userId, status: { $ne: "active" } })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select("amount difficulty status cleared multiplier payout createdAt")
    .lean();
  res.json({ status: true, data: rows });
};

// ---- Admin ----
const adminConfig = async (req, res) => res.json({ status: true, data: await configOf(KEY, { fresh: true }) });
const adminUpdate = async (req, res) => {
  const { error, data } = await updateConfig(KEY, req.body);
  if (error) return BAD(res, error);
  res.json({ status: true, message: "Settings saved", data });
};
const adminGames = async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const settled = { status: { $ne: "active" } };
  const [rows, total, [totals]] = await Promise.all([
    GoalRound.find(settled).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate("user", "name mobile").select("-defenders").lean(),
    GoalRound.countDocuments(settled),
    GoalRound.aggregate([{ $match: settled }, { $group: { _id: null, games: { $sum: 1 }, staked: { $sum: "$amount" }, paid: { $sum: "$payout" } } }]),
  ]);
  res.json({
    status: true,
    data: rows,
    page,
    totalPages: Math.ceil(total / limit),
    summary: { games: totals?.games ?? 0, staked: wallet.round2(totals?.staked ?? 0), paid: wallet.round2(totals?.paid ?? 0), rtp: totals?.staked ? totals.paid / totals.staked : null },
  });
};

module.exports = { config, active, start, kick, collect, history, adminConfig, adminUpdate, adminGames };
