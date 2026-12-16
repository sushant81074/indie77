const { holdLease } = require("../../../core/lease");
const { broadcastRoom } = require("../../../core/realtime");
const DealBet = require("../../../models/games/deal/bet.model");
const DealRound = require("../../../models/games/deal/round.model");
const { configOf } = require("../../../services/game-config.service");
const wallet = require("../../../services/wallet.service");
const { betRef } = require("../../../services/bets.service");
const { PLAN, newLayout, offerFor, progress } = require("./deal.math");

// Banker's Deal runs one shared table: bets until `betting_ends_at`, then
// the cases open on the fixed schedule from `started_at`; when the
// schedule ends every bet still kept is paid the featured case and the
// next round opens after a pause. Everything follows the timestamps, so a
// restart picks the round up where it was. Only the lease holder runs it.
const KEY = "bankersdeal";
const TICK_MS = 200;
const PAUSE_MS = 5000;
const LEASE = "deal-engine";
const LEASE_TTL_MS = 6000;
const LEASE_RENEW_MS = 2000;
const DEFAULTS = { betting_seconds: 15 };

const configFor = (options = {}) => configOf(KEY, { ...options, defaults: DEFAULTS });
const emit = (event, payload) => broadcastRoom("deal", `deal:${KEY}`, event, payload);

/** What players may see: opened cases and the live offer only, until the end. */
const publicRound = (round, rtp, now = Date.now()) => {
  if (!round) return null;
  const view = {
    round_no: round.round_no,
    status: round.status,
    betting_ends_at: round.betting_ends_at,
    started_at: round.started_at ?? null,
    next_at: round.next_at ?? null,
    featured_case: null,
    opened: [],
    offer: null,
    featured_value: null,
  };
  if (round.status === "betting" || !round.values) return view;
  const elapsed = round.status === "settled" ? PLAN.total : now - new Date(round.started_at).getTime();
  const { opened, offer } = progress(elapsed);
  view.featured_case = round.featured + 1;
  view.opened = round.order.slice(0, opened).map((i) => ({ case: i + 1, value: round.values[i] * rtp }));
  if (offer && round.status === "playing") {
    view.offer = { stage: offer.stage, value: offerFor(round, offer.opened, rtp), ends_at: new Date(new Date(round.started_at).getTime() + offer.to) };
  }
  if (round.status === "settled") view.featured_value = round.values[round.featured] * rtp;
  return view;
};

const latestRound = () => DealRound.findOne().sort({ round_no: -1 }).lean();

const openRound = async (roundNo) => {
  const config = await configFor();
  try {
    return (await DealRound.create({ round_no: roundNo, betting_ends_at: new Date(Date.now() + config.betting_seconds * 1000) })).toObject();
  } catch (error) {
    if (error.code === 11000) return latestRound();
    throw error;
  }
};

// Pays every bet still kept the featured case (each bet claimed once).
const settle = async (round) => {
  const config = await configFor();
  const done = await DealRound.findOneAndUpdate(
    { _id: round._id, status: "playing" },
    { $set: { status: "settled", settled_at: new Date(), next_at: new Date(Date.now() + PAUSE_MS) } },
    { new: true }
  ).lean();
  if (!done) return DealRound.findById(round._id).lean();
  const kept = await DealBet.find({ round_no: round.round_no, status: "active" }).lean();
  for (const bet of kept) {
    const payout = wallet.round2(bet.amount * bet.rtp * done.values[done.featured]);
    const claimed = await DealBet.findOneAndUpdate({ _id: bet._id, status: "active" }, { $set: { status: "settled", payout } });
    if (claimed && payout > 0) await wallet.credit(bet.user, payout, "winning_amount", true, { game: "bankersdeal", bet: betRef(DealBet, bet._id) });
  }
  const [totals] = await DealBet.aggregate([
    { $match: { round_no: round.round_no, status: { $in: ["dealt", "settled"] } } },
    { $group: { _id: null, bets: { $sum: 1 }, staked: { $sum: "$amount" }, paid: { $sum: "$payout" } } },
  ]);
  await DealRound.updateOne(
    { _id: round._id },
    { $set: { bets: totals?.bets ?? 0, staked: wallet.round2(totals?.staked ?? 0), paid: wallet.round2(totals?.paid ?? 0) } }
  );
  emit("round", publicRound(done, config.rtp));
  return done;
};

const table = { round: null, signature: null };

const advance = async () => {
  const now = Date.now();
  let round = table.round ?? (await latestRound());

  if (!round || (round.status === "settled" && now >= new Date(round.next_at).getTime())) {
    const config = await configFor();
    if (!config.enabled) {
      table.round = round;
      return;
    }
    round = await openRound((round?.round_no ?? 0) + 1);
    table.round = round;
    emit("round", publicRound(round, config.rtp));
    return;
  }

  if (round.status === "betting") {
    if (now < new Date(round.betting_ends_at).getTime()) {
      table.round = round;
      return;
    }
    // Close betting: lay out the cases (the admin's featured value if set).
    const fresh = await DealRound.findById(round._id).lean();
    const layout = newLayout(fresh?.forced_value ?? null);
    const started = await DealRound.findOneAndUpdate(
      { _id: round._id, status: "betting" },
      { $set: { status: "playing", started_at: round.betting_ends_at, ...layout } },
      { new: true }
    ).lean();
    round = started ?? (await DealRound.findById(round._id).lean());
    table.round = round;
    const config = await configFor();
    emit("round", publicRound(round, config.rtp));
    return;
  }

  if (round.status === "playing") {
    const elapsed = now - new Date(round.started_at).getTime();
    const { opened, offer, done } = progress(elapsed);
    if (done) {
      table.round = await settle(round);
      table.signature = null;
      return;
    }
    // Tell viewers each time a case opens or an offer starts or ends.
    const signature = `${round.round_no}:${opened}:${offer?.stage ?? "-"}`;
    if (signature !== table.signature) {
      table.signature = signature;
      const config = await configFor();
      emit("step", publicRound(round, config.rtp, now));
    }
  }
  table.round = round;
};

/** Drops the cached round so the next tick re-reads it. */
const refresh = () => {
  table.round = null;
};

let leader = false;
let leaseCheckedAt = 0;
let running = false;

const tick = async () => {
  if (Date.now() - leaseCheckedAt >= LEASE_RENEW_MS) {
    leaseCheckedAt = Date.now();
    leader = await holdLease(LEASE, LEASE_TTL_MS).catch(() => false);
    if (!leader) refresh();
  }
  if (!leader || running) return;
  running = true;
  try {
    await advance();
  } catch (error) {
    console.error("Deal engine failed:", error.message);
    refresh();
  } finally {
    running = false;
  }
};

const startDealEngine = () => setInterval(() => tick().catch((error) => console.error("Deal engine failed:", error.message)), TICK_MS);

module.exports = { KEY, startDealEngine, tick, configFor, publicRound, latestRound, refresh, emit, DEFAULTS, PAUSE_MS };
