const { holdLease } = require("../../../core/lease");
const { broadcastRoom } = require("../../../core/realtime");
const TableBet = require("../../../models/games/table/bet.model");
const TableRound = require("../../../models/games/table/round.model");
const { configOf } = require("../../../services/game-config.service");
const wallet = require("../../../services/wallet.service");
const { betRef } = require("../../../services/bets.service");
const { TABLE_GAMES, dealFor, returnMultiplier } = require("./table.games");

// Every card table runs the same cycle, driven by its round's timestamps:
// bets until `betting_ends_at`; then the round is dealt (to the admin's
// chosen result if set) and every bet settled at once; players watch the
// reveal, and the next round opens at `next_at`. Only the instance holding
// the lease runs it.
const TICK_MS = 250;
const PAUSE_MS = 4000;
const LEASE = "table-engine";
const LEASE_TTL_MS = 6000;
const LEASE_RENEW_MS = 2000;
const DEFAULTS = { betting_seconds: 15 };

const configFor = (key, options = {}) => configOf(key, { ...options, defaults: { ...DEFAULTS, ...(TABLE_GAMES[key]?.defaults ?? {}) } });
const emit = (key, event, payload) => broadcastRoom("tables", `tables:${key}`, event, payload);

/** What players may see of a round (the result only once dealt). */
const publicRound = (round) =>
  round && {
    round_no: round.round_no,
    status: round.status,
    betting_ends_at: round.betting_ends_at,
    settled_at: round.settled_at ?? null,
    reveal_ms: round.reveal_ms ?? 0,
    next_at: round.next_at ?? null,
    result: round.status === "settled" ? round.result : null,
  };

const latestRound = (key) => TableRound.findOne({ game: key }).sort({ round_no: -1 }).lean();

const openRound = async (key, roundNo) => {
  const config = await configFor(key);
  try {
    return (await TableRound.create({ game: key, round_no: roundNo, betting_ends_at: new Date(Date.now() + config.betting_seconds * 1000) })).toObject();
  } catch (error) {
    if (error.code === 11000) return latestRound(key);
    throw error;
  }
};

// Deals the round and pays every bet on it; each bet is claimed once.
const settle = async (key, round) => {
  const game = TABLE_GAMES[key];
  const current = await TableRound.findById(round._id).lean();
  if (!current || current.status !== "betting") return current;
  // A table dealt from a real shoe deals its next coup; others deal fresh (to the admin's choice if set).
  const result = game.dealRound ? await game.dealRound() : dealFor(key, current.forced_outcome);
  const now = Date.now();
  const revealMs = game.revealMs(result);
  const settled = await TableRound.findOneAndUpdate(
    { _id: round._id, status: "betting" },
    { $set: { status: "settled", result, settled_at: new Date(now), reveal_ms: revealMs, next_at: new Date(now + revealMs + PAUSE_MS) } },
    { new: true }
  ).lean();
  if (!settled) return TableRound.findById(round._id).lean();

  const bets = await TableBet.find({ game: key, round_no: round.round_no, status: "active" }).lean();
  let staked = 0;
  let paid = 0;
  for (const bet of bets) {
    const outcome = game.settle(bet.key, result);
    // Color Prediction: a colour on a violet number pays a share of its odds.
    const factor = outcome === "win" && game.payFactor ? game.payFactor(bet.key, result) : 1;
    const payout = wallet.round2(bet.amount * returnMultiplier(outcome, bet.odds) * factor);
    const status = { win: "won", push: "push", half: "half", lose: "lost" }[outcome];
    const claimed = await TableBet.findOneAndUpdate({ _id: bet._id, status: "active" }, { $set: { status, payout } });
    if (!claimed) continue;
    staked += bet.amount;
    paid += payout;
    if (payout > 0) await wallet.credit(bet.user, payout, outcome === "win" ? "winning_amount" : "bet_refund", true, { game: key, bet: betRef(TableBet, bet._id) });
  }
  await TableRound.updateOne({ _id: round._id }, { $set: { bets: bets.length, staked: wallet.round2(staked), paid: wallet.round2(paid) } });
  emit(key, "result", publicRound(settled));
  return settled;
};

const tables = new Map();

const advance = async (key) => {
  const table = tables.get(key) ?? { round: null };
  tables.set(key, table);
  const now = Date.now();
  let round = table.round ?? (await latestRound(key));

  if (!round || (round.status !== "betting" && now >= new Date(round.next_at).getTime())) {
    const config = await configFor(key);
    if (!config.enabled) {
      table.round = round;
      return;
    }
    round = await openRound(key, (round?.round_no ?? 0) + 1);
    table.round = round;
    emit(key, "round", publicRound(round));
    return;
  }
  // Switched off while taking bets: its bets were refunded, so the round
  // closes without a deal and players see the table closed at once.
  if (round.status === "betting" && !(await configFor(key)).enabled) {
    const closed = await TableRound.findOneAndUpdate({ _id: round._id, status: "betting" }, { $set: { status: "closed", next_at: new Date(now) } }, { new: true }).lean();
    table.round = closed ?? (await TableRound.findById(round._id).lean());
    if (closed) emit(key, "round", publicRound(closed));
    return;
  }
  if (round.status === "betting" && now >= new Date(round.betting_ends_at).getTime()) {
    table.round = await settle(key, round);
    return;
  }
  table.round = round;
};

/** Drops the cached round so the next tick re-reads it. */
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
    Object.keys(TABLE_GAMES).map(async (key) => {
      if (running.has(key)) return;
      running.add(key);
      try {
        await advance(key);
      } catch (error) {
        console.error(`Table engine (${key}) failed:`, error.message);
        refresh(key);
      } finally {
        running.delete(key);
      }
    })
  );
};

const startTableEngine = () => setInterval(() => tick().catch((error) => console.error("Table engine failed:", error.message)), TICK_MS);

module.exports = { startTableEngine, tick, configFor, publicRound, latestRound, refresh, emit, DEFAULTS };
