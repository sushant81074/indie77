const { StatusCodes } = require("http-status-codes");

const { withLock } = require("../../../core/keyed-lock");
const HiloRound = require("../../../models/games/hilo/round.model");
const { configOf, updateConfig } = require("../../../services/game-config.service");
const wallet = require("../../../services/wallet.service");
const { betRef, newBetId } = require("../../../services/bets.service");
const { CHOICES, MAX_MULTIPLIER, MAX_SKIPS, correct, drawCard, isCard, offers } = require("./hilo.math");

const KEY = "hilo";
const BAD = (res, message) => res.status(StatusCodes.BAD_REQUEST).json({ status: false, message });

const view = (round, rtp) =>
  round && {
    _id: round._id,
    status: round.status,
    amount: round.amount,
    card: round.card,
    multiplier: round.multiplier,
    win: wallet.round2(round.amount * round.multiplier),
    guesses: round.guesses,
    skips_left: round.skips_left,
    steps: round.steps,
    payout: round.payout,
    offers: round.status === "active" ? offers({ card: round.card, multiplier: round.multiplier, first: round.guesses === 0, rtp }) : null,
  };

const config = async (req, res) => {
  const c = await configOf(KEY);
  res.json({ status: true, data: { enabled: c.enabled, rtp: c.rtp, min_bet: c.min_bet, max_bet: c.max_bet, max_win: c.max_win, max_multiplier: MAX_MULTIPLIER, max_skips: MAX_SKIPS } });
};

/** GET deal: a card to start from (free; players may redraw before betting). */
const deal = async (req, res) => {
  const c = await configOf(KEY);
  const card = drawCard();
  res.json({ status: true, data: { card, offers: offers({ card, multiplier: 0, first: true, rtp: c.rtp }) } });
};

const active = async (req, res) => {
  const c = await configOf(KEY);
  const round = await HiloRound.findOne({ user: req.user.userId, status: "active" }).lean();
  res.json({ status: true, data: view(round, c.rtp) });
};

/**
 * POST start `{ amount, card }`: bets on a game starting from `card` (the
 * one shown; any card is fine, the odds are exact for every card).
 */
const start = async (req, res) => {
  const userId = req.user.userId;
  const c = await configOf(KEY);
  if (!c.enabled) return BAD(res, "Hi-Lo is closed right now.");
  const amount = Number(req.body.amount);
  const card = req.body.card && { rank: Number(req.body.card.rank), suit: String(req.body.card.suit) };
  if (!(amount > 0) || wallet.round2(amount) !== amount) return BAD(res, "Enter a valid amount.");
  if (amount < c.min_bet) return BAD(res, `Minimum bet is ₹${c.min_bet}.`);
  if (amount > c.max_bet) return BAD(res, `Maximum bet is ₹${c.max_bet}.`);
  if (!isCard(card)) return BAD(res, "Deal a card first.");

  return withLock(`bet:${userId}`, async () => {
    if (await HiloRound.exists({ user: userId, status: "active" })) return BAD(res, "Finish your current game first.");
    const available = await wallet.availableForBet(userId, amount);
    if (available === false) return res.status(StatusCodes.UNAUTHORIZED).json({ status: false, message: "Access Denied" });
    if (available < amount) return BAD(res, "Balance insufficient.");
    const roundId = newBetId();
    const debit = await wallet.debit(userId, amount, "bet_amount", { game: "hilo", bet: betRef(HiloRound, roundId) });
    if (!debit.status) return BAD(res, debit.message);
    const round = await HiloRound.create({ _id: roundId, user: userId, amount, card, skips_left: MAX_SKIPS });
    res.json({ status: true, data: view(round.toObject(), c.rtp) });
  });
};

const collectRound = async (round) => {
  const payout = wallet.round2(round.amount * round.multiplier);
  const done = await HiloRound.findOneAndUpdate({ _id: round._id, status: "active" }, { $set: { status: "collected", payout } }, { new: true }).lean();
  if (done && payout > 0) await wallet.credit(done.user, payout, "winning_amount", true, { game: "hilo", bet: betRef(HiloRound, done._id) });
  return done;
};

/** POST guess `{ choice }`: red, black, higher (or same) or lower (or same). */
const guess = async (req, res) => {
  const userId = req.user.userId;
  const { choice } = req.body;
  if (!CHOICES.includes(choice)) return BAD(res, "Choose red, black, higher or lower.");
  const c = await configOf(KEY);
  return withLock(`hilo:${userId}`, async () => {
    const round = await HiloRound.findOne({ user: userId, status: "active" }).lean();
    if (!round) return BAD(res, "No game in play.");
    const offer = offers({ card: round.card, multiplier: round.multiplier, first: round.guesses === 0, rtp: c.rtp })[choice];
    if (!offer.available) return BAD(res, "That guess isn't available on this card.");
    if (round.amount * offer.multiplier > c.max_win) return BAD(res, `That would pass the ₹${c.max_win} maximum win; collect instead.`);

    const next = drawCard();
    const won = correct(choice, round.card, next);
    const step = { choice, from: round.card, card: next, won, multiplier: won ? offer.multiplier : 0 };
    const update = won
      ? { $set: { card: next, multiplier: offer.multiplier, skips_left: MAX_SKIPS }, $inc: { guesses: 1 }, $push: { steps: step } }
      : { $set: { card: next, multiplier: 0, status: "lost" }, $inc: { guesses: 1 }, $push: { steps: step } };
    let updated = await HiloRound.findOneAndUpdate({ _id: round._id, status: "active", guesses: round.guesses }, update, { new: true }).lean();
    if (!updated) return BAD(res, "The game changed; refresh.");
    // Nothing left that could raise the win: pay it out.
    const left = updated.status === "active" && Object.values(offers({ card: updated.card, multiplier: updated.multiplier, first: false, rtp: c.rtp })).some((o) => o.available && updated.amount * o.multiplier <= c.max_win);
    if (updated.status === "active" && !left) updated = await collectRound(updated);
    res.json({ status: true, data: { ...view(updated, c.rtp), last: step } });
  });
};

/** POST skip: swaps the current card (up to 5 times between guesses). */
const skip = async (req, res) => {
  const userId = req.user.userId;
  const c = await configOf(KEY);
  return withLock(`hilo:${userId}`, async () => {
    const round = await HiloRound.findOne({ user: userId, status: "active" }).lean();
    if (!round) return BAD(res, "No game in play.");
    if (round.skips_left <= 0) return BAD(res, "Make a guess before skipping again.");
    const updated = await HiloRound.findOneAndUpdate({ _id: round._id, status: "active", skips_left: round.skips_left }, { $set: { card: drawCard() }, $inc: { skips_left: -1 } }, { new: true }).lean();
    if (!updated) return BAD(res, "The game changed; refresh.");
    res.json({ status: true, data: view(updated, c.rtp) });
  });
};

/** POST collect: pays the win so far (after at least one correct guess). */
const collect = async (req, res) => {
  const userId = req.user.userId;
  const c = await configOf(KEY);
  return withLock(`hilo:${userId}`, async () => {
    const round = await HiloRound.findOne({ user: userId, status: "active" }).lean();
    if (!round) return BAD(res, "No game in play.");
    if (round.guesses === 0) return BAD(res, "Make a correct guess first.");
    const done = await collectRound(round);
    if (!done) return BAD(res, "Already settled.");
    res.json({ status: true, data: view(done, c.rtp) });
  });
};

const history = async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const rows = await HiloRound.find({ user: req.user.userId, status: { $ne: "active" } }).sort({ createdAt: -1 }).limit(limit).select("amount status multiplier guesses payout createdAt").lean();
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
    HiloRound.find(settled).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate("user", "name mobile").select("-steps").lean(),
    HiloRound.countDocuments(settled),
    HiloRound.aggregate([{ $match: settled }, { $group: { _id: null, games: { $sum: 1 }, staked: { $sum: "$amount" }, paid: { $sum: "$payout" } } }]),
  ]);
  res.json({
    status: true,
    data: rows,
    page,
    totalPages: Math.ceil(total / limit),
    summary: { games: totals?.games ?? 0, staked: wallet.round2(totals?.staked ?? 0), paid: wallet.round2(totals?.paid ?? 0), rtp: totals?.staked ? totals.paid / totals.staked : null },
  });
};

module.exports = { config, deal, active, start, guess, skip, collect, history, adminConfig, adminUpdate, adminGames };
