const mongoose = require("mongoose");

const { withLock } = require("../../../core/keyed-lock");
const { broadcastRoomEach } = require("../../../core/realtime");
const ChemmyStake = require("../../../models/games/board/chemmy-stake.model");
const ChemmyTable = require("../../../models/games/board/chemmy-table.model");
const User = require("../../../models/user.model");
const { betRef } = require("../../../services/bets.service");
const wallet = require("../../../services/wallet.service");
const { BoardError } = require("./match-engine");
const rules = require("./baccarat.rules");

// Chemin de fer: baccarat where the players hold the bank in turn
// (baccarat.rules.js plays each coup from a 6-deck shoe).
//
// - The banker sets a bank (between the table's minimum and maximum) or
//   passes the shoe to the next seat. A banker who won (or tied) may only
//   continue with the whole bank, or pass.
// - The punters, in seat order from the banker's left (a player who lost a
//   banco last coup goes first: "banco suivi"), each may call Banco (play the
//   whole bank alone; only while nobody has staked), stake part of what is
//   left uncovered, or pass. The part nobody covers goes back to the banker.
// - The biggest stake (the banco, else the biggest, first in order on a tie)
//   plays the Player hand: draws on 0-4, stands on 6-7, chooses on 5. The
//   banker draws by the Chemin de fer table and chooses at 3 against a 9 and
//   at 5 against a 4. A choice not made in time is played as punto banco would.
// - Player wins: the punters are paid even money and the shoe moves to the
//   next seat. Banker wins: the banker takes the stakes less the platform's
//   commission and may continue with the bank. Tie: everyone's money back;
//   the banker keeps the shoe.
// - Every stake is its own record: taken from the wallet when it is put up,
//   paid (or refunded) when the coup ends, so no money sits on the table
//   between coups. A turn that runs out passes (or plays the default); three
//   in a row and the player is stood up.
const KEY = "chemmy";
const RESULT_MS = 5000;
const MAX_MISSES = 3;
const LOG_KEEP = 300;
const DECKS = 6;
const r2 = wallet.round2;

const TABLES = [
  { name: "Salon 50", min_bank: 50, max_bank: 500, min_stake: 10, seat_count: 6, sort: 1 },
  { name: "Salon 200", min_bank: 200, max_bank: 2000, min_stake: 20, seat_count: 6, sort: 2 },
  { name: "Duel 100", min_bank: 100, max_bank: 1000, min_stake: 10, seat_count: 2, sort: 3 },
].map((t) => ({ commission_pct: 5, turn_seconds: 15, enabled: true, ...t }));

const room = (id) => `chemmy:${id}`;
const tagsOf = (stakeId) => ({ game: KEY, bet: betRef(ChemmyStake, stakeId) });
const nameOf = (user) => {
  const first = String(user?.name ?? "").trim().split(/\s+/)[0];
  return first ? first.slice(0, 14) : `Player ${String(user?._id ?? "").slice(-4)}`;
};
const rule = (fn) => {
  try {
    return fn();
  } catch (error) {
    if (error.rule) throw new BoardError(error.message);
    throw error;
  }
};

// ---- Tables ----
const tablesOf = async ({ all = false } = {}) => {
  if (!(await ChemmyTable.exists({}))) await ChemmyTable.insertMany(TABLES.map((t) => ({ ...t, seats: Array(t.seat_count).fill(null) }))).catch(() => {});
  return ChemmyTable.find(all ? {} : { enabled: true }).sort({ sort: 1, min_bank: 1 }).lean();
};
const load = (id) => ChemmyTable.findById(id).lean().catch(() => null);
const seatOf = (t, userId) => (t.seats ?? []).findIndex((s) => s && String(s.user) === String(userId));
const playing = (t, i) => Boolean(t.seats?.[i] && t.seats[i].state === "playing");
const playingCount = (t) => (t.seats ?? []).filter((s) => s && s.state === "playing").length;
/** The next seat after `from` (going round) whose player is playing. */
const nextSeat = (t, from) => {
  const n = t.seats.length;
  for (let k = 1; k <= n; k += 1) {
    const i = (((from + k) % n) + n) % n;
    if (playing(t, i)) return i;
  }
  return -1;
};
/** The punters' order: from the banker's left round the table; banco suivi first. */
const punterOrder = (t, banker) => {
  const n = t.seats.length;
  const order = [];
  for (let k = 1; k < n; k += 1) {
    const i = (banker + k) % n;
    if (playing(t, i)) order.push(i);
  }
  if (t.suivi != null && order.includes(t.suivi)) return [t.suivi, ...order.filter((i) => i !== t.suivi)];
  return order;
};
const turnEnds = (t, now) => new Date(now + 600 + t.turn_seconds * 1000);
const staked = (coup) => r2((coup?.stakes ?? []).reduce((s, x) => s + x.amount, 0));
/** Who decides now in a coup being played: the Player hand's punter or the banker. */
const deciderOf = (coup) => {
  const choice = coup?.hand && rules.chemmyChoice(coup.hand);
  if (!choice) return null;
  return { who: choice.who, seat: choice.who === "player" ? coup.rep : coup.banker_seat, default: choice.default };
};
/** Whether this seat has money in the coup on the table. */
const hasMoneyIn = (t, i) => Boolean(t.coup && !t.coup.settled && (t.coup.banker_seat === i || t.coup.stakes.some((s) => s.seat === i)));

// ---- What players see ----
/** A hand as `seat` may see it: the Player's first two cards to its punter, the Banker's to the banker; third cards to all; everything at the end. */
const visibleHand = (coup, seat) => {
  const h = coup?.hand;
  if (!h) return null;
  if (h.done) return rules.chemmyPublic(h);
  const show = (cards, mine) => cards.map((c, i) => (mine || i >= 2 ? c : null));
  const player = show(h.player, seat === coup.rep);
  const banker = show(h.banker, seat === coup.banker_seat);
  const total = (cards) => (cards.every(Boolean) ? rules.totalOf(cards) : null);
  return { player, banker, totals: { player: total(player), banker: total(banker) }, step: h.step, done: false, result: null };
};

const viewFor = (t, userId) => {
  if (!t) return t;
  const mine = seatOf(t, userId);
  const coup = t.coup;
  const decider = t.phase === "play" ? deciderOf(coup) : null;
  const offerSeat = t.phase === "offers" ? coup.order[coup.idx] : null;
  const total = staked(coup);
  let options = null;
  if (mine >= 0 && (playing(t, mine) || decider?.seat === mine)) {
    if (t.phase === "bank" && t.banker === mine) options = { bank: t.carry != null ? { carry: t.carry } : { min: t.min_bank, max: t.max_bank } };
    else if (t.phase === "offers" && offerSeat === mine) {
      const left = r2(coup.bank - total);
      options = { offer: { banco: coup.stakes.length === 0, min: Math.min(t.min_stake, left), max: left } };
    } else if (decider && decider.seat === mine) options = { decide: { who: decider.who, choices: ["draw", "stand"] } };
  }
  return {
    id: String(t._id),
    name: t.name,
    min_bank: t.min_bank,
    max_bank: t.max_bank,
    min_stake: t.min_stake,
    seat_count: t.seat_count,
    commission_pct: t.commission_pct,
    turn_seconds: t.turn_seconds,
    enabled: t.enabled,
    seats: (t.seats ?? []).map((s, i) =>
      s
        ? {
            seat: i,
            name: s.name,
            state: s.state,
            missed: s.missed ?? 0,
            stake: coup && !coup.settled ? coup.stakes.find((x) => x.seat === i)?.amount ?? null : null,
            banco: Boolean(coup && coup.banco === i),
          }
        : null
    ),
    phase: t.phase,
    banker: t.banker,
    carry: t.carry,
    suivi: t.suivi,
    coup_no: t.coup_no,
    coup: coup && {
      no: coup.no,
      bank: coup.bank,
      banker_seat: coup.banker_seat,
      staked: total,
      covered: coup.covered ?? null,
      left: r2(coup.bank - total),
      stakes: coup.stakes.map((s) => ({ seat: s.seat, name: s.name, amount: s.amount, banco: Boolean(s.banco) })),
      banco: coup.banco,
      rep: coup.rep ?? null,
      offer_seat: offerSeat,
      decider: decider && { seat: decider.seat, who: decider.who },
      hand: visibleHand(coup, mine),
      result: coup.result ?? null,
      payouts: coup.settled ? coup.payouts : null,
      commission: coup.commission ?? 0,
    },
    shoe: t.shoe ? { no: t.shoe.no, left: t.shoe.cards.length - t.shoe.pos, size: t.shoe.cards.length } : null,
    my_seat: mine,
    options,
    turn_ends_at: t.turn_ends_at,
    next_at: t.next_at,
    last: t.last,
    server_time: Date.now(),
  };
};
const emit = (t) => broadcastRoomEach("board", room(t._id), "table", (account) => viewFor(t, account));

/** Writes `set` if the table is still at the version it was read at. */
const save = async (t, set, logEntry = null) => {
  const updated = await ChemmyTable.findOneAndUpdate(
    { _id: t._id, version: t.version },
    { $set: { ...set, version: t.version + 1 }, ...(logEntry ? { $push: { log: { $each: [logEntry], $slice: -LOG_KEEP } } } : {}) },
    { new: true }
  ).lean();
  if (updated) emit(updated);
  return updated;
};
/** Reads, changes and writes the table, retrying when another change got in first; `after` runs once it is saved. */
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
/** Takes a stake (or a bank) from the wallet; its record is what the money is tagged with. */
const putUp = async (t, userId, seat, role, amount, banco = false) => {
  const stake = await ChemmyStake.create({ table: t._id, table_name: t.name, coup_no: role === "banker" ? t.coup_no + 1 : t.coup_no, user: userId, seat, role, amount, banco });
  const paid = await wallet.debit(userId, amount, "bet_amount", { ...tagsOf(stake._id), note: `${t.name}: ${role === "banker" ? "bank" : banco ? "banco" : "stake"}` });
  if (!paid.status) {
    await ChemmyStake.updateOne({ _id: stake._id }, { $set: { status: "refunded", settled_at: new Date() } });
    throw new BoardError(paid.message === "Insufficient Balance." ? `You need ₹${amount}.` : paid.message, "BALANCE");
  }
  return stake.toObject();
};
/** Gives a stake back whole (once). */
const refundStake = async (id, note) => {
  const s = await ChemmyStake.findOneAndUpdate({ _id: id, status: "active" }, { $set: { status: "refunded", payout: 0, settled_at: new Date() } }, { new: true }).lean();
  if (!s) return null;
  await wallet.credit(s.user, s.amount, "bet_refund", false, { ...tagsOf(s._id), note: `${s.table_name}: ${note}` });
  await ChemmyStake.updateOne({ _id: s._id }, { $set: { payout: s.amount } });
  return { user: String(s.user), amount: s.amount, bet: betRef(ChemmyStake, s._id) };
};
/** Settles a stake (once): `back` returned as a refund, `won` paid as winnings. */
const payStake = async (id, { status, back = 0, won = 0, commission = 0, covered }) => {
  const set = { status, payout: r2(back + won), commission, settled_at: new Date(), ...(covered != null ? { covered } : {}) };
  const s = await ChemmyStake.findOneAndUpdate({ _id: id, status: "active" }, { $set: set }, { new: true }).lean();
  if (!s) return null;
  if (back > 0) await wallet.credit(s.user, back, "bet_refund", false, { ...tagsOf(s._id), note: `${s.table_name}: ${status === "push" ? "tie, stake back" : "stake back"}` });
  if (won > 0) await wallet.credit(s.user, won, "winning_amount", true, { ...tagsOf(s._id), note: `${s.table_name}: ${s.role === "banker" ? "bank won" : "won"}` });
  return s;
};

// ---- The coup ----
/** Back to the bank (or idle with fewer than two players), with `banker` holding the shoe. */
const bankPhase = (t, seats, now, banker, carry = null) => {
  const tt = { ...t, seats };
  if (playingCount(tt) < 2) return { seats, phase: "idle", coup: null, carry: null, turn_ends_at: null, next_at: null, banker: playing(tt, banker) ? banker : Math.max(0, nextSeat(tt, banker)) };
  const holder = playing(tt, banker) ? banker : nextSeat(tt, banker);
  return { seats, phase: "bank", banker: holder, carry: holder === banker ? carry : null, coup: null, turn_ends_at: turnEnds(t, now), next_at: null };
};

/** The offers are over: void if nobody staked; else the uncovered part goes back and the cards are dealt. */
const closeOffers = (t, coup, seats, now) => {
  const total = staked(coup);
  if (total <= 0) {
    const set = { ...bankPhase(t, seats, now, coup.banker_seat, null), suivi: null };
    return { set, after: [() => refundStake(coup.banker_stake, "nobody covered the bank")], log: { type: "void", coup_no: coup.no, at: new Date(now) } };
  }
  const uncovered = r2(coup.bank - total);
  let rep = coup.banco;
  if (rep == null) {
    let best = -1;
    for (const seat of coup.order) {
      const s = coup.stakes.find((x) => x.seat === seat);
      if (s && s.amount > best) {
        best = s.amount;
        rep = seat;
      }
    }
  }
  // A coup takes at most six cards; a shoe whose cut card is out (or nearly empty) is replaced.
  let shoe = t.shoe && !rules.cutReached(t.shoe) && t.shoe.cards.length - t.shoe.pos >= 6 ? structuredClone(t.shoe) : null;
  if (!shoe) {
    const fresh = rules.newShoe({ decks: DECKS, cutFromEnd: 16 });
    shoe = { cards: fresh.cards, pos: fresh.pos, cut: fresh.cut, no: (t.shoe?.no ?? 0) + 1 };
  }
  const hand = rules.chemmyStart(shoe);
  const next = { ...coup, covered: total, uncovered, rep, hand };
  const after = uncovered > 0 ? [() => partRefund(coup.banker_stake, uncovered, total)] : [() => ChemmyStake.updateOne({ _id: coup.banker_stake }, { $set: { covered: total } })];
  const log = { type: "deal", coup_no: coup.no, bank: coup.bank, covered: total, rep, at: new Date(now) };
  if (hand.done) {
    const settled = settlePlan({ ...t, shoe }, next, seats, now);
    return { set: { ...settled.set, shoe }, after: [...after, ...settled.after], log: { ...log, ...settled.log } };
  }
  return { set: { seats, coup: next, shoe, phase: "play", turn_ends_at: turnEnds(t, now) }, after, log };
};
/** The part of a bank nobody covered, straight back to the banker (the rest stays on the coup). */
const partRefund = async (id, amount, covered) => {
  const s = await ChemmyStake.findOneAndUpdate({ _id: id, status: "active", covered: null }, { $set: { covered } }, { new: true }).lean();
  if (!s) return;
  await wallet.credit(s.user, amount, "bet_refund", false, { ...tagsOf(s._id), note: `${s.table_name}: uncovered bank back` });
};

/** The coup is over: who is paid what, the commission, and who holds the shoe next. */
const settlePlan = (t, coup, seats, now) => {
  const r = coup.hand.result;
  const total = staked(coup);
  const covered = coup.covered;
  const payouts = {};
  const after = [];
  let commission = 0;
  let banker = coup.banker_seat;
  let carry = null;
  let suivi = null;
  if (r.winner === "player") {
    for (const s of coup.stakes) {
      payouts[s.seat] = r2(s.amount * 2);
      after.push(() => payStake(s.id, { status: "won", back: s.amount, won: s.amount }));
    }
    payouts[coup.banker_seat] = 0;
    after.push(() => payStake(coup.banker_stake, { status: "lost", covered }));
    banker = nextSeat({ ...t, seats }, coup.banker_seat);
  } else if (r.winner === "banker") {
    commission = r2((total * t.commission_pct) / 100);
    const won = r2(total - commission);
    for (const s of coup.stakes) {
      payouts[s.seat] = 0;
      after.push(() => payStake(s.id, { status: "lost" }));
    }
    payouts[coup.banker_seat] = r2(covered + won);
    after.push(() => payStake(coup.banker_stake, { status: "won", back: covered, won, commission, covered }));
    carry = r2(covered + won);
    suivi = coup.banco;
  } else {
    for (const s of coup.stakes) {
      payouts[s.seat] = s.amount;
      after.push(() => payStake(s.id, { status: "push", back: s.amount }));
    }
    payouts[coup.banker_seat] = covered;
    after.push(() => payStake(coup.banker_stake, { status: "push", back: covered, covered }));
    carry = covered;
  }
  // Players who asked to leave go once the coup is paid.
  const nextSeats = seats.map((s) => (s && s.state === "leaving" ? null : s));
  return {
    set: {
      seats: nextSeats,
      coup: { ...coup, result: r, settled: true, payouts, commission, next_banker: banker, carry },
      phase: "result",
      suivi,
      turn_ends_at: null,
      next_at: new Date(now + RESULT_MS),
      commission_total: r2((t.commission_total ?? 0) + commission),
      coups_played: (t.coups_played ?? 0) + 1,
    },
    after,
    log: { type: "result", coup_no: coup.no, winner: r.winner, totals: r.totals, player: r.cards.player, banker: r.cards.banker, payouts, commission },
  };
};

/** Moves the offers on to the next punter still playing, or closes them. */
const nextOffer = (t, coup, seats, now) => {
  let idx = coup.idx + 1;
  const tt = { ...t, seats };
  while (idx < coup.order.length && !playing(tt, coup.order[idx])) idx += 1;
  const covered = staked(coup) >= coup.bank;
  if (coup.banco != null || covered || idx >= coup.order.length) return closeOffers(t, { ...coup, idx }, seats, now);
  return { set: { seats, coup: { ...coup, idx }, turn_ends_at: turnEnds(t, now) } };
};

/** A draw-or-stand decision (or the default one when time ran out). */
const decidePlan = (t, decision, now, { auto = false } = {}) => {
  const d = deciderOf(t.coup);
  const shoe = structuredClone(t.shoe);
  const hand = rule(() => rules.chemmyDecide(t.coup.hand, d.who, decision, shoe));
  const seats = t.seats.map((s) => (s ? { ...s } : s));
  const me = seats[d.seat];
  if (me) me.missed = auto ? (me.missed ?? 0) + 1 : 0;
  const coup = { ...t.coup, hand };
  const log = { type: "decide", who: d.who, seat: d.seat, decision, auto, coup_no: coup.no, at: new Date(now) };
  if (hand.done) {
    const settled = settlePlan({ ...t, shoe }, coup, seats, now);
    return { set: { ...settled.set, shoe }, after: settled.after, log: { ...log, ...settled.log, type: "result" } };
  }
  return { set: { seats, coup, shoe, turn_ends_at: turnEnds(t, now) }, log };
};

// ---- Player actions ----
const sit = (userId, tableId) =>
  withLock(`chemmy:${userId}`, async () => {
    if (!mongoose.isValidObjectId(tableId)) throw new BoardError("Table not found.", "NOT_FOUND");
    if (await ChemmyTable.exists({ "seats.user": userId })) throw new BoardError("You're already sitting at a Chemin de fer table.");
    const t0 = await load(tableId);
    if (!t0 || !t0.enabled) throw new BoardError("This table is closed.");
    if ((await wallet.availableForBet(userId, t0.min_stake)) < t0.min_stake) throw new BoardError(`You need at least ₹${t0.min_stake} to sit here.`, "BALANCE");
    const user = await User.findById(userId).select("name").lean();
    const { table } = await update(tableId, (t) => {
      if (seatOf(t, userId) >= 0) return null;
      const free = (t.seats ?? []).findIndex((s) => !s);
      if (free < 0) throw new BoardError("The table is full.");
      const seats = t.seats.map((s) => (s ? { ...s } : s));
      seats[free] = { user: userId, name: nameOf(user), state: "playing", missed: 0, joined_at: new Date() };
      const now = Date.now();
      let set = { seats, last: { type: "sit", seat: free, name: nameOf(user), at: new Date(now) } };
      if (t.phase === "idle" && playingCount({ seats }) >= 2) set = { ...set, ...bankPhase(t, seats, now, playing(t, t.banker) ? t.banker : nextSeat({ ...t, seats }, free)) };
      return { set, log: set.last };
    });
    return table;
  });

const leave = (userId, tableId) =>
  withLock(`chemmy:${userId}`, async () => {
    const { table } = await update(tableId, (t) => {
      const i = seatOf(t, userId);
      if (i < 0) throw new BoardError("You aren't at this table.");
      const now = Date.now();
      const seats = t.seats.map((s) => (s ? { ...s } : s));
      const last = { type: "leave", seat: i, name: seats[i].name, at: new Date(now) };
      // The banker leaving while punters are covering: the coup is called off, every stake back.
      if (t.phase === "offers" && t.coup.banker_seat === i) {
        seats[i] = null;
        const ids = [t.coup.banker_stake, ...t.coup.stakes.map((s) => s.id)];
        return { set: { ...bankPhase(t, seats, now, i, null), last }, after: ids.map((id) => () => refundStake(id, "the banker left")), log: last };
      }
      // Money in a coup being played: stay until it is paid (decisions are played for you).
      if (hasMoneyIn(t, i)) {
        seats[i].state = "leaving";
        return { set: { seats, last }, log: last };
      }
      seats[i] = null;
      if (t.phase === "bank" && t.banker === i) return { set: { ...bankPhase(t, seats, now, nextSeat({ ...t, seats }, i), null), last }, log: last };
      if (t.phase === "offers" && t.coup.order[t.coup.idx] === i) {
        const plan = nextOffer(t, t.coup, seats, now);
        return { ...plan, set: { ...plan.set, last }, log: plan.log ?? last };
      }
      if (playingCount({ seats }) < 2 && ["bank", "idle"].includes(t.phase)) return { set: { ...bankPhase(t, seats, now, t.banker, null), last }, log: last };
      return { set: { seats, last }, log: last };
    });
    return table;
  });

/** The banker: { type: "bank", amount } (a new bank), { type: "continue" } (the whole bank after a win or tie), or { type: "pass" }. */
const bankAction = async (userId, tableId, body) => {
  const t = await load(tableId);
  if (!t) throw new BoardError("Table not found.", "NOT_FOUND");
  const i = seatOf(t, userId);
  if (i < 0) throw new BoardError("You aren't at this table.");
  if (t.phase !== "bank" || t.banker !== i) throw new BoardError("It isn't your bank.");
  const now = Date.now();
  if (body.type === "pass") {
    const { table } = await update(tableId, (cur) => {
      if (cur.phase !== "bank" || cur.banker !== i) throw new BoardError("It isn't your bank.");
      const seats = cur.seats.map((s) => (s ? { ...s } : s));
      seats[i].missed = 0;
      const last = { type: "pass", seat: i, at: new Date(now) };
      return { set: { ...bankPhase(cur, seats, now, nextSeat(cur, i), null), last }, log: last };
    });
    return table;
  }
  let amount;
  if (t.carry != null) {
    if (body.type !== "continue") throw new BoardError(`Continue with the whole bank (₹${t.carry}) or pass the shoe.`);
    amount = t.carry;
  } else {
    amount = r2(Number(body.amount));
    if (!(amount >= t.min_bank && amount <= t.max_bank) || amount !== Number(body.amount)) throw new BoardError(`Set a bank of ₹${t.min_bank} to ₹${t.max_bank}.`);
  }
  return withLock(`chemmy:${userId}`, async () => {
    const stake = await putUp(t, userId, i, "banker", amount);
    try {
      const { table } = await update(tableId, (cur) => {
        if (cur.phase !== "bank" || cur.banker !== i || cur.coup_no !== t.coup_no || seatOf(cur, userId) !== i) throw new BoardError("The table moved on.");
        const seats = cur.seats.map((s) => (s ? { ...s } : s));
        seats[i].missed = 0;
        const order = punterOrder(cur, i);
        const coup = { no: cur.coup_no + 1, bank: amount, banker_seat: i, banker_user: userId, banker_name: seats[i].name, banker_stake: stake._id, stakes: [], banco: null, order, idx: 0 };
        const last = { type: t.carry != null ? "continue" : "bank", seat: i, amount, coup_no: coup.no, at: new Date(now) };
        if (!order.length) throw new BoardError("Nobody is here to play against the bank.");
        return { set: { seats, coup, coup_no: coup.no, phase: "offers", carry: null, turn_ends_at: turnEnds(cur, now), last }, log: last };
      });
      return table;
    } catch (error) {
      await refundStake(stake._id, "bank not set");
      throw error;
    }
  });
};

/** A punter's turn: { type: "banco" }, { type: "stake", amount } or { type: "pass" }. */
const offerAction = async (userId, tableId, body) => {
  const t = await load(tableId);
  if (!t) throw new BoardError("Table not found.", "NOT_FOUND");
  const i = seatOf(t, userId);
  if (i < 0) throw new BoardError("You aren't at this table.");
  if (t.phase !== "offers" || t.coup.order[t.coup.idx] !== i) throw new BoardError("It isn't your turn.");
  const now = Date.now();
  const coupNo = t.coup.no;
  const idx = t.coup.idx;
  const check = (cur) => {
    if (cur.phase !== "offers" || cur.coup?.no !== coupNo || cur.coup.idx !== idx || cur.coup.order[idx] !== i) throw new BoardError("The table moved on.");
  };
  if (body.type === "pass") {
    const { table } = await update(tableId, (cur) => {
      check(cur);
      const seats = cur.seats.map((s) => (s ? { ...s } : s));
      seats[i].missed = 0;
      const plan = nextOffer(cur, cur.coup, seats, now);
      const last = { type: "pass", seat: i, coup_no: coupNo, at: new Date(now) };
      return { ...plan, set: { ...plan.set, last }, log: plan.log ?? last };
    });
    return table;
  }
  const left = r2(t.coup.bank - staked(t.coup));
  let amount;
  const banco = body.type === "banco";
  if (banco) {
    if (t.coup.stakes.length) throw new BoardError("Banco is only open before anyone stakes.");
    amount = t.coup.bank;
  } else if (body.type === "stake") {
    amount = r2(Number(body.amount));
    const least = Math.min(t.min_stake, left);
    if (!(amount >= least && amount <= left) || amount !== Number(body.amount)) throw new BoardError(`Stake ₹${least} to ₹${left}.`);
  } else throw new BoardError("Banco, stake or pass.");
  return withLock(`chemmy:${userId}`, async () => {
    const stake = await putUp(t, userId, i, "punter", amount, banco);
    try {
      const { table } = await update(tableId, (cur) => {
        check(cur);
        const seats = cur.seats.map((s) => (s ? { ...s } : s));
        seats[i].missed = 0;
        const coup = { ...cur.coup, stakes: [...cur.coup.stakes, { seat: i, user: userId, name: seats[i].name, amount, id: stake._id, banco }], banco: banco ? i : cur.coup.banco };
        const plan = nextOffer(cur, coup, seats, now);
        const last = { type: banco ? "banco" : "stake", seat: i, amount, coup_no: coupNo, at: new Date(now) };
        return { ...plan, set: { ...plan.set, last }, log: plan.log ? { ...last, ...plan.log, type: plan.log.type } : last };
      });
      return table;
    } catch (error) {
      await refundStake(stake._id, "stake not taken");
      throw error;
    }
  });
};

/** The Player's punter (on 5) or the banker (on a choice): { type: "draw" | "stand" }. */
const decideAction = async (userId, tableId, body) => {
  const { table } = await update(tableId, (t) => {
    const i = seatOf(t, userId);
    if (i < 0) throw new BoardError("You aren't at this table.");
    const d = t.phase === "play" ? deciderOf(t.coup) : null;
    if (!d || d.seat !== i) throw new BoardError("There's nothing for you to decide.");
    return decidePlan(t, String(body.type ?? ""), Date.now());
  });
  return table;
};

const move = (userId, tableId, body = {}) => {
  const type = String(body.type ?? "");
  if (["bank", "continue"].includes(type)) return bankAction(userId, tableId, body);
  if (["banco", "stake"].includes(type)) return offerAction(userId, tableId, body);
  if (["draw", "stand"].includes(type)) return decideAction(userId, tableId, body);
  if (type === "pass") {
    return load(tableId).then((t) => {
      if (!t) throw new BoardError("Table not found.", "NOT_FOUND");
      return t.phase === "bank" ? bankAction(userId, tableId, body) : offerAction(userId, tableId, body);
    });
  }
  throw new BoardError("Unknown action.");
};

// ---- The clock ----
/** A seat that missed too many turns: stood up now if no money of theirs is on the table, else once it is paid. */
const standUpMissers = (t, seats) =>
  seats.map((s, i) => {
    if (!s || (s.missed ?? 0) < MAX_MISSES) return s;
    return hasMoneyIn(t, i) ? { ...s, state: "leaving" } : null;
  });

/** Turns that ran out, results that have been shown, tables that can start. */
const sweep = async () => {
  const now = new Date();
  const due = await ChemmyTable.find({ $or: [{ turn_ends_at: { $lte: now } }, { next_at: { $lte: now } }] }).lean();
  for (const t of due) {
    try {
      await update(t._id, (cur) => {
        const at = Date.now();
        const timedOut = cur.turn_ends_at && new Date(cur.turn_ends_at).getTime() <= at;
        if (cur.phase === "idle") {
          if (playingCount(cur) < 2) return null;
          return { set: bankPhase(cur, cur.seats, at, cur.banker) };
        }
        if (cur.phase === "result" && cur.next_at && new Date(cur.next_at).getTime() <= at) {
          const c = cur.coup;
          const seats = standUpMissers({ ...cur, coup: null }, cur.seats.map((s) => (s ? { ...s } : s)));
          const holder = c.next_banker;
          return { set: bankPhase(cur, seats, at, holder, holder === c.banker_seat ? c.carry : null) };
        }
        if (!timedOut) return null;
        const seats = cur.seats.map((s) => (s ? { ...s } : s));
        if (cur.phase === "bank") {
          const i = cur.banker;
          if (seats[i]) seats[i].missed = (seats[i].missed ?? 0) + 1;
          const after = standUpMissers(cur, seats);
          const last = { type: "pass", seat: i, auto: true, at: new Date(at) };
          return { set: { ...bankPhase(cur, after, at, nextSeat({ ...cur, seats: after }, i), null), last }, log: last };
        }
        if (cur.phase === "offers") {
          const i = cur.coup.order[cur.coup.idx];
          if (seats[i]) seats[i].missed = (seats[i].missed ?? 0) + 1;
          const after = standUpMissers(cur, seats);
          const plan = nextOffer(cur, cur.coup, after, at);
          const last = { type: "pass", seat: i, auto: true, coup_no: cur.coup.no, at: new Date(at) };
          return { ...plan, set: { ...plan.set, last }, log: plan.log ?? last };
        }
        if (cur.phase === "play") {
          const d = deciderOf(cur.coup);
          return decidePlan(cur, d.default, at, { auto: true });
        }
        return null;
      });
    } catch (error) {
      console.error(`Chemin de fer table ${t._id} failed:`, error.message);
    }
  }
};

// ---- Closing ----
/** Stops every table: a coup in progress is called off (every stake back) and everyone stands up. */
const refundAll = async () => {
  const rows = [];
  for (const t of await ChemmyTable.find({}).lean()) {
    await update(t._id, (cur) => ({ set: { seats: (cur.seats ?? []).map(() => null), phase: "idle", coup: null, carry: null, suivi: null, turn_ends_at: null, next_at: null, last: { type: "closed", at: new Date() } } }));
  }
  for (const s of await ChemmyStake.find({ status: "active" }).lean()) {
    const row = await refundStake(s._id, "table closed");
    if (row) rows.push(row);
  }
  return rows;
};

const history = (userId, limit = 30) => ChemmyStake.find({ user: userId, status: { $ne: "active" } }).sort({ createdAt: -1 }).limit(limit).lean();
const tableOf = (userId) => ChemmyTable.findOne({ "seats.user": userId }).select("_id").lean();

module.exports = { KEY, TABLES, RESULT_MS, MAX_MISSES, tablesOf, load, viewFor, emit, sit, leave, move, sweep, refundAll, history, tableOf, room, update };
