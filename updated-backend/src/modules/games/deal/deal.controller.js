const { StatusCodes } = require("http-status-codes");

const { withLock } = require("../../../core/keyed-lock");
const DealBet = require("../../../models/games/deal/bet.model");
const DealRound = require("../../../models/games/deal/round.model");
const { forgetConfig, updateConfig } = require("../../../services/game-config.service");
const wallet = require("../../../services/wallet.service");
const { betRef, newBetId } = require("../../../services/bets.service");
const { KEY, configFor, emit, latestRound, publicRound, refresh } = require("./deal.engine");
const { CASES, FEATURED_MS, LEAD_MS, OFFER_MS, OPEN_MS, STAGES, offerFor, progress } = require("./deal.math");

const HISTORY = 20;
const BAD = (res, message) => res.status(StatusCodes.BAD_REQUEST).json({ status: false, message });

const publicConfig = (config) => ({
  key: KEY,
  name: "Banker's Deal",
  enabled: config.enabled,
  rtp: config.rtp,
  min_bet: config.min_bet,
  max_bet: config.max_bet,
  max_win: config.max_win,
  betting_seconds: config.betting_seconds,
  cases: CASES.map((value) => value * config.rtp),
  plan: { stages: STAGES, lead_ms: LEAD_MS, open_ms: OPEN_MS, offer_ms: OFFER_MS, featured_ms: FEATURED_MS },
});

const playersOn = async (roundNo) => {
  const [row] = await DealBet.aggregate([
    { $match: { round_no: roundNo, status: { $ne: "cancelled" } } },
    { $group: { _id: null, amount: { $sum: "$amount" }, players: { $sum: 1 }, dealt: { $sum: { $cond: [{ $eq: ["$status", "dealt"] }, 1, 0] } } } },
  ]);
  return { amount: wallet.round2(row?.amount ?? 0), players: row?.players ?? 0, dealt: row?.dealt ?? 0 };
};

/** Everything a viewer needs: config, the round as far as it has gone, recent results. */
const snapshot = async () => {
  const [config, round, history] = await Promise.all([
    configFor(),
    latestRound(),
    DealRound.find({ status: "settled" }).sort({ round_no: -1 }).limit(HISTORY).select("round_no values featured").lean(),
  ]);
  return {
    config: publicConfig(config),
    round: publicRound(round, config.rtp),
    history: history.map((r) => ({ round_no: r.round_no, value: r.values[r.featured] * config.rtp })),
    table: round ? await playersOn(round.round_no) : { amount: 0, players: 0, dealt: 0 },
    serverTime: Date.now(),
  };
};

const mineOn = (userId, roundNos) =>
  DealBet.find({ user: userId, round_no: { $in: roundNos }, status: { $ne: "cancelled" } })
    .select("round_no amount status deal_offer deal_stage payout")
    .lean();

const state = async (req, res) => {
  const data = await snapshot();
  const roundNo = data.round?.round_no;
  const mine = roundNo ? await mineOn(req.user.userId, [roundNo, roundNo - 1]) : [];
  res.json({ status: true, data: { ...data, mine } });
};

/** POST bet `{ amount }`: a stake on the round taking bets (adds to the player's stake). */
const bet = async (req, res) => {
  const userId = req.user.userId;
  const config = await configFor();
  if (!config.enabled) return BAD(res, "Banker's Deal is closed right now.");
  const amount = Number(req.body.amount);
  if (!(amount > 0) || wallet.round2(amount) !== amount) return BAD(res, "Enter a valid amount.");

  return withLock(`bet:${userId}`, async () => {
    const round = await latestRound();
    if (!round || round.status !== "betting" || Date.now() >= new Date(round.betting_ends_at).getTime()) return BAD(res, "Betting is closed; wait for the next round.");
    const existing = await DealBet.findOne({ round_no: round.round_no, user: userId, status: "active" }).lean();
    const total = wallet.round2((existing?.amount ?? 0) + amount);
    if (total < config.min_bet) return BAD(res, `Minimum bet is ₹${config.min_bet}.`);
    if (total > config.max_bet) return BAD(res, `Maximum bet is ₹${config.max_bet}.`);
    const rtp = existing?.rtp ?? config.rtp;
    if (total * rtp * Math.max(...CASES) > config.max_win) return BAD(res, `The most a bet can win is ₹${config.max_win}.`);

    const available = await wallet.availableForBet(userId, amount);
    if (available === false) return res.status(StatusCodes.UNAUTHORIZED).json({ status: false, message: "Access Denied" });
    if (available < amount) return BAD(res, "Balance insufficient.");
    const betId = existing?._id ?? newBetId();
    const tags = { game: "bankersdeal", bet: betRef(DealBet, betId) };
    const debit = await wallet.debit(userId, amount, "bet_amount", tags);
    if (!debit.status) return BAD(res, debit.message);

    const saved = existing
      ? await DealBet.findOneAndUpdate({ _id: existing._id, status: "active" }, { $inc: { amount } }, { new: true }).lean()
      : (await DealBet.create({ _id: betId, round_no: round.round_no, user: userId, amount, rtp })).toObject();
    if (!saved) {
      await wallet.credit(userId, amount, "bet_refund", true, tags);
      return BAD(res, "Betting is closed; wait for the next round.");
    }
    emit("table", { round_no: round.round_no, ...(await playersOn(round.round_no)) });
    res.json({ status: true, data: saved, balance: debit.balance });
  });
};

/** POST clear: takes the player's stake back while betting is open. */
const clear = async (req, res) => {
  const userId = req.user.userId;
  return withLock(`bet:${userId}`, async () => {
    const round = await latestRound();
    if (!round || round.status !== "betting" || Date.now() >= new Date(round.betting_ends_at).getTime()) return BAD(res, "Betting is closed.");
    const existing = await DealBet.findOneAndUpdate({ round_no: round.round_no, user: userId, status: "active" }, { $set: { status: "cancelled" } }).lean();
    if (existing) await wallet.credit(userId, existing.amount, "bet_refund", true, { game: "bankersdeal", bet: betRef(DealBet, existing._id) });
    emit("table", { round_no: round.round_no, ...(await playersOn(round.round_no)) });
    res.json({ status: true, message: existing ? "Bet cleared" : "No bet to clear", refund: existing?.amount ?? 0 });
  });
};

/** POST accept: takes the banker's current offer (only while an offer is running). */
const accept = async (req, res) => {
  const userId = req.user.userId;
  return withLock(`deal:${userId}`, async () => {
    const round = await latestRound();
    if (!round || round.status !== "playing") return BAD(res, "There is no offer right now.");
    const { offer } = progress(Date.now() - new Date(round.started_at).getTime());
    if (!offer) return BAD(res, "There is no offer right now.");
    const bet = await DealBet.findOne({ round_no: round.round_no, user: userId, status: "active" }).lean();
    if (!bet) return BAD(res, "You have no bet still in play on this round.");
    const value = offerFor(round, offer.opened, bet.rtp);
    const payout = wallet.round2(bet.amount * value);
    const dealt = await DealBet.findOneAndUpdate(
      { _id: bet._id, status: "active" },
      { $set: { status: "dealt", deal_offer: value, deal_stage: offer.stage, payout } },
      { new: true }
    ).lean();
    if (!dealt) return BAD(res, "This bet is already settled.");
    if (payout > 0) await wallet.credit(userId, payout, "winning_amount", true, { game: "bankersdeal", bet: betRef(DealBet, dealt._id) });
    emit("table", { round_no: round.round_no, ...(await playersOn(round.round_no)) });
    res.json({ status: true, message: `Deal! ${payout} paid`, data: dealt });
  });
};

const myBets = async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const bets = await DealBet.find({ user: req.user.userId, status: { $in: ["dealt", "settled"] } }).sort({ createdAt: -1 }).limit(limit).lean();
  const rounds = await DealRound.find({ round_no: { $in: bets.map((b) => b.round_no) } }).select("round_no values featured").lean();
  const featuredOf = new Map(rounds.map((r) => [r.round_no, r.values?.[r.featured]]));
  res.json({ status: true, data: bets.map((b) => ({ ...b, featured_value: featuredOf.get(b.round_no) != null ? featuredOf.get(b.round_no) * b.rtp : null })) });
};

// ---- Admin ----

const adminOverview = async (req, res) => {
  const [config, round, [totals]] = await Promise.all([
    configFor({ fresh: true }),
    latestRound(),
    DealRound.aggregate([{ $match: { status: "settled" } }, { $group: { _id: null, rounds: { $sum: 1 }, staked: { $sum: "$staked" }, paid: { $sum: "$paid" } } }]),
  ]);
  res.json({
    status: true,
    data: {
      ...publicConfig(config),
      base_cases: CASES,
      round: round && { ...publicRound(round, config.rtp), forced_value: round.forced_value, values: round.values ?? null, featured: round.featured ?? null },
      table: round ? await playersOn(round.round_no) : null,
      totals: { rounds: totals?.rounds ?? 0, staked: wallet.round2(totals?.staked ?? 0), paid: wallet.round2(totals?.paid ?? 0), rtp: totals?.staked ? totals.paid / totals.staked : null },
      serverTime: Date.now(),
    },
  });
};

const adminUpdateConfig = async (req, res) => {
  await configFor({ fresh: true });
  const { error, data } = await updateConfig(KEY, req.body, { betting_seconds: [5, 120] });
  if (error) return BAD(res, error);
  forgetConfig(KEY);
  res.json({ status: true, message: "Settings saved", data });
};

/** POST result `{ value }` (a base case value; null clears): the featured case of the round taking bets. */
const adminSetResult = async (req, res) => {
  const value = req.body.value == null || req.body.value === "" ? null : Number(req.body.value);
  if (value != null && !CASES.includes(value)) return BAD(res, "Pick one of the case values.");
  const round = await latestRound();
  if (!round || round.status !== "betting" || Date.now() >= new Date(round.betting_ends_at).getTime() - 300) {
    return BAD(res, "No round is taking bets; set the result while the next one is open.");
  }
  const updated = await DealRound.updateOne({ _id: round._id, status: "betting" }, { $set: { forced_value: value } });
  if (!updated.matchedCount) return BAD(res, "Betting has closed.");
  refresh();
  res.json({ status: true, message: value != null ? `Round ${round.round_no}: the featured case will hold ${value}x (before RTP)` : `Round ${round.round_no} is random again`, round_no: round.round_no });
};

const adminRounds = async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const filter = { status: "settled" };
  const [rows, total] = await Promise.all([DealRound.find(filter).sort({ round_no: -1 }).skip((page - 1) * limit).limit(limit).lean(), DealRound.countDocuments(filter)]);
  res.json({ status: true, data: rows, page, totalPages: Math.ceil(total / limit), total });
};

const adminRoundBets = async (req, res) => {
  const bets = await DealBet.find({ round_no: Number(req.params.roundNo), status: { $ne: "cancelled" } }).sort({ amount: -1 }).populate("user", "name mobile").lean();
  res.json({ status: true, data: bets });
};

module.exports = { snapshot, state, bet, clear, accept, myBets, adminOverview, adminUpdateConfig, adminSetResult, adminRounds, adminRoundBets };
