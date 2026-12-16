const mongoose = require("mongoose");

const { withLock } = require("../../../core/keyed-lock");
const random = require("../../../core/random");
const { broadcastRoomEach } = require("../../../core/realtime");
const PokerCashSession = require("../../../models/games/board/cash-session.model");
const PokerCashTable = require("../../../models/games/board/cash-table.model");
const BoardSeed = require("../../../models/games/board/seed.model");
const User = require("../../../models/user.model");
const { betRef } = require("../../../services/bets.service");
const wallet = require("../../../services/wallet.service");
const { BoardError } = require("./match-engine");
const rules = require("./poker.rules");

// Poker cash tables (no-limit Hold'em): sit down with a buy-in, play hands
// for real money, stand up whenever you like. Each hand is played by
// poker.rules.js; chips are counted in paise.
//
// - Sitting down takes the buy-in (between the table's minimum and maximum)
//   from the wallet; you are dealt in from the next hand. A top-up (up to the
//   maximum) is allowed while you aren't in a hand.
// - Standing up: at once if you aren't in the hand being played, otherwise
//   your hand is folded and you are paid when it ends. You get your chips
//   back: up to what you bought in for as a refund, anything above it as
//   winnings.
// - The platform takes a rake: a share of each pot that sees a flop, capped
//   (no flop, no rake; an uncalled bet is never raked).
// - A turn that runs out is checked if it can be, else folded; two in a row
//   and you sit out (skipped by the deal) until you come back. Sitting out
//   for five minutes, or a minute with no chips, stands you up.
// - Every change is one conditional write on the table's version, so two
//   actions can't both apply. The timers run with the board games' clock.
const KEY = "pokercash";
const BETWEEN_MS = 4000;
const FIRST_DEAL_MS = 2500;
const SIT_OUT_MS = 5 * 60 * 1000;
// A player who ran out of chips has this long to top up before standing up.
const BUSTED_MS = 60 * 1000;
const MISSES_TO_SIT_OUT = 2;
const LOG_KEEP = 300;
const r2 = wallet.round2;
const paise = (rupees) => Math.round(Number(rupees) * 100);
const rupees = (p) => r2((p ?? 0) / 100);

const TABLES = [
  { name: "Micro 0.50/1", small: 0.5, big: 1, min_buy: 40, max_buy: 100, seat_count: 6, rake_cap: 2, sort: 1 },
  { name: "Low 1/2", small: 1, big: 2, min_buy: 80, max_buy: 200, seat_count: 6, rake_cap: 4, sort: 2 },
  { name: "Mid 5/10", small: 5, big: 10, min_buy: 400, max_buy: 1000, seat_count: 6, rake_cap: 15, sort: 3 },
  { name: "Heads-up 1/2", small: 1, big: 2, min_buy: 80, max_buy: 200, seat_count: 2, rake_cap: 4, sort: 4 },
  // Pot-Limit Omaha (added to installs that already have tables, once).
  { name: "PLO 1/2", game: "omaha", small: 1, big: 2, min_buy: 80, max_buy: 200, seat_count: 6, rake_cap: 4, sort: 5, ensure: true },
  { name: "PLO 5/10", game: "omaha", small: 5, big: 10, min_buy: 400, max_buy: 1000, seat_count: 6, rake_cap: 15, sort: 6, ensure: true },
].map((t) => ({ rake_pct: 5, turn_seconds: 20, enabled: true, ...t }));

const room = (id) => `pokercash:${id}`;
const tagsOf = (sessionId) => ({ game: KEY, bet: betRef(PokerCashSession, sessionId) });
const nameOf = (user) => {
  const first = String(user?.name ?? "").trim().split(/\s+/)[0];
  return first ? first.slice(0, 14) : `Player ${String(user?._id ?? "").slice(-4)}`;
};

// ---- Tables ----
let ensured = false;
const tablesOf = async ({ all = false } = {}) => {
  if (!(await PokerCashTable.exists({}))) {
    await PokerCashTable.insertMany(TABLES.map(({ ensure, ...t }) => ({ ...t, seats: Array(t.seat_count).fill(null) }))).catch(() => {});
    for (const t of TABLES.filter((x) => x.ensure)) await BoardSeed.updateOne({ key: `pokercash:${t.name}` }, { $setOnInsert: { key: `pokercash:${t.name}` } }, { upsert: true }).catch(() => {});
  }
  // Default tables added later: created once (a table the admin deletes isn't created again).
  if (!ensured) {
    ensured = true;
    for (const { ensure, ...t } of TABLES.filter((x) => x.ensure)) {
      const key = `pokercash:${t.name}`;
      if (await BoardSeed.exists({ key })) continue;
      if (!(await PokerCashTable.exists({ name: t.name }))) await PokerCashTable.create({ ...t, seats: Array(t.seat_count).fill(null) }).catch(() => {});
      await BoardSeed.updateOne({ key }, { $setOnInsert: { key } }, { upsert: true }).catch(() => {});
      void ensure;
    }
  }
  return PokerCashTable.find(all ? {} : { enabled: true }).sort({ sort: 1, big: 1 }).lean();
};
const load = (id) => PokerCashTable.findById(id).lean().catch(() => null);
const seatOf = (t, userId) => (t.seats ?? []).findIndex((s) => s && String(s.user) === String(userId));
const inHand = (t, i) => Boolean(t.hand && !t.hand.done && t.hand.dealt[i]);
/** A seat's chips right now (the hand holds them while it is played). */
const chipsAt = (t, i) => (t.hand && !t.hand.done && t.hand.dealt[i] ? t.hand.stacks[i] : t.seats[i]?.stack ?? 0);

// ---- What players see ----
/** The table as `userId` sees it: everyone's chips and bets, only their own cards. */
const viewFor = (t, userId) => {
  if (!t) return t;
  const h = t.hand;
  const mine = seatOf(t, userId);
  const pub = rules.publicOf(h);
  const money = (arr) => arr?.map(rupees);
  return {
    id: String(t._id),
    name: t.name,
    small: t.small,
    big: t.big,
    min_buy: t.min_buy,
    max_buy: t.max_buy,
    seat_count: t.seat_count,
    game: t.game ?? "holdem",
    rake_pct: t.rake_pct,
    rake_cap: t.rake_cap,
    turn_seconds: t.turn_seconds,
    enabled: t.enabled,
    seats: (t.seats ?? []).map((s, i) =>
      s
        ? {
            seat: i,
            name: s.name,
            stack: rupees(chipsAt(t, i)),
            state: s.state,
            missed: s.missed,
            dealt: Boolean(h?.dealt[i]),
            folded: Boolean(h?.folded[i]),
            allin: Boolean(h && !h.done && h.allin[i]),
            bet: h && !h.done ? rupees(h.bets[i]) : 0,
          }
        : null
    ),
    hand: pub && {
      ...pub,
      bets: money(pub.bets),
      committed: money(pub.committed),
      stacks: money(pub.stacks),
      current_bet: rupees(pub.current_bet),
      min_raise: rupees(pub.min_raise),
      pot: rupees(pub.pot),
      blinds: { small: rupees(pub.blinds.small), big: rupees(pub.blinds.big) },
      result: pub.result && {
        ...pub.result,
        rake: rupees(pub.result.rake),
        pots: pub.result.pots.map((p) => ({ ...p, amount: rupees(p.amount), won: Object.fromEntries(Object.entries(p.won).map(([k, v]) => [k, rupees(v)])) })),
      },
    },
    shown: h?.done ? h.result?.shown ?? {} : {},
    my_seat: mine,
    hole: mine >= 0 && h?.dealt[mine] ? h.hole[mine] : null,
    options: mine >= 0 && h && !h.done && h.toAct === mine ? (() => {
      const o = rules.options(h, mine);
      return { check: o.check, call: rupees(o.call), bet: o.bet, limit: o.limit, raise: o.raise && { min: rupees(o.raise.min), max: rupees(o.raise.max) } };
    })() : null,
    hand_no: t.hand_no,
    next_at: t.next_at,
    turn_ends_at: t.turn_ends_at,
    last: t.last,
    server_time: Date.now(),
  };
};
const emit = (t) => broadcastRoomEach("board", room(t._id), "table", (account) => viewFor(t, account));

/** Writes `set` if the table is still at the version it was read at. */
const save = async (t, set, logEntry = null) => {
  const updated = await PokerCashTable.findOneAndUpdate(
    { _id: t._id, version: t.version },
    { $set: { ...set, version: t.version + 1 }, ...(logEntry ? { $push: { log: { $each: [logEntry], $slice: -LOG_KEEP } } } : {}) },
    { new: true }
  ).lean();
  if (updated) emit(updated);
  return updated;
};
/** Reads, changes and writes the table, retrying when another change got in first. */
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
/** Closes a session (once) and pays the chips back: up to the buy-in as a refund, the rest as winnings. */
const cashOut = async (seat, amountPaise, note) => {
  const amount = rupees(amountPaise);
  const session = await PokerCashSession.findOneAndUpdate({ _id: seat.session, status: "open" }, { $set: { status: "closed", cashout: amount, closed_at: new Date() } }, { new: true }).lean();
  if (!session) return null;
  const back = r2(Math.min(amount, session.buyin));
  const won = r2(amount - back);
  if (back > 0) await wallet.credit(session.user, back, "bet_refund", false, { ...tagsOf(session._id), note: `${session.table_name}: ${note}` });
  if (won > 0) await wallet.credit(session.user, won, "winning_amount", true, { ...tagsOf(session._id), note: `${session.table_name}: winnings` });
  return { user: String(session.user), amount, bet: betRef(PokerCashSession, session._id) };
};

// ---- Hands ----
const eligible = (t) => (t.seats ?? []).map((s, i) => (s && s.state === "playing" && s.stack > 0 ? i : -1)).filter((i) => i >= 0);

/** Deals the next hand if two or more players can play; else waits for players. */
const dealSet = (t, now) => {
  const ready = eligible(t);
  if (ready.length < 2) return { next_at: null, turn_ends_at: null };
  const n = t.seats.length;
  let button = t.hand_no === 0 ? ready[random.integer(0, ready.length - 1)] : t.button;
  if (t.hand_no > 0) {
    for (let k = 1; k <= n; k += 1) {
      const p = (t.button + k) % n;
      if (ready.includes(p)) {
        button = p;
        break;
      }
    }
  }
  const stacks = t.seats.map((s, i) => (ready.includes(i) ? s.stack : 0));
  const hand = rules.newHand({ stacks, button, blinds: { small: paise(t.small), big: paise(t.big) }, rake: { pct: t.rake_pct, cap: paise(t.rake_cap) }, game: t.game === "omaha" ? "omaha" : "holdem" });
  const set = { hand, button: hand.button, hand_no: t.hand_no + 1, next_at: null, last: { type: "deal", hand_no: t.hand_no + 1, events: hand.events, names: t.seats.map((s) => s?.name ?? null), at: new Date(now) } };
  if (hand.done) Object.assign(set, finishSet({ ...t, ...set }, hand, now));
  else set.turn_ends_at = new Date(now + 600 + t.turn_seconds * 1000);
  return set;
};

/**
 * The hand is over: chips back to the seats, the rake counted, leavers
 * paid out (after the write), players with no chips sat out, the next hand
 * a moment away.
 */
const finishSet = (t, hand, now) => {
  const seats = t.seats.map((s, i) => (s ? { ...s, stack: hand.dealt[i] ? hand.stacks[i] : s.stack } : s));
  for (const s of seats) if (s && s.stack <= 0 && s.state === "playing") Object.assign(s, { state: "sitting_out", sat_out_at: new Date(now) });
  return {
    seats,
    rake_total: r2((t.rake_total ?? 0) + rupees(hand.result?.rake ?? 0)),
    hands_played: (t.hands_played ?? 0) + 1,
    turn_ends_at: null,
    next_at: new Date(now + BETWEEN_MS),
  };
};
/** Seats marked leaving once no hand holds them: emptied, and paid after the write. */
const releaseLeavers = (seats, t) => {
  const paid = [];
  const next = seats.map((s, i) => {
    if (s && s.state === "leaving" && !inHand(t, i)) {
      paid.push(s);
      return null;
    }
    return s;
  });
  return { seats: next, paid };
};

/** Applies an action (or the server's) for the seat to act. */
const actPlan = (t, seat, action, { auto = false } = {}) => {
  const now = Date.now();
  let hand;
  try {
    hand = rules.act(t.hand, seat, action);
  } catch (error) {
    if (error.rule) throw new BoardError(error.message);
    throw error;
  }
  const seats = t.seats.map((s) => (s ? { ...s } : s));
  const me = seats[seat];
  me.missed = auto ? me.missed + 1 : 0;
  if (auto && me.missed >= MISSES_TO_SIT_OUT && me.state === "playing") Object.assign(me, { state: "sitting_out", sat_out_at: new Date(now) });
  const last = { type: action.type, seat, auto, events: hand.events, hand_no: t.hand_no, at: new Date(now) };
  let set = { hand, seats, last };
  if (hand.done) set = { ...set, ...finishSet({ ...t, seats }, hand, now) };
  else set.turn_ends_at = new Date(now + 600 + t.turn_seconds * 1000);
  const release = releaseLeavers(set.seats, { ...t, hand });
  set.seats = release.seats;
  return { set, log: last, after: release.paid.map((s) => () => cashOut(s, s.stack, "stood up")) };
};

// ---- Player actions ----
const sit = (userId, tableId, buyin) =>
  withLock(`pokercash:${userId}`, async () => {
    if (!mongoose.isValidObjectId(tableId)) throw new BoardError("Table not found.", "NOT_FOUND");
    if (await PokerCashSession.exists({ user: userId, status: "open" })) throw new BoardError("You're already sitting at a poker table.");
    const t = await load(tableId);
    if (!t || !t.enabled) throw new BoardError("This table is closed.");
    const amount = r2(Number(buyin));
    if (!(amount >= t.min_buy && amount <= t.max_buy) || r2(amount) !== Number(buyin)) throw new BoardError(`Buy in for ₹${t.min_buy} to ₹${t.max_buy}.`);
    if (!(t.seats ?? []).some((s) => !s)) throw new BoardError("The table is full.");
    const user = await User.findById(userId).select("name").lean();
    const session = await PokerCashSession.create({ user: userId, table: t._id, table_name: t.name, buyin: amount });
    const paid = await wallet.debit(userId, amount, "bet_amount", { ...tagsOf(session._id), note: `${t.name}: buy-in` });
    if (!paid.status) {
      await PokerCashSession.deleteOne({ _id: session._id });
      throw new BoardError(paid.message === "Insufficient Balance." ? `You need ₹${amount} to sit down.` : paid.message, "BALANCE");
    }
    try {
      const { table } = await update(tableId, (cur) => {
        const free = (cur.seats ?? Array(cur.seat_count).fill(null)).findIndex((s) => !s);
        if (free < 0) throw new BoardError("The table is full.");
        const seats = [...(cur.seats ?? Array(cur.seat_count).fill(null))];
        seats[free] = { user: userId, name: nameOf(user), session: session._id, stack: paise(amount), state: "playing", missed: 0, sat_out_at: null, joined_at: new Date() };
        const set = { seats, last: { type: "sit", seat: free, name: user?.name ?? "", at: new Date() } };
        // Enough players and nothing dealt: the first hand soon.
        const waiting = !cur.hand || cur.hand.done;
        if (waiting && !cur.next_at && eligible({ ...cur, seats }).length >= 2) set.next_at = new Date(Date.now() + FIRST_DEAL_MS);
        return { set, log: set.last };
      });
      return table;
    } catch (error) {
      await cashOut({ session: session._id }, paise(amount), "no seat");
      throw error;
    }
  });

const leave = async (userId, tableId) => {
  const { table } = await update(tableId, (t) => {
    const i = seatOf(t, userId);
    if (i < 0) throw new BoardError("You aren't at this table.");
    const seats = t.seats.map((s) => (s ? { ...s } : s));
    // In the hand: folded now, paid when the hand ends. All in, there is nothing
    // left to decide: the hand stays in and the player is paid what it wins.
    if (inHand(t, i)) {
      const allIn = t.hand.allin[i] && !t.hand.folded[i];
      const hand = allIn ? t.hand : rules.forceFold(t.hand, i);
      seats[i].state = "leaving";
      let set = { hand, seats, last: { type: "leave", seat: i, events: allIn ? [] : hand.events, hand_no: t.hand_no, at: new Date() } };
      if (hand.done) set = { ...set, ...finishSet({ ...t, seats }, hand, Date.now()) };
      else if (hand.toAct !== t.hand.toAct) set.turn_ends_at = new Date(Date.now() + 600 + t.turn_seconds * 1000);
      const release = releaseLeavers(set.seats, { ...t, hand });
      set.seats = release.seats;
      return { set, log: set.last, after: release.paid.map((s) => () => cashOut(s, s.stack, "stood up")) };
    }
    const seat = seats[i];
    seats[i] = null;
    return { set: { seats, last: { type: "leave", seat: i, at: new Date() } }, after: [() => cashOut(seat, seat.stack, "stood up")] };
  });
  return table;
};

const topup = (userId, tableId, amountRupees) =>
  withLock(`pokercash:${userId}`, async () => {
    const t = await load(tableId);
    if (!t) throw new BoardError("Table not found.", "NOT_FOUND");
    const i = seatOf(t, userId);
    if (i < 0) throw new BoardError("You aren't at this table.");
    if (inHand(t, i)) throw new BoardError("Top up between hands.");
    const amount = r2(Number(amountRupees));
    const headroom = r2(t.max_buy - rupees(t.seats[i].stack));
    if (!(amount > 0) || amount > headroom) throw new BoardError(headroom > 0 ? `Top up by up to ₹${headroom}.` : "You're at the table's maximum.");
    const session = t.seats[i].session;
    const paid = await wallet.debit(userId, amount, "bet_amount", { ...tagsOf(session), note: `${t.name}: top-up` });
    if (!paid.status) throw new BoardError(paid.message === "Insufficient Balance." ? `You need ₹${amount}.` : paid.message, "BALANCE");
    try {
      const { table } = await update(tableId, (cur) => {
        const j = seatOf(cur, userId);
        if (j < 0 || inHand(cur, j)) throw new BoardError("Top up between hands.");
        const seats = cur.seats.map((s) => (s ? { ...s } : s));
        seats[j].stack += paise(amount);
        if (seats[j].state === "sitting_out" && seats[j].missed < MISSES_TO_SIT_OUT) Object.assign(seats[j], { state: "playing", sat_out_at: null });
        const set = { seats };
        if ((!cur.hand || cur.hand.done) && !cur.next_at && eligible({ ...cur, seats }).length >= 2) set.next_at = new Date(Date.now() + FIRST_DEAL_MS);
        return { set };
      });
      await PokerCashSession.updateOne({ _id: session }, { $inc: { buyin: amount } });
      return table;
    } catch (error) {
      await wallet.credit(userId, amount, "bet_refund", false, { ...tagsOf(session), note: `${t.name}: top-up returned` });
      throw error;
    }
  });

/** Back from sitting out (with chips): dealt in from the next hand. */
const sitIn = async (userId, tableId) => {
  const { table } = await update(tableId, (t) => {
    const i = seatOf(t, userId);
    if (i < 0) throw new BoardError("You aren't at this table.");
    if (t.seats[i].state !== "sitting_out") return null;
    if (!(t.seats[i].stack > 0)) throw new BoardError("Top up first.");
    const seats = t.seats.map((s) => (s ? { ...s } : s));
    Object.assign(seats[i], { state: "playing", missed: 0, sat_out_at: null });
    const set = { seats };
    if ((!t.hand || t.hand.done) && !t.next_at && eligible({ ...t, seats }).length >= 2) set.next_at = new Date(Date.now() + FIRST_DEAL_MS);
    return { set };
  });
  return table;
};

/** A player's action: { type: "fold" | "check" | "call" | "allin" } or { type: "raise", to } (rupees). */
const move = async (userId, tableId, body = {}) => {
  const type = String(body.type ?? "");
  if (!["fold", "check", "call", "raise", "allin"].includes(type)) throw new BoardError("Unknown action.");
  const { table } = await update(tableId, (t) => {
    const i = seatOf(t, userId);
    if (i < 0) throw new BoardError("You aren't at this table.");
    if (!t.hand || t.hand.done || t.hand.toAct !== i) throw new BoardError("It isn't your turn.");
    return actPlan(t, i, type === "raise" ? { type, to: paise(body.to) } : { type });
  });
  return table;
};

// ---- The clock ----
/** Turns that ran out, hands to deal, and players who sat out too long. */
const sweep = async () => {
  const now = new Date();
  const due = await PokerCashTable.find({ $or: [{ turn_ends_at: { $lte: now } }, { next_at: { $lte: now } }, { "seats.state": "sitting_out" }] }).lean();
  for (const t of due) {
    try {
      await update(t._id, (cur) => {
        const at = Date.now();
        if (cur.hand && !cur.hand.done && cur.turn_ends_at && new Date(cur.turn_ends_at).getTime() <= at) {
          const seat = cur.hand.toAct;
          return actPlan(cur, seat, rules.autoAction(cur.hand, seat), { auto: true });
        }
        if ((!cur.hand || cur.hand.done) && cur.next_at && new Date(cur.next_at).getTime() <= at) {
          // Stand up anyone sitting out too long or with no chips first.
          const seats = cur.seats.map((s) => (s ? { ...s } : s));
          const paid = [];
          seats.forEach((s, i) => {
            const away = at - new Date(s?.sat_out_at ?? at).getTime();
            if (s && s.state !== "playing" && (s.state === "leaving" || away >= SIT_OUT_MS || (s.stack <= 0 && away >= BUSTED_MS))) {
              paid.push(s);
              seats[i] = null;
            }
          });
          const set = { seats, ...dealSet({ ...cur, seats }, at) };
          return { set, log: set.last, after: paid.map((s) => () => cashOut(s, s.stack, "stood up")) };
        }
        // Between hands with nothing due: stand up whoever sat out too long.
        if (!cur.hand || cur.hand.done) {
          const stale = cur.seats.map((s, i) => {
            const away = at - new Date(s?.sat_out_at ?? at).getTime();
            return s && s.state === "sitting_out" && (away >= SIT_OUT_MS || (s.stack <= 0 && away >= BUSTED_MS)) ? i : -1;
          }).filter((i) => i >= 0);
          if (!stale.length) return null;
          const seats = cur.seats.map((s) => (s ? { ...s } : s));
          const paid = stale.map((i) => seats[i]);
          for (const i of stale) seats[i] = null;
          return { set: { seats }, after: paid.map((s) => () => cashOut(s, s.stack, "sat out too long")) };
        }
        return null;
      });
    } catch (error) {
      console.error(`Poker table ${t._id} failed:`, error.message);
    }
  }
};

// ---- Closing ----
/** Ends every table's play: a hand in progress is called off (bets back), everyone is paid out. */
const refundAll = async () => {
  const rows = [];
  for (const t of await PokerCashTable.find({}).lean()) {
    const { table, paid } = await update(t._id, (cur) => {
      const h = cur.hand && !cur.hand.done ? cur.hand : null;
      const seats = cur.seats ?? [];
      const out = seats.map((s, i) => (s ? { s, chips: h && h.dealt[i] ? h.stacks[i] + h.committed[i] : s.stack } : null)).filter(Boolean);
      return { set: { seats: seats.map(() => null), hand: null, next_at: null, turn_ends_at: null, last: { type: "closed", at: new Date() } }, extra: { paid: out } };
    });
    void table;
    for (const { s, chips } of paid ?? []) {
      const row = await cashOut(s, chips, "table closed");
      if (row) rows.push(row);
    }
  }
  return rows;
};

const history = (userId, limit = 20) => PokerCashSession.find({ user: userId }).sort({ createdAt: -1 }).limit(limit).lean();
const openSessionOf = (userId) => PokerCashSession.findOne({ user: userId, status: "open" }).lean();

module.exports = { KEY, TABLES, tablesOf, load, viewFor, emit, sit, leave, topup, sitIn, move, sweep, refundAll, history, openSessionOf, room, paise, rupees, update };
