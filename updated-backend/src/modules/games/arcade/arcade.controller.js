const { StatusCodes } = require("http-status-codes");

const { withLock } = require("../../../core/keyed-lock");
const ArcadePlay = require("../../../models/games/arcade/play.model");
const { configOf, updateConfig } = require("../../../services/game-config.service");
const wallet = require("../../../services/wallet.service");
const { betRef, newBetId } = require("../../../services/bets.service");
const { ARCADE_GAMES } = require("./arcade.games");

const BAD = (res, message) => res.status(StatusCodes.BAD_REQUEST).json({ status: false, message });
const MAX_SLIP_BETS = 20;

const gameOf = (req, res) => {
  const game = ARCADE_GAMES[req.params.game];
  if (!game) res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Unknown game" });
  return game;
};

const validAmount = (amount) => amount > 0 && wallet.round2(amount) === amount;

// Wallet tags for a play: its game and the play itself.
const tagsOf = (gameKey, playId) => ({ game: gameKey, bet: betRef("ArcadePlay", playId) });

/** Takes the stake: false (with a reply sent) when it can't. */
const takeStake = async (res, userId, amount, tags) => {
  const available = await wallet.availableForBet(userId, amount);
  if (available === false) {
    res.status(StatusCodes.UNAUTHORIZED).json({ status: false, message: "Access Denied" });
    return false;
  }
  if (available < amount) {
    BAD(res, "Balance insufficient.");
    return false;
  }
  const debit = await wallet.debit(userId, amount, "bet_amount", tags);
  if (!debit.status) {
    BAD(res, debit.message);
    return false;
  }
  return true;
};

const config = async (req, res) => {
  const game = gameOf(req, res);
  if (!game) return;
  const c = await configOf(game.key);
  res.json({
    status: true,
    data: {
      key: game.key,
      name: game.name,
      kind: game.kind,
      enabled: c.enabled,
      rtp: c.rtp,
      min_bet: c.min_bet,
      max_bet: c.max_bet,
      max_win: c.max_win,
      ...(game.kind === "slip" ? { choices: game.choices(c.rtp), max_bets: game.maxBets ?? MAX_SLIP_BETS } : {}),
      ...(game.info ? { info: game.info(c.rtp) } : {}),
    },
  });
};

// ---- Slip and single games: settled at once ----

/** POST play: slip `{ bets: [{ choice, amount }] }` or single `{ amount, ...picks }`. */
const play = async (req, res) => {
  const game = gameOf(req, res);
  if (!game) return;
  if (game.kind === "steps") return BAD(res, "Start a game instead.");
  const userId = req.user.userId;
  const c = await configOf(game.key);
  if (!c.enabled) return BAD(res, `${game.name} is closed right now.`);

  let bets;
  let params;
  let stake;
  if (game.kind === "slip") {
    bets = Array.isArray(req.body.bets) ? req.body.bets.map((b) => ({ choice: String(b?.choice ?? ""), amount: Number(b?.amount) })) : [];
    const limit = game.maxBets ?? MAX_SLIP_BETS;
    if (!bets.length || bets.length > limit) return BAD(res, limit === 1 ? "Place one bet." : `Place 1 to ${limit} bets.`);
    for (const bet of bets) {
      if (!game.validChoice(bet.choice)) return BAD(res, "Unknown bet.");
      if (!validAmount(bet.amount)) return BAD(res, "Enter a valid amount.");
      if (bet.amount < c.min_bet) return BAD(res, `Minimum bet is ₹${c.min_bet}.`);
      if (bet.amount > c.max_bet) return BAD(res, `Maximum bet is ₹${c.max_bet}.`);
      bet.odds = game.odds(bet.choice, c.rtp);
    }
    if (bets.reduce((s, b) => s + b.amount * b.odds, 0) > c.max_win) return BAD(res, `The most a play can win is ₹${c.max_win}.`);
    stake = wallet.round2(bets.reduce((s, b) => s + b.amount, 0));
    params = { bets: bets.map(({ choice, amount }) => ({ choice, amount })) };
  } else {
    const amount = Number(req.body.amount);
    if (!validAmount(amount)) return BAD(res, "Enter a valid amount.");
    if (amount < c.min_bet) return BAD(res, `Minimum bet is ₹${c.min_bet}.`);
    if (amount > c.max_bet) return BAD(res, `Maximum bet is ₹${c.max_bet}.`);
    const checked = game.validate(req.body);
    if (checked.error) return BAD(res, checked.error);
    params = checked.params;
    // A slot's bought feature costs its price in bets.
    stake = game.stakeOf ? wallet.round2(game.stakeOf(params, amount)) : amount;
  }

  return withLock(`bet:${userId}`, async () => {
    if (game.kind !== "slip") {
      // More or Less: the call is against the number this player drew last.
      if (game.carry) {
        const last = await ArcadePlay.findOne({ user: userId, game: game.key, status: "settled" }).sort({ createdAt: -1 }).select("result").lean();
        params = { ...params, current: game.carry(last, req.body) };
      }
      const problem = game.check?.(params);
      if (problem) return BAD(res, problem);
      if (stake * game.maxMultiplier(params, c.rtp) > c.max_win) return BAD(res, `The most a bet can win is ₹${c.max_win}; lower the bet.`);
    }
    const playId = newBetId();
    if (!(await takeStake(res, userId, stake, tagsOf(game.key, playId)))) return undefined;
    const draw = game.draw(params);
    let payout;
    let result;
    if (game.kind === "slip") {
      const settled = bets.map((bet) => {
        const win = game.hits(bet.choice, draw);
        return { choice: bet.choice, amount: bet.amount, odds: bet.odds, won: win, payout: win ? wallet.round2(bet.amount * bet.odds) : 0 };
      });
      payout = wallet.round2(settled.reduce((s, b) => s + b.payout, 0));
      result = { draw, bets: settled };
    } else {
      const outcome = game.settle(params, draw, c.rtp);
      payout = wallet.round2(stake * outcome.multiplier);
      result = { draw, ...outcome };
    }
    const row = await ArcadePlay.create({
      _id: playId,
      user: userId,
      game: game.key,
      base: stake,
      amount: stake,
      rtp: c.rtp,
      status: "settled",
      params,
      result,
      multiplier: stake > 0 ? payout / stake : 0,
      payout,
    });
    if (payout > 0) await wallet.credit(userId, payout, "winning_amount", true, tagsOf(game.key, playId));
    res.json({ status: true, data: { _id: row._id, ...result, stake, payout, history: historyRow(row) } });
  });
};

// ---- Step games ----

/** Hold games end on their own (popped, or at the top): settles a run that has, before anything else. */
const autoSettle = async (game, row, c) => {
  if (!row || row.status !== "active" || !game.settleNow) return row;
  const due = game.settleNow(row.state, row.rtp, c ? c.max_win / row.base : Infinity);
  if (!due) return row;
  return (await finishRound(game, row, due.status, due.multiplier)) ?? ArcadePlay.findById(row._id).lean();
};

/** A finished game as the history list shows it (what GET history returns for it). */
const historyRow = (row) => {
  if (!row || row.status === "active") return null;
  const { state, __v, ...rest } = typeof row.toObject === "function" ? row.toObject() : row;
  return rest;
};

/** The view, plus the history row once the game has ended. */
const respond = (game, row) => {
  const data = view(game, row);
  const history = historyRow(row);
  return history ? { ...data, history } : data;
};

const view = (game, row) =>
  row && {
    _id: row._id,
    game: row.game,
    status: row.status,
    base: row.base,
    amount: row.amount,
    steps: row.steps,
    params: row.params,
    multiplier: row.status === "active" ? game.multiplier(row.state, row.rtp) : row.multiplier,
    win: row.status === "active" ? wallet.round2(row.base * game.multiplier(row.state, row.rtp)) : row.payout,
    next: row.status === "active" && game.nextMultiplier ? game.nextMultiplier(row.state, row.rtp) : null,
    can_collect: row.status === "active" && game.canCollect(row.state),
    payout: row.payout,
    ...game.view(row.state, row.status !== "active", row.rtp),
  };

/** Ends a step game paying `multiplier` x the stake (claimed once); its final table is kept for the history. */
const finishRound = async (game, row, status, multiplier) => {
  const payout = wallet.round2(row.base * multiplier);
  // Paid during play (Vortex's full circles): counted in the game's total, not paid again.
  const paidBefore = wallet.round2(row.base * (row.state?.paid_now ?? 0));
  const done = await ArcadePlay.findOneAndUpdate(
    { _id: row._id, status: "active", steps: row.steps },
    { $set: { status, multiplier, payout: wallet.round2(payout + paidBefore), result: game.view(row.state, true, row.rtp) } },
    { new: true },
  ).lean();
  if (done && payout > 0) await wallet.credit(done.user, payout, "winning_amount", true, tagsOf(done.game, done._id));
  return done;
};

const active = async (req, res) => {
  const game = gameOf(req, res);
  if (!game) return;
  const c = await configOf(game.key);
  let row = await ArcadePlay.findOne({ user: req.user.userId, game: game.key, status: "active" }).lean();
  row = await autoSettle(game, row, c);
  if (row && row.status !== "active") {
    // A run that just ended on its own: shown once so the player sees how.
    return res.json({ status: true, data: respond(game, row) });
  }
  if (!row && game.carry) {
    const last = await ArcadePlay.findOne({ user: req.user.userId, game: game.key, status: "settled" }).sort({ createdAt: -1 }).select("result").lean();
    return res.json({ status: true, data: null, current: last ? game.carry(last) : null });
  }
  res.json({ status: true, data: respond(game, row) });
};

/** POST start `{ amount, ...options }`. */
const start = async (req, res) => {
  const game = gameOf(req, res);
  if (!game) return;
  if (game.kind !== "steps") return BAD(res, "Use play for this game.");
  const userId = req.user.userId;
  const c = await configOf(game.key);
  if (!c.enabled) return BAD(res, `${game.name} is closed right now.`);
  const amount = Number(req.body.amount);
  if (!validAmount(amount)) return BAD(res, "Enter a valid amount.");
  if (amount < c.min_bet) return BAD(res, `Minimum bet is ₹${c.min_bet}.`);
  if (amount > c.max_bet) return BAD(res, `Maximum bet is ₹${c.max_bet}.`);
  const begun = game.start(req.body, c.rtp, { max_win: c.max_win });
  if (begun.error) return BAD(res, begun.error);
  const firstStep = game.startCap ? game.startCap(begun.state, c.rtp) : game.nextMultiplier(begun.state, c.rtp);
  // Bingo Star: the bet is per ticket.
  const stake = game.stakeOf ? wallet.round2(game.stakeOf(req.body, amount)) : amount;
  if (stake * firstStep > c.max_win) return BAD(res, `The most a bet can win is ₹${c.max_win}; lower the bet.`);

  return withLock(`bet:${userId}`, async () => {
    const open = await ArcadePlay.findOne({ user: userId, game: game.key, status: "active" }).lean();
    if (open && (await autoSettle(game, open, c))?.status === "active") return BAD(res, "Finish your current game first.");
    const playId = newBetId();
    if (!(await takeStake(res, userId, stake, tagsOf(game.key, playId)))) return undefined;
    let row = (
      await ArcadePlay.create({
        _id: playId,
        user: userId,
        game: game.key,
        base: stake,
        amount: stake,
        rtp: c.rtp,
        params: { ...req.body, amount: undefined, tickets: undefined },
        state: begun.state,
      })
    ).toObject();
    // A game decided at once (Bingo Star with nothing more to play) ends here.
    if (begun.done) row = await finishRound(game, row, "settled", game.multiplier(row.state, c.rtp));
    res.json({ status: true, data: respond(game, row) });
  });
};

/** POST act `{ step, ...move }`: `step` must be the game's current step, so a repeated click acts once. */
const act = async (req, res) => {
  const game = gameOf(req, res);
  if (!game) return;
  const userId = req.user.userId;
  const c = await configOf(game.key);
  return withLock(`arcade:${userId}`, async () => {
    const row = await autoSettle(game, await ArcadePlay.findOne({ user: userId, game: game.key, status: "active" }).lean(), c);
    if (!row) return BAD(res, "No game in play.");
    if (row.status !== "active") return res.json({ status: true, data: respond(game, row) });
    if (Number(req.body.step) !== game.stepCount(row.state)) return BAD(res, "The game has moved on; refresh.");
    const preview = game.previewMultiplier ? game.previewMultiplier(row.state, req.body, row.rtp) : game.nextMultiplier?.(row.state, row.rtp);
    if (preview != null && row.base * preview > c.max_win) return BAD(res, `That would pass the ₹${c.max_win} maximum win; collect instead.`);
    const moved = game.act(row.state, req.body, row.rtp);
    if (moved.error) return BAD(res, moved.error);
    // Twenty-One's double: the extra stake is taken first.
    let amount = row.amount;
    if (moved.extraStake) {
      const extra = wallet.round2(row.base * moved.extraStake);
      if (!(await takeStake(res, userId, extra, tagsOf(game.key, row._id)))) return undefined;
      amount = wallet.round2(amount + extra);
    }
    let updated = await ArcadePlay.findOneAndUpdate(
      { _id: row._id, status: "active", steps: row.steps },
      { $set: { state: moved.state, amount }, $inc: { steps: 1 } },
      { new: true },
    ).lean();
    if (!updated) {
      if (moved.extraStake) await wallet.credit(userId, wallet.round2(row.base * moved.extraStake), "bet_refund", true, tagsOf(game.key, row._id));
      return BAD(res, "The game has moved on; refresh.");
    }
    // Vortex: a full circle pays at once, apart from the bank paid at cash out.
    if (moved.payNow > 0) await wallet.credit(userId, wallet.round2(row.base * moved.payNow), "winning_amount", true, tagsOf(game.key, row._id));
    if (moved.lost) updated = (await finishRound(game, updated, "lost", 0)) ?? updated;
    else if (moved.done) updated = (await finishRound(game, updated, game.settles ? "settled" : "collected", game.multiplier(updated.state, updated.rtp))) ?? updated;
    else if (game.nextMultiplier) {
      // Nothing further allowed under the maximum win: pay it out.
      const next = game.nextMultiplier(updated.state, updated.rtp);
      if (next == null || updated.base * next > c.max_win)
        updated = (await finishRound(game, updated, "collected", game.multiplier(updated.state, updated.rtp))) ?? updated;
    }
    res.json({ status: true, data: respond(game, updated) });
  });
};

/** POST collect: pays the win so far. */
const collect = async (req, res) => {
  const game = gameOf(req, res);
  if (!game) return;
  const userId = req.user.userId;
  const c = await configOf(game.key);
  return withLock(`arcade:${userId}`, async () => {
    const row = await autoSettle(game, await ArcadePlay.findOne({ user: userId, game: game.key, status: "active" }).lean(), c);
    if (!row) return BAD(res, "No game in play.");
    // Popped (or paid at the top) before the release arrived.
    if (row.status !== "active") return res.json({ status: true, data: respond(game, row) });
    if (!game.canCollect(row.state)) return BAD(res, "Nothing to collect yet.");
    const done = await finishRound(game, row, "collected", game.multiplier(row.state, row.rtp));
    if (!done) return BAD(res, "Already settled.");
    res.json({ status: true, data: respond(game, done) });
  });
};

const history = async (req, res) => {
  const game = gameOf(req, res);
  if (!game) return;
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const rows = await ArcadePlay.find({ user: req.user.userId, game: game.key, status: { $ne: "active" } })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select("-state")
    .lean();
  res.json({ status: true, data: rows });
};

// ---- Admin ----
const adminConfig = async (req, res) => {
  const game = gameOf(req, res);
  if (!game) return;
  res.json({ status: true, data: await configOf(game.key, { fresh: true }) });
};
const adminUpdate = async (req, res) => {
  const game = gameOf(req, res);
  if (!game) return;
  const { error, data } = await updateConfig(game.key, req.body);
  if (error) return BAD(res, error);
  res.json({ status: true, message: "Settings saved", data });
};
const adminPlays = async (req, res) => {
  const game = gameOf(req, res);
  if (!game) return;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const settled = { game: game.key, status: { $ne: "active" } };
  const [rows, total, [totals]] = await Promise.all([
    ArcadePlay.find(settled)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate("user", "name mobile")
      .select("-state")
      .lean(),
    ArcadePlay.countDocuments(settled),
    ArcadePlay.aggregate([{ $match: settled }, { $group: { _id: null, games: { $sum: 1 }, staked: { $sum: "$amount" }, paid: { $sum: "$payout" } } }]),
  ]);
  res.json({
    status: true,
    data: rows,
    page,
    totalPages: Math.ceil(total / limit),
    summary: {
      games: totals?.games ?? 0,
      staked: wallet.round2(totals?.staked ?? 0),
      paid: wallet.round2(totals?.paid ?? 0),
      rtp: totals?.staked ? totals.paid / totals.staked : null,
    },
  });
};

module.exports = { config, play, active, start, act, collect, history, adminConfig, adminUpdate, adminPlays };
