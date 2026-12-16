const { holdLease } = require("../../../core/lease");
const { broadcastRoom } = require("../../../core/realtime");
const GameConfig = require("../../../models/game-config.model");
const { configOf, forgetConfig } = require("../../../services/game-config.service");
const CrashBet = require("../../../models/games/crash/bet.model");
const CrashRound = require("../../../models/games/crash/round.model");
const wallet = require("../../../services/wallet.service");
const { betRef } = require("../../../services/bets.service");
const { CRASH_GAMES } = require("./crash.games");
const { GROWTH, MAX_CRASH, crashPoint, floor2, multiplierAt, timeToReach } = require("./crash.math");

// Every crash game runs the same cycle, driven by the timestamps on its
// round: bets until `betting_ends_at`, take-off at that moment, crash when
// the multiplier reaches `crash_point`, a short pause, then the next round.
// Because each step is fixed by time, the cycle can be picked up again
// exactly after a restart. Only the instance holding the lease runs it.
//
// Two-line games ("dual", Market Rush) fly two lines in the same round, Back
// ("a", crash_point) and Lay ("b", crash_point_b). Both multipliers grow at
// the same rate; each line crashes when it reaches its own point, which
// settles that line's bets; the other flies on. The round ends (status
// "crashed") once both lines have crashed.
const TICK_MS = 100;
const PAUSE_MS = 3000;
const LEASE = "crash-engine";
const LEASE_TTL_MS = 6000;
const LEASE_RENEW_MS = 2000;

const roomOf = (key) => `crash:${key}`;
const emit = (key, event, payload) => broadcastRoom("crash", roomOf(key), event, payload);

const isDual = (round) => round?.crash_point_b != null;
const LINES = ["a", "b"];
const pointOf = (round, line) => (line === "b" ? round.crash_point_b : round.crash_point);

/** What players may see of a round (a crash point only once its line has crashed). */
const publicRound = (round) => {
  if (!round) return round;
  const over = round.status === "crashed";
  return {
    round_no: round.round_no,
    status: round.status,
    betting_ends_at: round.betting_ends_at,
    started_at: round.started_at ?? null,
    crash_point: over || round.a_crashed ? round.crash_point : null,
    growth: GROWTH,
    ...(isDual(round)
      ? {
          dual: true,
          crash_point_b: over || round.b_crashed ? round.crash_point_b : null,
          a_crashed: over || Boolean(round.a_crashed),
          b_crashed: over || Boolean(round.b_crashed),
          a_crashed_at: round.a_crashed_at ?? null,
          b_crashed_at: round.b_crashed_at ?? null,
        }
      : {}),
  };
};

const latestRound = (key) => CrashRound.findOne({ game: key }).sort({ round_no: -1 }).lean();

// The admin's queued crash point if any (used once), else a random one
// (for a two-line game, one per line, each drawn on its own).
const nextCrashPoint = async (key) => {
  const config = await configOf(key, { fresh: true });
  const max = CRASH_GAMES[key].maxCrash ?? MAX_CRASH;
  const pick = async (field) => {
    if (config[field] == null) return { value: crashPoint(config.rtp, undefined, max), queued: false };
    await GameConfig.updateOne({ key, [field]: config[field] }, { $set: { [field]: null } });
    forgetConfig(key);
    return { value: config[field], queued: true };
  };
  const a = await pick("next_crash");
  if (CRASH_GAMES[key].mode !== "dual") return { crash_point: a.value, set_by_admin: a.queued };
  const b = await pick("next_crash_b");
  return { crash_point: a.value, crash_point_b: b.value, set_by_admin: a.queued || b.queued };
};

const openRound = async (key, roundNo) => {
  const config = await configOf(key);
  const decided = await nextCrashPoint(key);
  try {
    const round = await CrashRound.create({
      game: key,
      round_no: roundNo,
      betting_ends_at: new Date(Date.now() + config.betting_seconds * 1000),
      ...decided,
    });
    return round.toObject();
  } catch (error) {
    if (error.code === 11000) return latestRound(key);
    throw error;
  }
};

// Pays a won bet once: the status change is the claim.
const payBet = async (bet, multiplier, payout) => {
  const won = await CrashBet.findOneAndUpdate({ _id: bet._id, status: "active" }, { $set: { status: "won", cashout_at: multiplier, payout } }, { new: true });
  if (!won) return null;
  await wallet.credit(won.user, payout, "winning_amount", true, { game: won.game, bet: betRef(CrashBet, won._id) });
  return won;
};

const settleTotals = async (key, roundNo) => {
  const [totals] = await CrashBet.aggregate([
    { $match: { game: key, round_no: roundNo, status: { $in: ["won", "lost", "active"] } } },
    { $group: { _id: null, bets: { $sum: 1 }, staked: { $sum: "$amount" }, paid: { $sum: "$payout" } } },
  ]);
  await CrashRound.updateOne(
    { game: key, round_no: roundNo },
    { $set: { bets: totals?.bets ?? 0, staked: wallet.round2(totals?.staked ?? 0), paid: wallet.round2(totals?.paid ?? 0) } }
  );
};

// Ends a flight at its crash point and settles every bet still open.
const crash = async (key, round, mode) => {
  const crashedAt = new Date(new Date(round.started_at).getTime() + timeToReach(round.crash_point));
  const ended = await CrashRound.findOneAndUpdate({ _id: round._id, status: "flying" }, { $set: { status: "crashed", crashed_at: crashedAt } }, { new: true }).lean();
  if (!ended) return latestRound(key);

  const open = await CrashBet.find({ game: key, round_no: round.round_no, status: "active" }).lean();
  for (const bet of open) {
    if (mode === "predict") {
      const { side, target, odds } = bet.prediction ?? {};
      const hit = side === "over" ? ended.crash_point >= target : ended.crash_point < target;
      if (hit) await payBet(bet, odds, wallet.round2(bet.amount * odds));
    } else if (bet.auto_cashout != null && bet.auto_cashout <= ended.crash_point) {
      // Reached its auto cash-out between ticks.
      const won = await payBet(bet, bet.auto_cashout, wallet.round2(bet.amount * bet.auto_cashout));
      if (won) emit(key, "cashout", { betId: won._id, slot: won.slot, cashout_at: won.cashout_at, payout: won.payout });
    }
  }
  await CrashBet.updateMany({ game: key, round_no: round.round_no, status: "active" }, { $set: { status: "lost" } });
  await settleTotals(key, round.round_no);
  emit(key, "crashed", { round_no: ended.round_no, crash_point: ended.crash_point, crashed_at: ended.crashed_at });
  return ended;
};

/**
 * A two-line round: `line` crashes at its point (once). Its auto collects at
 * or below the point are paid, its other open bets lose; when both lines are
 * down the round ends.
 */
const crashLine = async (key, round, line) => {
  const point = pointOf(round, line);
  const at = new Date(new Date(round.started_at).getTime() + timeToReach(point));
  const claimed = await CrashRound.findOneAndUpdate(
    { _id: round._id, status: "flying", [`${line}_crashed`]: { $ne: true } },
    { $set: { [`${line}_crashed`]: true, [`${line}_crashed_at`]: at } },
    { new: true }
  ).lean();
  if (!claimed) return CrashRound.findById(round._id).lean();
  const open = await CrashBet.find({ game: key, round_no: round.round_no, line, status: "active" }).lean();
  for (const bet of open) {
    if (bet.auto_cashout == null || bet.auto_cashout > point) continue;
    const won = await payBet(bet, bet.auto_cashout, wallet.round2(bet.amount * bet.auto_cashout));
    if (won) emit(key, "cashout", { betId: won._id, slot: won.slot, line, cashout_at: won.cashout_at, payout: won.payout });
  }
  await CrashBet.updateMany({ game: key, round_no: round.round_no, line, status: "active" }, { $set: { status: "lost" } });
  emit(key, "line_crashed", { round_no: round.round_no, line, crash_point: point, crashed_at: at });
  if (!(claimed.a_crashed && claimed.b_crashed)) return claimed;
  const last = new Date(Math.max(new Date(claimed.a_crashed_at).getTime(), new Date(claimed.b_crashed_at).getTime()));
  const ended = await CrashRound.findOneAndUpdate({ _id: round._id, status: "flying" }, { $set: { status: "crashed", crashed_at: last } }, { new: true }).lean();
  if (!ended) return CrashRound.findById(round._id).lean();
  await CrashBet.updateMany({ game: key, round_no: round.round_no, status: "active" }, { $set: { status: "lost" } });
  await settleTotals(key, round.round_no);
  emit(key, "crashed", { round_no: ended.round_no, crash_point: ended.crash_point, crash_point_b: ended.crash_point_b, crashed_at: ended.crashed_at });
  return ended;
};

// Per game: the round being run and its auto cash-outs still to pay.
const tables = new Map();

const loadAutos = async (table, key, mode, round) => {
  table.autosFor = String(round._id);
  table.autos =
    mode === "cashout" || mode === "dual"
      ? await CrashBet.find({ game: key, round_no: round.round_no, status: "active", auto_cashout: { $ne: null } }).sort({ auto_cashout: 1 }).lean()
      : [];
};

const advance = async (key) => {
  const { mode } = CRASH_GAMES[key];
  const table = tables.get(key) ?? { round: null, autos: [], autosFor: null };
  tables.set(key, table);
  const now = Date.now();
  let round = table.round ?? (await latestRound(key));

  if (!round || round.status === "crashed" || round.status === "void") {
    const config = await configOf(key);
    const ready = !round || now >= new Date(round.crashed_at ?? round.updatedAt).getTime() + PAUSE_MS;
    if (!ready || !config.enabled) {
      table.round = round;
      return;
    }
    round = await openRound(key, (round?.round_no ?? 0) + 1);
    table.round = round;
    emit(key, "round", publicRound(round));
    return;
  }

  if (round.status === "betting") {
    if (now < new Date(round.betting_ends_at).getTime()) {
      // The admin may have changed the crash point before take-off.
      table.round = round;
      return;
    }
    const flying = await CrashRound.findOneAndUpdate(
      { _id: round._id, status: "betting" },
      { $set: { status: "flying", started_at: round.betting_ends_at } },
      { new: true }
    ).lean();
    round = flying ?? (await CrashRound.findById(round._id).lean());
    table.round = round;
    await loadAutos(table, key, mode, round);
    emit(key, "round", publicRound(round));
    return;
  }

  // Flying: re-read the crash points (the admin may crash it now).
  const fresh = await CrashRound.findById(round._id).select("crash_point crash_point_b a_crashed b_crashed a_crashed_at b_crashed_at status").lean();
  if (fresh) round = { ...round, ...fresh, _id: round._id };
  if (round.status !== "flying") {
    table.round = round;
    return;
  }
  // A flight picked up after a restart: load its auto cash-outs.
  if (table.autosFor !== String(round._id)) await loadAutos(table, key, mode, round);
  const elapsed = now - new Date(round.started_at).getTime();
  // (A round opened before the game had two lines ends the single-line way.)
  if (mode === "dual" && isDual(round)) {
    // Each line crashes on its own; the lower first.
    for (const line of [...LINES].sort((x, y) => pointOf(round, x) - pointOf(round, y))) {
      if (!round[`${line}_crashed`] && elapsed >= timeToReach(pointOf(round, line))) round = { ...round, ...(await crashLine(key, round, line)) };
    }
    if (round.status !== "flying") {
      table.round = round;
      table.autos = [];
      return;
    }
  } else if (elapsed >= timeToReach(round.crash_point)) {
    table.round = await crash(key, round, mode);
    table.autos = [];
    return;
  }
  const current = multiplierAt(elapsed);
  while (table.autos.length && table.autos[0].auto_cashout <= current) {
    const bet = table.autos.shift();
    // A bet on a line that has crashed was settled with it.
    if (bet.line && round[`${bet.line}_crashed`]) continue;
    const won = await payBet(bet, bet.auto_cashout, wallet.round2(bet.amount * bet.auto_cashout));
    if (won) emit(key, "cashout", { betId: won._id, slot: won.slot, line: won.line, cashout_at: won.cashout_at, payout: won.payout });
  }
  table.round = round;
};

/** Drops the cached round so the next tick re-reads it (after admin changes). */
const refresh = (key) => {
  const table = tables.get(key);
  if (table) table.round = null;
};

let leader = false;
let leaseCheckedAt = 0;
const running = new Set();

const tick = async () => {
  if (Date.now() - leaseCheckedAt >= LEASE_RENEW_MS) {
    leaseCheckedAt = Date.now();
    leader = await holdLease(LEASE, LEASE_TTL_MS).catch(() => false);
    if (!leader) tables.clear();
  }
  if (!leader) return;
  await Promise.all(
    Object.keys(CRASH_GAMES).map(async (key) => {
      if (running.has(key)) return;
      running.add(key);
      try {
        await advance(key);
      } catch (error) {
        console.error(`Crash engine (${key}) failed:`, error.message);
        refresh(key);
      } finally {
        running.delete(key);
      }
    })
  );
};

const startCrashEngine = () => setInterval(() => tick().catch((error) => console.error("Crash engine failed:", error.message)), TICK_MS);

module.exports = { startCrashEngine, tick, publicRound, latestRound, refresh, emit, floor2, PAUSE_MS, pointOf, isDual };
