const { StatusCodes } = require("http-status-codes");

const { withLock } = require("../../../core/keyed-lock");
const TableBet = require("../../../models/games/table/bet.model");
const TableRound = require("../../../models/games/table/round.model");
const { forgetConfig, updateConfig } = require("../../../services/game-config.service");
const wallet = require("../../../services/wallet.service");
const { betRef, newBetId } = require("../../../services/bets.service");
const { configFor, emit, latestRound, publicRound, refresh } = require("./table.engine");
const { TABLE_GAMES, oddsFor, oddsOf, isBet, maxFactorOf } = require("./table.games");

const HISTORY = 24;
const BAD = (res, message) => res.status(StatusCodes.BAD_REQUEST).json({ status: false, message });

const gameOf = (req, res) => {
  const key = req.params.game;
  if (!TABLE_GAMES[key]) {
    res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Unknown game" });
    return null;
  }
  return key;
};

const publicConfig = (key, config) => {
  const game = TABLE_GAMES[key];
  const odds = oddsFor(key, config.rtp);
  return {
    key,
    name: game.name,
    enabled: config.enabled,
    rtp: config.rtp,
    min_bet: config.min_bet,
    max_bet: config.max_bet,
    max_win: config.max_win,
    betting_seconds: config.betting_seconds,
    bets: game.bets.map((bet) => ({ ...bet, odds: odds[bet.key] })),
    room: game.room ?? null,
    // Static layout a page draws (wheel order, bonus wheels); never a result.
    info: game.info?.(config.rtp) ?? null,
    outcomes: game.outcomes.map(({ key: outcome, label }) => ({ key: outcome, label })),
  };
};

// Stakes from everyone on each bet of a round.
const stakesOn = async (key, roundNo) => {
  const rows = await TableBet.aggregate([
    { $match: { game: key, round_no: roundNo, status: { $ne: "cancelled" } } },
    { $group: { _id: "$key", amount: { $sum: "$amount" }, players: { $addToSet: "$user" } } },
  ]);
  return Object.fromEntries(rows.map((row) => [row._id, { amount: wallet.round2(row.amount), players: row.players.length }]));
};

/** Everything a viewer needs: the round, recent results and the stakes on each bet. */
const snapshot = async (key) => {
  const [config, round, history] = await Promise.all([
    configFor(key),
    latestRound(key),
    TableRound.find({ game: key, status: "settled" }).sort({ round_no: -1 }).limit(HISTORY).select("round_no result.winner result.price settled_at -_id").lean(),
  ]);
  return {
    config: publicConfig(key, config),
    round: publicRound(round),
    history: history.map((row) => ({ round_no: row.round_no, winner: row.result?.winner, price: row.result?.price, at: row.settled_at })),
    stakes: round ? await stakesOn(key, round.round_no) : {},
    // A table dealt from a real shoe: where the shoe stands and its roads.
    ...(TABLE_GAMES[key].shoeState ? { shoe: await TABLE_GAMES[key].shoeState() } : {}),
    serverTime: Date.now(),
  };
};

const mineOn = (key, userId, roundNos) =>
  TableBet.find({ game: key, user: userId, round_no: { $in: roundNos }, status: { $ne: "cancelled" } })
    .select("round_no key amount odds status payout")
    .lean();

const state = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const data = await snapshot(key);
  const roundNo = data.round?.round_no;
  const mine = roundNo ? await mineOn(key, req.user.userId, [roundNo, roundNo - 1]) : [];
  res.json({ status: true, data: { ...data, mine } });
};

/** POST bet `{ key, amount }`: chips on one bet of the round taking bets. */
const bet = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const userId = req.user.userId;
  const config = await configFor(key);
  if (!config.enabled) return BAD(res, "This table is closed right now.");
  const betKey = String(req.body.key ?? "");
  const amount = Number(req.body.amount);
  if (!isBet(key, betKey)) return BAD(res, "Unknown bet.");
  if (!(amount > 0) || wallet.round2(amount) !== amount) return BAD(res, "Enter a valid amount.");

  return withLock(`bet:${userId}`, async () => {
    const round = await latestRound(key);
    if (!round || round.status !== "betting" || Date.now() >= new Date(round.betting_ends_at).getTime()) return BAD(res, "Betting is closed; wait for the next round.");
    const existing = await TableBet.findOne({ game: key, round_no: round.round_no, user: userId, key: betKey, status: "active" }).lean();
    const total = wallet.round2((existing?.amount ?? 0) + amount);
    if (total < config.min_bet) return BAD(res, `Minimum bet is ₹${config.min_bet}.`);
    if (total > config.max_bet) return BAD(res, `Maximum bet is ₹${config.max_bet} on each spot.`);
    const odds = existing?.odds ?? oddsOf(key, betKey, config.rtp);
    if (total * odds * maxFactorOf(key, betKey) > config.max_win) return BAD(res, `The most a bet can win is ₹${config.max_win}.`);

    const available = await wallet.availableForBet(userId, amount);
    if (available === false) return res.status(StatusCodes.UNAUTHORIZED).json({ status: false, message: "Access Denied" });
    if (available < amount) return BAD(res, "Balance insufficient.");
    // Chips added to a spot join that spot's bet.
    const betId = existing?._id ?? newBetId();
    const tags = { game: key, bet: betRef(TableBet, betId) };
    const debit = await wallet.debit(userId, amount, "bet_amount", tags);
    if (!debit.status) return BAD(res, debit.message);

    const saved = existing
      ? await TableBet.findOneAndUpdate({ _id: existing._id, status: "active" }, { $inc: { amount } }, { new: true }).lean()
      : (await TableBet.create({ _id: betId, game: key, round_no: round.round_no, user: userId, key: betKey, amount, odds })).toObject();
    if (!saved) {
      await wallet.credit(userId, amount, "bet_refund", true, tags);
      return BAD(res, "Betting is closed; wait for the next round.");
    }
    emit(key, "stakes", { round_no: round.round_no, stakes: await stakesOn(key, round.round_no) });
    res.json({ status: true, data: { key: saved.key, amount: saved.amount, odds: saved.odds, round_no: saved.round_no }, balance: debit.balance });
  });
};

/** POST clear: takes back all the player's chips on the round taking bets. */
const clear = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const userId = req.user.userId;
  return withLock(`bet:${userId}`, async () => {
    const round = await latestRound(key);
    if (!round || round.status !== "betting" || Date.now() >= new Date(round.betting_ends_at).getTime()) return BAD(res, "Betting is closed.");
    const bets = await TableBet.find({ game: key, round_no: round.round_no, user: userId, status: "active" }).lean();
    let refund = 0;
    for (const b of bets) {
      const cancelled = await TableBet.findOneAndUpdate({ _id: b._id, status: "active" }, { $set: { status: "cancelled" } });
      if (!cancelled) continue;
      refund += b.amount;
      await wallet.credit(userId, wallet.round2(b.amount), "bet_refund", true, { game: key, bet: betRef(TableBet, b._id) });
    }
    emit(key, "stakes", { round_no: round.round_no, stakes: await stakesOn(key, round.round_no) });
    res.json({ status: true, message: refund > 0 ? "Bets cleared" : "No bets to clear", refund: wallet.round2(refund) });
  });
};

const myBets = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const bets = await TableBet.find({ game: key, user: req.user.userId, status: { $nin: ["active", "cancelled"] } }).sort({ createdAt: -1 }).limit(limit).lean();
  const rounds = await TableRound.find({ game: key, round_no: { $in: bets.map((b) => b.round_no) } }).select("round_no result.winner").lean();
  const winnerOf = new Map(rounds.map((r) => [r.round_no, r.result?.winner]));
  res.json({ status: true, data: bets.map((b) => ({ ...b, winner: winnerOf.get(b.round_no) ?? null })) });
};

// ---- Admin ----

const adminOverview = async (req, res) => {
  const data = await Promise.all(
    Object.keys(TABLE_GAMES).map(async (key) => {
      const [config, round, [totals]] = await Promise.all([
        configFor(key, { fresh: true }),
        latestRound(key),
        TableRound.aggregate([{ $match: { game: key, status: "settled" } }, { $group: { _id: null, rounds: { $sum: 1 }, staked: { $sum: "$staked" }, paid: { $sum: "$paid" } } }]),
      ]);
      const stakes = round ? await stakesOn(key, round.round_no) : {};
      return {
        ...publicConfig(key, config),
        round: round && { ...publicRound(round), forced_outcome: round.forced_outcome, result: round.result },
        stakes,
        totals: { rounds: totals?.rounds ?? 0, staked: wallet.round2(totals?.staked ?? 0), paid: wallet.round2(totals?.paid ?? 0), rtp: totals?.staked ? totals.paid / totals.staked : null },
        serverTime: Date.now(),
      };
    })
  );
  res.json({ status: true, data });
};

const adminUpdateConfig = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  await configFor(key, { fresh: true });
  // Every bet must still pay more than its stake on a win.
  if (req.body.rtp !== undefined) {
    const low = Object.entries(oddsFor(key, Number(req.body.rtp))).filter(([, odds]) => !(odds >= 1.01));
    if (low.length) return BAD(res, `At that RTP, ${low.map(([bet]) => bet).join(", ")} would pay under 1.01x; raise it.`);
  }
  const { error, data } = await updateConfig(key, req.body, { betting_seconds: [5, 120] });
  if (error) return BAD(res, error);
  forgetConfig(key);
  res.json({ status: true, message: "Settings saved", data });
};

/** POST result `{ outcome }` (null clears): the main result of the round taking bets. */
const adminSetResult = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const outcome = req.body.outcome == null || req.body.outcome === "" ? null : String(req.body.outcome);
  const game = TABLE_GAMES[key];
  if (outcome != null && !game.outcomes.some((o) => o.key === outcome)) return BAD(res, "Unknown result.");
  const round = await latestRound(key);
  if (!round || round.status !== "betting" || Date.now() >= new Date(round.betting_ends_at).getTime() - 300) {
    return BAD(res, "No round is taking bets; set the result while the next one is open.");
  }
  const updated = await TableRound.updateOne({ _id: round._id, status: "betting" }, { $set: { forced_outcome: outcome } });
  if (!updated.matchedCount) return BAD(res, "Betting has closed.");
  refresh(key);
  const label = game.outcomes.find((o) => o.key === outcome)?.label;
  res.json({ status: true, message: outcome ? `Round ${round.round_no} will be ${label}` : `Round ${round.round_no} is random again`, round_no: round.round_no });
};

const adminRounds = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const filter = { game: key, status: "settled" };
  const [rows, total] = await Promise.all([TableRound.find(filter).sort({ round_no: -1 }).skip((page - 1) * limit).limit(limit).lean(), TableRound.countDocuments(filter)]);
  res.json({ status: true, data: rows, page, totalPages: Math.ceil(total / limit), total });
};

const adminRoundBets = async (req, res) => {
  const key = gameOf(req, res);
  if (!key) return;
  const bets = await TableBet.find({ game: key, round_no: Number(req.params.roundNo), status: { $ne: "cancelled" } }).sort({ amount: -1 }).populate("user", "name mobile").lean();
  res.json({ status: true, data: bets });
};

module.exports = { snapshot, state, bet, clear, myBets, adminOverview, adminUpdateConfig, adminSetResult, adminRounds, adminRoundBets };
