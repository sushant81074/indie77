const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const { withLock } = require("../../../core/keyed-lock");
const GameConfig = require("../../../models/game-config.model");
const CrashBet = require("../../../models/games/crash/bet.model");
const CrashRound = require("../../../models/games/crash/round.model");
const wallet = require("../../../services/wallet.service");
const { betRef, newBetId } = require("../../../services/bets.service");
const { CRASH_GAMES } = require("./crash.games");
const { configOf, forgetConfig, updateConfig } = require("../../../services/game-config.service");
const { emit, isDual, latestRound, pointOf, publicRound, refresh } = require("./crash.engine");
const { GROWTH, MAX_CRASH, MAX_TARGET, MIN_AUTO_CASHOUT, MIN_ODDS, MIN_TARGET, floor2, multiplierAt, predictionOdds, timeToReach } = require("./crash.math");

const HISTORY = 30;
const BAD = (res, message) => res.status(StatusCodes.BAD_REQUEST).json({ status: false, message });

const gameOf = (req, res) => {
  const key = req.params.game;
  if (!CRASH_GAMES[key]) {
    res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Unknown game" });
    return null;
  }
  return key;
};

// "Test Player" → "T***r"; players only see each other masked.
const maskName = (user) => {
  const name = String(user?.name || user?.mobile || "player").replace(/\s+/g, "");
  return name.length <= 2 ? `${name[0]}***` : `${name[0]}***${name[name.length - 1]}`;
};

const publicBet = (bet) => ({
  _id: bet._id,
  player: maskName(bet.user),
  slot: bet.slot,
  ...(bet.line ? { line: bet.line } : {}),
  amount: bet.amount,
  auto_cashout: bet.auto_cashout,
  prediction: bet.prediction?.side ? bet.prediction : null,
  status: bet.status,
  cashout_at: bet.cashout_at,
  payout: bet.payout,
  round_no: bet.round_no,
});

const publicConfig = (key, config) => ({
  key,
  name: CRASH_GAMES[key].name,
  mode: CRASH_GAMES[key].mode,
  enabled: config.enabled,
  rtp: config.rtp,
  min_bet: config.min_bet,
  max_bet: config.max_bet,
  max_win: config.max_win,
  betting_seconds: config.betting_seconds,
  growth: GROWTH,
  max_crash: CRASH_GAMES[key].maxCrash ?? MAX_CRASH,
  min_auto_cashout: MIN_AUTO_CASHOUT,
  ...(CRASH_GAMES[key].mode === "predict" ? { min_target: MIN_TARGET, max_target: MAX_TARGET } : {}),
});

/** Everything a viewer needs: the round, recent crash points and this round's bets. */
const snapshot = async (key) => {
  const [config, round, history] = await Promise.all([
    configOf(key),
    latestRound(key),
    CrashRound.find({ game: key, status: "crashed" }).sort({ round_no: -1 }).limit(HISTORY).select("round_no crash_point crash_point_b -_id").lean(),
  ]);
  const bets = round
    ? await CrashBet.find({ game: key, round_no: round.round_no, status: { $in: ["active", "won", "lost"] } })
        .sort({ amount: -1 })
        .limit(100)
        .populate("user", "name mobile")
        .lean()
    : [];
  return { config: publicConfig(key, config), round: publicRound(round), history, bets: bets.map(publicBet), serverTime: Date.now() };
};

const state = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const data = await snapshot(key);
  const round = data.round;
  // The player's own bets on this round and the next.
  const mine = await CrashBet.find({
    game: key,
    user: req.user.userId,
    round_no: { $in: round ? [round.round_no, round.round_no + 1] : [1] },
    status: { $ne: "cancelled" },
  }).lean();
  res.json({ status: true, data: { ...data, mine: mine.map((bet) => ({ ...publicBet(bet), player: undefined })) } });
};

// The round a bet placed now joins: the open one, or the next if it has taken off.
const roundForBet = (round) => {
  if (!round) return 1;
  const open = round.status === "betting" && Date.now() < new Date(round.betting_ends_at).getTime();
  return open ? round.round_no : round.round_no + 1;
};

/**
 * POST /crash/:game/bet `{ amount, slot, autoCashout }` (classic),
 * `{ amount, slot, line: "a" | "b", autoCashout }` (two lines: each panel can
 * back both, so four bets a round) or `{ amount, slot, side: "over" |
 * "under", target }` (5X Aviator). Bets made after take-off join the next round.
 */
const bet = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const { mode } = CRASH_GAMES[key];
  const userId = req.user.userId;
  const config = await configOf(key);
  if (!config.enabled) return BAD(res, "This game is closed right now.");

  const amount = Number(req.body.amount);
  const slot = Number(req.body.slot ?? 1);
  if (!(amount > 0) || wallet.round2(amount) !== amount) return BAD(res, "Enter a valid amount.");
  if (amount < config.min_bet) return BAD(res, `Minimum bet is ₹${config.min_bet}.`);
  if (amount > config.max_bet) return BAD(res, `Maximum bet is ₹${config.max_bet}.`);
  if (![1, 2].includes(slot)) return BAD(res, "Slot must be 1 or 2.");
  const line = mode === "dual" ? req.body.line : undefined;
  if (mode === "dual" && !["a", "b"].includes(line)) return BAD(res, "Pick Back or Lay.");

  const fields = line ? { line } : {};
  if (mode === "predict") {
    const side = req.body.side;
    const target = Number(req.body.target);
    if (!["over", "under"].includes(side)) return BAD(res, "Pick over or under.");
    if (!(target >= MIN_TARGET && target <= MAX_TARGET) || floor2(target) !== target) return BAD(res, `Target must be ${MIN_TARGET}x to ${MAX_TARGET}x.`);
    const odds = predictionOdds(config.rtp, target)[side];
    if (!(floor2(odds) >= MIN_ODDS)) return BAD(res, "That side pays too little at this target; pick another target.");
    if (amount * odds > config.max_win) return BAD(res, `The most a bet can win is ₹${config.max_win}; lower the bet.`);
    fields.prediction = { side, target, odds };
  } else {
    let auto = req.body.autoCashout == null || req.body.autoCashout === "" ? null : Number(req.body.autoCashout);
    const top = CRASH_GAMES[key].maxCrash ?? MAX_CRASH;
    if (auto != null && (!(auto >= MIN_AUTO_CASHOUT && auto <= top) || floor2(auto) !== auto)) {
      return BAD(res, `Auto cash-out must be ${MIN_AUTO_CASHOUT.toFixed(2)}x or more.`);
    }
    // A bet always cashes out by the time it would pass the maximum win.
    const cap = floor2(config.max_win / amount);
    if (cap < 1.01) return BAD(res, `The most a bet can win is ₹${config.max_win}; lower the bet.`);
    if (auto == null || auto > cap) auto = cap < top ? cap : auto;
    fields.auto_cashout = auto;
  }

  return withLock(`bet:${userId}`, async () => {
    const round = await latestRound(key);
    const roundNo = roundForBet(round);
    if (await CrashBet.exists({ game: key, round_no: roundNo, user: userId, slot, ...(line ? { line } : {}), status: "active" })) {
      return BAD(res, line ? `This panel already backs ${line === "a" ? "Back" : "Lay"} on that round.` : "This panel already has a bet on that round.");
    }

    const available = await wallet.availableForBet(userId, amount);
    if (available === false) return res.status(StatusCodes.UNAUTHORIZED).json({ status: false, message: "Access Denied" });
    if (available < amount) return BAD(res, "Balance insufficient.");
    const betId = newBetId();
    const debit = await wallet.debit(userId, amount, "bet_amount", { game: key, bet: betRef(CrashBet, betId) });
    if (!debit.status) return BAD(res, debit.message);

    const created = await CrashBet.create({ _id: betId, game: key, round_no: roundNo, user: userId, slot, amount, ...fields });
    const shown = await CrashBet.findById(created._id).populate("user", "name mobile").lean();
    emit(key, "bet", publicBet(shown));
    res.json({ status: true, message: roundNo === round?.round_no ? "Bet placed" : "Bet placed for the next round", data: { ...publicBet(shown), player: undefined }, balance: debit.balance });
  });
};

/** POST /crash/:game/cancel `{ betId }`: only before take-off; refunds the stake. */
const cancel = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const userId = req.user.userId;
  if (!mongoose.isValidObjectId(req.body.betId)) return BAD(res, "Bet not found.");
  return withLock(`bet:${userId}`, async () => {
    const existing = await CrashBet.findOne({ _id: req.body.betId, game: key, user: userId, status: "active" }).lean();
    if (!existing) return BAD(res, "Bet not found.");
    const round = await CrashRound.findOne({ game: key, round_no: existing.round_no }).lean();
    if (round && (round.status !== "betting" || Date.now() >= new Date(round.betting_ends_at).getTime())) return BAD(res, "The flight has taken off.");
    const cancelled = await CrashBet.findOneAndUpdate({ _id: existing._id, status: "active" }, { $set: { status: "cancelled" } });
    if (!cancelled) return BAD(res, "Bet not found.");
    await wallet.credit(userId, existing.amount, "bet_refund", true, { game: key, bet: betRef(CrashBet, existing._id) });
    emit(key, "cancel", { betId: existing._id });
    res.json({ status: true, message: "Bet cancelled" });
  });
};

/** POST /crash/:game/cashout `{ betId }`: at the multiplier the flight is at now. */
const cashout = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  if (CRASH_GAMES[key].mode === "predict") return BAD(res, "This game has no cash-out.");
  const userId = req.user.userId;
  if (!mongoose.isValidObjectId(req.body.betId)) return BAD(res, "Bet not found.");
  const now = Date.now();
  const existing = await CrashBet.findOne({ _id: req.body.betId, game: key, user: userId, status: "active" }).lean();
  if (!existing) return BAD(res, "No active bet to cash out.");
  const round = await CrashRound.findOne({ game: key, round_no: existing.round_no }).lean();
  if (!round || round.status !== "flying") return BAD(res, "The flight hasn't taken off.");
  const elapsed = now - new Date(round.started_at).getTime();
  // Two lines: the bet's own line must still be flying.
  const point = existing.line ? pointOf(round, existing.line) : round.crash_point;
  if ((existing.line && round[`${existing.line}_crashed`]) || elapsed >= timeToReach(point)) return BAD(res, "Too late, it crashed.");
  let multiplier = multiplierAt(elapsed);
  if (multiplier < 1.01) return BAD(res, "Wait until 1.01x.");
  // Past its auto cash-out already: it pays the auto value.
  if (existing.auto_cashout != null && existing.auto_cashout < multiplier) multiplier = existing.auto_cashout;
  const payout = wallet.round2(existing.amount * multiplier);
  const won = await CrashBet.findOneAndUpdate({ _id: existing._id, status: "active" }, { $set: { status: "won", cashout_at: multiplier, payout } }, { new: true });
  if (!won) return BAD(res, "Already settled.");
  await wallet.credit(userId, payout, "winning_amount", true, { game: key, bet: betRef(CrashBet, won._id) });
  emit(key, "cashout", { betId: won._id, slot: won.slot, line: won.line, cashout_at: multiplier, payout });
  res.json({ status: true, message: `Cashed out at ${multiplier}x`, data: { betId: won._id, cashout_at: multiplier, payout } });
};

const myBets = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const bets = await CrashBet.find({ game: key, user: req.user.userId, status: { $ne: "cancelled" } }).sort({ createdAt: -1 }).limit(limit).lean();
  const rounds = await CrashRound.find({ game: key, round_no: { $in: bets.map((b) => b.round_no) } }).select("round_no crash_point crash_point_b status").lean();
  const roundOf = new Map(rounds.map((r) => [r.round_no, r]));
  // The crash point of the bet's own line (once the round is over).
  const crashOf = (b) => {
    const r = roundOf.get(b.round_no);
    return r?.status === "crashed" ? (b.line ? pointOf(r, b.line) : r.crash_point) : null;
  };
  res.json({ status: true, data: bets.map((b) => ({ ...publicBet(b), player: undefined, crash_point: crashOf(b), createdAt: b.createdAt })) });
};

// ---- Admin ----

const adminOverview = async (req, res) => {
  const data = await Promise.all(
    Object.keys(CRASH_GAMES).map(async (key) => {
      const [config, round, totals] = await Promise.all([
        configOf(key, { fresh: true }),
        latestRound(key),
        CrashRound.aggregate([{ $match: { game: key, status: "crashed" } }, { $group: { _id: null, rounds: { $sum: 1 }, staked: { $sum: "$staked" }, paid: { $sum: "$paid" } } }]),
      ]);
      const live = round ? await CrashBet.aggregate([{ $match: { game: key, round_no: round.round_no, status: { $ne: "cancelled" } } }, { $group: { _id: null, bets: { $sum: 1 }, staked: { $sum: "$amount" } } }]) : [];
      const t = totals[0];
      return {
        ...publicConfig(key, config),
        next_crash: config.next_crash,
        ...(CRASH_GAMES[key].mode === "dual" ? { next_crash_b: config.next_crash_b } : {}),
        // Admins see the crash points the flight is heading for.
        round: round && { ...publicRound(round), crash_point: round.crash_point, ...(isDual(round) ? { crash_point_b: round.crash_point_b } : {}), set_by_admin: round.set_by_admin },
        live: { bets: live[0]?.bets ?? 0, staked: wallet.round2(live[0]?.staked ?? 0) },
        totals: { rounds: t?.rounds ?? 0, staked: wallet.round2(t?.staked ?? 0), paid: wallet.round2(t?.paid ?? 0), rtp: t?.staked ? t.paid / t.staked : null },
        serverTime: Date.now(),
      };
    })
  );
  res.json({ status: true, data });
};

const adminUpdateConfig = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const { error, data } = await updateConfig(key, req.body, { betting_seconds: [3, 60] });
  if (error) return BAD(res, error);
  res.json({ status: true, message: "Settings saved", data });
};

/** The line an admin action is for: "a" (or the only line), "b" (a two-line game's Lay). */
const lineOf = (key, req) => (CRASH_GAMES[key].mode === "dual" && req.body.line === "b" ? "b" : "a");
const LINE_NAME = { a: "Back", b: "Lay" };

/**
 * POST next-crash `{ crashPoint, line? }` (null clears it): sets the crash
 * point of the round still taking bets, or else of the next flight. Two-line
 * games set each line (`line` "a" Back or "b" Lay) on its own.
 */
const adminNextCrash = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const line = lineOf(key, req);
  const top = CRASH_GAMES[key].maxCrash ?? MAX_CRASH;
  const what = CRASH_GAMES[key].mode === "dual" ? `${LINE_NAME[line]} line` : "flight";
  const raw = req.body.crashPoint;
  const value = raw == null || raw === "" ? null : Number(raw);
  if (value != null && (!(value >= 1 && value <= top) || floor2(value) !== value)) return BAD(res, `Crash point must be 1.00x to ${top}x.`);
  const round = await latestRound(key);
  const open = round && round.status === "betting" && Date.now() < new Date(round.betting_ends_at).getTime() - 300;
  if (open && value != null) {
    await CrashRound.updateOne({ _id: round._id, status: "betting" }, { $set: { [line === "b" ? "crash_point_b" : "crash_point"]: value, set_by_admin: true } });
    refresh(key);
    return res.json({ status: true, message: `Round ${round.round_no}'s ${what} will crash at ${value}x`, appliesTo: round.round_no });
  }
  await GameConfig.updateOne({ key }, { $set: { [line === "b" ? "next_crash_b" : "next_crash"]: value } }, { upsert: true });
  forgetConfig(key);
  res.json({ status: true, message: value == null ? `Next ${what} is random again` : `The next ${what} will crash at ${value}x`, appliesTo: (round?.round_no ?? 0) + 1 });
};

/** POST crash-now `{ line? }`: ends the current flight (or a two-line game's line) at the multiplier it is at. */
const adminCrashNow = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const line = lineOf(key, req);
  const field = line === "b" ? "crash_point_b" : "crash_point";
  const round = await latestRound(key);
  if (!round || round.status !== "flying" || round[`${line}_crashed`]) return BAD(res, "No flight in the air.");
  const elapsed = Date.now() - new Date(round.started_at).getTime();
  const at = Math.min(round[field], multiplierAt(elapsed));
  const updated = await CrashRound.updateOne({ _id: round._id, status: "flying", [field]: { $gte: at } }, { $set: { [field]: at, set_by_admin: true } });
  if (!updated.modifiedCount) return BAD(res, "It already crashed.");
  refresh(key);
  res.json({ status: true, message: `Crashed at ${at}x` });
};

const adminRounds = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const filter = { game: key, status: { $in: ["crashed", "void"] } };
  const [rows, total] = await Promise.all([CrashRound.find(filter).sort({ round_no: -1 }).skip((page - 1) * limit).limit(limit).lean(), CrashRound.countDocuments(filter)]);
  res.json({ status: true, data: rows, page, totalPages: Math.ceil(total / limit), total });
};

const adminRoundBets = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const bets = await CrashBet.find({ game: key, round_no: Number(req.params.roundNo) }).sort({ amount: -1 }).populate("user", "name mobile").lean();
  res.json({ status: true, data: bets.map((b) => ({ ...publicBet(b), player: b.user?.name, mobile: b.user?.mobile, userId: b.user?._id, createdAt: b.createdAt })) });
};

module.exports = { snapshot, state, bet, cancel, cashout, myBets, adminOverview, adminUpdateConfig, adminNextCrash, adminCrashNow, adminRounds, adminRoundBets };
