const mongoose = require("mongoose");

const { withLock } = require("../../../core/keyed-lock");
const { broadcastRoomEach } = require("../../../core/realtime");
const BjBet = require("../../../models/games/board/bj-bet.model");
const BjTable = require("../../../models/games/board/bj-table.model");
const User = require("../../../models/user.model");
const { betRef } = require("../../../services/bets.service");
const wallet = require("../../../services/wallet.service");
const { BoardError } = require("./match-engine");
const rules = require("./blackjack.rules");

// Blackjack tables: up to six players against the dealer, round after round,
// from a 6-deck shoe (every rule in blackjack.rules.js).
//
// - Sit at a free seat (no buy-in). While bets are open (a few seconds),
//   each seated player may bet between the table's limits.
// - When betting closes the round is dealt to every seat that bet. With an
//   ace up, everyone may insure (half the bet) for a few seconds; then the
//   dealer checks for blackjack. Players act in seat order, hand by hand:
//   hit, stand, double, split, surrender; doubling and splitting take the
//   extra bet from the wallet then. Time running out stands.
// - The dealer plays, every hand is paid (3:2 blackjack, 1:1 a win, the
//   bet back on a push, half on a surrender; insurance 2:1), and the next
//   betting opens a few seconds later.
// - Every bet is its own record, taken when placed and paid when the round
//   ends, so no money sits on the table between rounds. Leaving with a hand
//   in play stands it; five rounds in a row without a bet stands you up.
const KEY = "blackjacktable";
const INSURANCE_MS = 8000;
const RESULT_MS = 5000;
const IDLE_ROUNDS = 5;
const LOG_KEEP = 300;
const r2 = wallet.round2;

const TABLES = [
  { name: "Table 10", min_bet: 10, max_bet: 500, seat_count: 6, sort: 1 },
  { name: "Table 50", min_bet: 50, max_bet: 2500, seat_count: 6, sort: 2 },
  { name: "High 500", min_bet: 500, max_bet: 25000, seat_count: 5, sort: 3 },
].map((t) => ({ bet_seconds: 15, turn_seconds: 15, enabled: true, ...t }));

const room = (id) => `bjtable:${id}`;
const tagsOf = (id) => ({ game: KEY, bet: betRef(BjBet, id) });
const nameOf = (user) => {
  const first = String(user?.name ?? "").trim().split(/\s+/)[0];
  return first ? first.slice(0, 14) : `Player ${String(user?._id ?? "").slice(-4)}`;
};

// ---- Tables ----
const tablesOf = async ({ all = false } = {}) => {
  if (!(await BjTable.exists({}))) await BjTable.insertMany(TABLES.map((t) => ({ ...t, seats: Array(t.seat_count).fill(null) }))).catch(() => {});
  return BjTable.find(all ? {} : { enabled: true }).sort({ sort: 1, min_bet: 1 }).lean();
};
const load = (id) => BjTable.findById(id).lean().catch(() => null);
const seatOf = (t, userId) => (t.seats ?? []).findIndex((s) => s && String(s.user) === String(userId));
const seated = (t) => (t.seats ?? []).filter(Boolean).length;
const inRound = (t, seat) => Boolean(t.round && t.round.phase !== "done" && t.round.hands.some((h) => h.seat === seat));
const betOf = (t, seat) => (t.bets ?? []).find((b) => b.seat === seat);

// ---- What players see ----
const viewFor = (t, userId) => {
  if (!t) return t;
  const mine = seatOf(t, userId);
  const round = t.round && rules.publicOf(t.round);
  const hand = round && round.phase === "play" ? round.hands[round.turn] : null;
  let options = null;
  if (mine >= 0) {
    if (t.phase === "betting" && t.seats[mine].state === "playing") options = { bet: { min: t.min_bet, max: t.max_bet, placed: betOf(t, mine)?.amount ?? 0 } };
    else if (t.phase === "insurance" && round.hands.some((h) => h.seat === mine) && t.round.insurance[mine] == null) {
      const main = round.hands.find((h) => h.seat === mine);
      options = { insurance: { amount: r2(main.bet / 2) } };
    } else if (t.phase === "play" && hand?.seat === mine) options = { actions: round.options };
  }
  return {
    id: String(t._id),
    name: t.name,
    min_bet: t.min_bet,
    max_bet: t.max_bet,
    seat_count: t.seat_count,
    bet_seconds: t.bet_seconds,
    turn_seconds: t.turn_seconds,
    enabled: t.enabled,
    seats: (t.seats ?? []).map((s, i) => s && { seat: i, name: s.name, state: s.state, bet: betOf(t, i)?.amount ?? null }),
    phase: t.phase,
    phase_ends_at: t.phase_ends_at,
    round_no: t.round_no,
    round,
    shoe: t.shoe ? { no: t.shoe.no, left: t.shoe.cards.length - t.shoe.pos, size: t.shoe.cards.length, last: t.shoe.pos >= t.shoe.cut } : null,
    my_seat: mine,
    options,
    last: t.last,
    server_time: Date.now(),
  };
};
const emit = (t) => broadcastRoomEach("board", room(t._id), "table", (account) => viewFor(t, account));

const save = async (t, set, logEntry = null) => {
  const updated = await BjTable.findOneAndUpdate(
    { _id: t._id, version: t.version },
    { $set: { ...set, version: t.version + 1 }, ...(logEntry ? { $push: { log: { $each: [logEntry], $slice: -LOG_KEEP } } } : {}) },
    { new: true }
  ).lean();
  if (updated) emit(updated);
  return updated;
};
const update = async (tableId, change) => {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const t = await load(tableId);
    if (!t) throw new BoardError("Table not found.", "NOT_FOUND");
    const plan = await change(t);
    if (!plan) return { table: t };
    const saved = await save(t, plan.set, plan.log);
    if (saved) {
      for (const after of plan.after ?? []) await after(saved);
      return { table: saved, ...plan.extra };
    }
  }
  throw new BoardError("The table is busy; try again.");
};

// ---- Money ----
const putUp = async (t, userId, seat, kind, amount, roundNo) => {
  const bet = await BjBet.create({ table: t._id, table_name: t.name, round_no: roundNo, user: userId, seat, kind, amount });
  const paid = await wallet.debit(userId, amount, "bet_amount", { ...tagsOf(bet._id), note: `${t.name}: ${kind}` });
  if (!paid.status) {
    await BjBet.updateOne({ _id: bet._id }, { $set: { status: "refunded", settled_at: new Date() } });
    throw new BoardError(paid.message === "Insufficient Balance." ? `You need ₹${amount}.` : paid.message, "BALANCE");
  }
  return bet.toObject();
};
const refundBet = async (id, note) => {
  const b = await BjBet.findOneAndUpdate({ _id: id, status: "active" }, { $set: { status: "refunded", payout: 0, settled_at: new Date() } }, { new: true }).lean();
  if (!b) return null;
  await wallet.credit(b.user, b.amount, "bet_refund", false, { ...tagsOf(b._id), note: `${b.table_name}: ${note}` });
  await BjBet.updateOne({ _id: b._id }, { $set: { payout: b.amount } });
  return { user: String(b.user), amount: b.amount, bet: betRef(BjBet, b._id) };
};
/** Pays a record (once): up to its stake back as a refund, the rest as winnings. */
const payBet = async (id, back, result) => {
  const current = await BjBet.findById(id).select("amount").lean();
  const status = !(back > 0) ? "lost" : back > current.amount ? "won" : back === current.amount ? "push" : "lost";
  const b = await BjBet.findOneAndUpdate({ _id: id, status: "active" }, { $set: { status, result, payout: back, settled_at: new Date() } }, { new: true }).lean();
  if (!b || back <= 0) return;
  const refund = r2(Math.min(back, b.amount));
  const won = r2(back - refund);
  if (refund > 0) await wallet.credit(b.user, refund, "bet_refund", false, { ...tagsOf(b._id), note: `${b.table_name}: ${result}` });
  if (won > 0) await wallet.credit(b.user, won, "winning_amount", true, { ...tagsOf(b._id), note: `${b.table_name}: ${result}` });
};

/** The round is over: each hand's records paid, insurance paid, the result shown for a moment. */
const settlePlan = (t, round, now) => {
  const after = [];
  let staked = 0;
  let paid = 0;
  for (const h of round.hands) {
    // A hand's money: its bet record, and its double record if doubled; the payout splits across them in proportion.
    const parts = [{ id: h.bet_id, amount: h.bet }, ...(h.double_id ? [{ id: h.double_id, amount: h.bet }] : [])];
    const stake = parts.reduce((s, p) => s + p.amount, 0);
    staked += stake;
    paid += h.back;
    parts.forEach((p, i) => {
      const share = i === parts.length - 1 ? r2(h.back - parts.slice(0, -1).reduce((s, x) => s + r2((h.back * x.amount) / stake), 0)) : r2((h.back * p.amount) / stake);
      after.push(() => payBet(p.id, share, h.result));
    });
  }
  for (const ins of Object.values(round.insurance ?? {})) {
    if (!ins?.id) continue;
    staked += ins.amount;
    const back = round.insurance_pays ? r2(ins.amount * 3) : 0;
    paid += back;
    after.push(() => payBet(ins.id, back, round.insurance_pays ? "insurance" : "lose"));
  }
  const seats = t.seats.map((s) => (s && s.state === "leaving" ? null : s));
  return {
    set: { round, seats, phase: "result", phase_ends_at: new Date(now + RESULT_MS), rounds_played: (t.rounds_played ?? 0) + 1, staked: r2((t.staked ?? 0) + staked), paid: r2((t.paid ?? 0) + paid) },
    after,
    log: { type: "result", round_no: t.round_no, dealer: round.dealer, hands: round.hands.map((h) => ({ seat: h.seat, cards: h.cards, result: h.result, bet: h.bet, doubled: h.doubled, back: h.back })), at: new Date(now) },
  };
};

/** After a step in play: the next turn's timer, or the round's end. */
const afterStep = (t, round, now, extra = {}) => {
  if (round.phase === "done") {
    const s = settlePlan({ ...t, ...extra }, round, now);
    return { ...s, set: { ...extra, ...s.set } };
  }
  const h = round.hands[round.turn];
  const leaving = t.seats[h.seat]?.state !== "playing";
  return { set: { ...extra, round, phase: round.phase, phase_ends_at: new Date(now + (leaving ? 800 : 600 + t.turn_seconds * 1000)) } };
};

/** Betting is over: deal to everyone who bet (or open betting again if nobody did). */
const dealPlan = (t, now) => {
  const bets = [...(t.bets ?? [])].sort((a, b) => a.seat - b.seat);
  const seats = t.seats.map((s, i) => (s ? { ...s, idle: bets.some((b) => b.seat === i) ? 0 : (s.idle ?? 0) + (bets.length ? 1 : 0) } : s));
  // Idle too long: stood up.
  for (let i = 0; i < seats.length; i += 1) if (seats[i] && seats[i].idle >= IDLE_ROUNDS) seats[i] = null;
  if (!bets.length) return { set: { seats, phase: "betting", phase_ends_at: seats.some(Boolean) ? new Date(now + t.bet_seconds * 1000) : null } };
  let shoe = t.shoe && t.shoe.pos < t.shoe.cut && t.shoe.cards.length - t.shoe.pos > 40 ? structuredClone(t.shoe) : null;
  if (!shoe) shoe = rules.newShoe({ no: (t.shoe?.no ?? 0) + 1 });
  const round = rules.deal(shoe, bets.map((b) => ({ seat: b.seat, amount: b.amount })));
  // Each hand carries the record its money is on.
  round.hands.forEach((h) => (h.bet_id = bets.find((b) => b.seat === h.seat).id));
  round.insurance = {};
  const extra = { seats, shoe, bets: [], last: { type: "deal", round_no: t.round_no, at: new Date(now) } };
  if (round.phase === "insurance") return { set: { ...extra, round, phase: "insurance", phase_ends_at: new Date(now + INSURANCE_MS) }, log: extra.last };
  const plan = afterStep({ ...t, seats }, round, now, extra);
  return { ...plan, log: plan.log ?? extra.last };
};

// ---- Player actions ----
const sit = (userId, tableId, seatWanted) =>
  withLock(`bjtable:${userId}`, async () => {
    if (!mongoose.isValidObjectId(tableId)) throw new BoardError("Table not found.", "NOT_FOUND");
    if (await BjTable.exists({ "seats.user": userId })) throw new BoardError("You're already sitting at a blackjack table.");
    const t0 = await load(tableId);
    if (!t0 || !t0.enabled) throw new BoardError("This table is closed.");
    const user = await User.findById(userId).select("name").lean();
    const { table } = await update(tableId, (t) => {
      if (seatOf(t, userId) >= 0) return null;
      const want = Number.isInteger(Number(seatWanted)) ? Number(seatWanted) : -1;
      const free = want >= 0 && want < t.seats.length && !t.seats[want] ? want : t.seats.findIndex((s) => !s);
      if (free < 0) throw new BoardError("The table is full.");
      const seats = t.seats.map((s) => (s ? { ...s } : s));
      seats[free] = { user: userId, name: nameOf(user), state: "playing", idle: 0, joined_at: new Date() };
      const now = Date.now();
      const last = { type: "sit", seat: free, name: nameOf(user), at: new Date(now) };
      const set = { seats, last };
      // The first player at an idle table opens the betting.
      if (t.phase === "betting" && !t.phase_ends_at) set.phase_ends_at = new Date(now + t.bet_seconds * 1000);
      return { set, log: last };
    });
    return table;
  });

const leave = (userId, tableId) =>
  withLock(`bjtable:${userId}`, async () => {
    const { table } = await update(tableId, (t) => {
      const i = seatOf(t, userId);
      if (i < 0) throw new BoardError("You aren't at this table.");
      const seats = t.seats.map((s) => (s ? { ...s } : s));
      const last = { type: "leave", seat: i, name: seats[i].name, at: new Date() };
      // A bet placed but not yet dealt comes back.
      const placed = t.phase === "betting" ? betOf(t, i) : null;
      if (inRound(t, i)) {
        seats[i].state = "leaving";
        // If it's their turn, stand at once.
        const h = t.round.phase === "play" ? t.round.hands[t.round.turn] : null;
        const set = { seats, last };
        if (h?.seat === i) set.phase_ends_at = new Date(Date.now() + 300);
        return { set, log: last };
      }
      seats[i] = null;
      const set = { seats, last, bets: (t.bets ?? []).filter((b) => b.seat !== i) };
      if (!seats.some(Boolean) && t.phase === "betting") set.phase_ends_at = null;
      return { set, log: last, after: placed ? [() => refundBet(placed.id, "left before the deal")] : [] };
    });
    return table;
  });

/** A bet while betting is open: adds `amount` to the seat's bet (up to the table's maximum). */
const bet = async (userId, tableId, amountIn) => {
  const t = await load(tableId);
  if (!t) throw new BoardError("Table not found.", "NOT_FOUND");
  const i = seatOf(t, userId);
  if (i < 0) throw new BoardError("Take a seat first.");
  if (t.phase !== "betting" || !t.phase_ends_at || new Date(t.phase_ends_at).getTime() - Date.now() < 300) throw new BoardError("Bets are closed.");
  const amount = r2(Number(amountIn));
  const had = betOf(t, i)?.amount ?? 0;
  if (!(amount > 0) || amount !== Number(amountIn)) throw new BoardError("Bet an amount in rupees.");
  if (had + amount < t.min_bet) throw new BoardError(`The smallest bet is ₹${t.min_bet}.`);
  if (had + amount > t.max_bet) throw new BoardError(`The largest bet is ₹${t.max_bet}.`);
  return withLock(`bjtable:${userId}`, async () => {
    const rec = await putUp(t, userId, i, "main", amount, t.round_no + 1);
    try {
      const { table } = await update(tableId, (cur) => {
        if (cur.phase !== "betting" || cur.round_no !== t.round_no || seatOf(cur, userId) !== i) throw new BoardError("Bets are closed.");
        const prev = betOf(cur, i);
        if (r2((prev?.amount ?? 0) + amount) > cur.max_bet) throw new BoardError(`The largest bet is ₹${cur.max_bet}.`);
        // One record per seat and round: a second chip merges into it after the debit.
        const bets = prev ? cur.bets.map((b) => (b.seat === i ? { ...b, amount: r2(b.amount + amount), extra: [...(b.extra ?? []), rec._id] } : b)) : [...(cur.bets ?? []), { seat: i, amount, id: rec._id }];
        return { set: { bets }, after: prev ? [() => mergeInto(prev.id, rec._id, amount)] : [] };
      });
      return table;
    } catch (error) {
      await refundBet(rec._id, "bet not taken");
      throw error;
    }
  });
};
/** A second chip on the same bet: its record is folded into the seat's main record. */
const mergeInto = async (mainId, extraId, amount) => {
  const folded = await BjBet.findOneAndUpdate({ _id: extraId, status: "active" }, { $set: { status: "merged", settled_at: new Date() } }).lean();
  if (folded) await BjBet.updateOne({ _id: mainId }, { $inc: { amount } });
};

/** Takes back every chip placed this round, while betting is open. */
const clearBet = async (userId, tableId) => {
  const { table, refund } = await update(tableId, (t) => {
    const i = seatOf(t, userId);
    const b = i >= 0 ? betOf(t, i) : null;
    if (!b) return null;
    if (t.phase !== "betting") throw new BoardError("Bets are closed.");
    return { set: { bets: t.bets.filter((x) => x.seat !== i) }, extra: { refund: b.id } };
  });
  if (refund) await refundBet(refund, "bet taken back");
  return table;
};

/** Insurance: { take: true } insures half the bet; false declines. */
const insure = async (userId, tableId, take) => {
  const t = await load(tableId);
  if (!t) throw new BoardError("Table not found.", "NOT_FOUND");
  const i = seatOf(t, userId);
  if (t.phase !== "insurance" || i < 0 || !t.round.hands.some((h) => h.seat === i)) throw new BoardError("Insurance isn't offered to you now.");
  if (t.round.insurance[i] != null) throw new BoardError("You've answered already.");
  const amount = r2(t.round.hands.find((h) => h.seat === i).bet / 2);
  const rec = take ? await putUp(t, userId, i, "insurance", amount, t.round_no) : null;
  try {
    const { table } = await update(tableId, (cur) => {
      if (cur.phase !== "insurance" || cur.round_no !== t.round_no || cur.round.insurance[i] != null) throw new BoardError("Insurance is closed.");
      const round = { ...cur.round, insurance: { ...cur.round.insurance, [i]: take ? { id: rec._id, amount } : false } };
      const everyone = [...new Set(round.hands.map((h) => h.seat))].every((s) => round.insurance[s] != null);
      if (!everyone) return { set: { round } };
      return closeInsurancePlan(cur, round, Date.now());
    });
    return table;
  } catch (error) {
    if (rec) await refundBet(rec._id, "insurance not taken");
    throw error;
  }
};
const closeInsurancePlan = (t, round, now) => {
  const next = rules.closeInsurance(round);
  next.insurance = round.insurance;
  next.hands.forEach((h, k) => (h.bet_id = round.hands[k].bet_id));
  return afterStep(t, next, now, { last: { type: next.dealer_blackjack ? "dealer_blackjack" : "insurance_closed", round_no: t.round_no, at: new Date(now) } });
};

/** A decision for the hand to act: hit, stand, double, split, surrender. */
const decide = async (userId, tableId, action, { auto = false } = {}) => {
  const t = await load(tableId);
  if (!t) throw new BoardError("Table not found.", "NOT_FOUND");
  if (t.phase !== "play") throw new BoardError("It isn't time to play.");
  const h = t.round.hands[t.round.turn];
  const i = auto ? h.seat : seatOf(t, userId);
  if (h.seat !== i) throw new BoardError("It isn't your turn.");
  if (!rules.options(t.round).includes(action)) throw new BoardError(`You can't ${action} now.`);
  const turn = t.round.turn;
  const user = t.seats[i]?.user ?? userId;
  // Doubling and splitting take the extra bet first.
  const rec = action === "double" || action === "split" ? await putUp(t, user, i, action, h.bet, t.round_no) : null;
  try {
    const { table } = await update(tableId, (cur) => {
      if (cur.phase !== "play" || cur.round_no !== t.round_no || cur.round.turn !== turn || cur.round.hands.length !== t.round.hands.length) throw new BoardError("The table moved on.");
      const shoe = structuredClone(cur.shoe);
      const ids = cur.round.hands.map((x) => ({ bet_id: x.bet_id, double_id: x.double_id }));
      let round;
      try {
        round = rules.act(cur.round, action, shoe);
      } catch (error) {
        if (error.rule) throw new BoardError(error.message);
        throw error;
      }
      // Carry each hand's records; a split hand gets its new record, a double its own.
      round.insurance = cur.round.insurance;
      round.hands.forEach((x, k) => {
        const src = k <= turn ? ids[k] : action === "split" && k === turn + 1 ? { bet_id: rec._id } : ids[k - (action === "split" ? 1 : 0)];
        Object.assign(x, src);
      });
      if (action === "double") round.hands[turn].double_id = rec._id;
      const now = Date.now();
      const last = { type: action, seat: i, hand: turn, auto, round_no: cur.round_no, at: new Date(now) };
      const plan = afterStep(cur, round, now, { shoe, last });
      return { ...plan, log: plan.log ?? last };
    });
    return table;
  } catch (error) {
    if (rec) await refundBet(rec._id, `${action} not taken`);
    throw error;
  }
};

// ---- The clock ----
const sweep = async () => {
  const now = new Date();
  const due = await BjTable.find({ phase_ends_at: { $lte: now } }).lean();
  for (const t of due) {
    try {
      if (t.phase === "play") {
        // Time ran out: stand.
        await decide(null, t._id, "stand", { auto: true }).catch(() => null);
        continue;
      }
      await update(t._id, (cur) => {
        const at = Date.now();
        if (!cur.phase_ends_at || new Date(cur.phase_ends_at).getTime() > at) return null;
        if (cur.phase === "betting") {
          const plan = dealPlan(cur, at);
          return { ...plan, set: { ...plan.set, round_no: (cur.bets ?? []).length ? cur.round_no + 1 : cur.round_no } };
        }
        if (cur.phase === "insurance") {
          const insurance = { ...cur.round.insurance };
          for (const h of cur.round.hands) if (insurance[h.seat] == null) insurance[h.seat] = false;
          return closeInsurancePlan(cur, { ...cur.round, insurance }, at);
        }
        if (cur.phase === "result") {
          const seats = cur.seats;
          return { set: { round: null, phase: "betting", phase_ends_at: seats.some(Boolean) ? new Date(at + cur.bet_seconds * 1000) : null, bets: [] } };
        }
        return null;
      });
    } catch (error) {
      console.error(`Blackjack table ${t._id} failed:`, error.message);
    }
  }
};

// ---- Closing ----
const refundAll = async () => {
  for (const t of await BjTable.find({}).lean()) {
    await update(t._id, (cur) => ({ set: { seats: (cur.seats ?? []).map(() => null), phase: "betting", round: null, bets: [], phase_ends_at: null, last: { type: "closed", at: new Date() } } }));
  }
  const rows = [];
  for (const b of await BjBet.find({ status: "active" }).lean()) {
    const row = await refundBet(b._id, "table closed");
    if (row) rows.push(row);
  }
  return rows;
};

const history = (userId, limit = 30) => BjBet.find({ user: userId, status: { $nin: ["active", "merged"] } }).sort({ createdAt: -1 }).limit(limit).lean();
const tableOf = (userId) => BjTable.findOne({ "seats.user": userId }).select("_id").lean();

module.exports = { KEY, TABLES, tablesOf, load, viewFor, emit, sit, leave, bet, clearBet, insure, decide, sweep, refundAll, history, tableOf, room, update };
