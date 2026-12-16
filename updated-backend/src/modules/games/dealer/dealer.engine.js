const mongoose = require("mongoose");

const { withLock } = require("../../../core/keyed-lock");
const { broadcastRoomEach } = require("../../../core/realtime");
const DealerBet = require("../../../models/games/dealer/bet.model");
const DealerTable = require("../../../models/games/dealer/table.model");
const BoardSeed = require("../../../models/games/board/seed.model");
const User = require("../../../models/user.model");
const { betRef } = require("../../../services/bets.service");
const wallet = require("../../../services/wallet.service");
const { BoardError } = require("../board/match-engine");
const { newDeck } = require("./cards");
const pt = require("./games/poker-tables");
const wp = require("./games/war-paigow");

// Casino tables played against the dealer: several players at one table,
// round after round (the games' rules are in ./games). The cycle:
//
// - betting: seated players place their bets for a few seconds (each chip
//   adds to a spot; spots a game takes with it, like Ultimate Texas Hold'em's
//   Blind, are taken at the same time);
// - the deal; then, while the game asks for a decision (play or fold, bet or
//   check, go to war...), everyone still in decides at once against a clock;
//   time running out takes the free choice (fold, check, surrender, pull back,
//   house way). Extra bets a choice needs are taken when it is made;
// - the dealer's cards turn, every spot is paid, and the result shows for a
//   few seconds before betting opens again.
//
// Every stake is its own record (taken when placed, paid at the end), so no
// money sits on the table between rounds. Leaving with a hand in play plays
// it the free way; five rounds in a row without a bet stands a player up.
const GAMES = {
  threecard: { ...pt.threecard, switchKey: "threecardpoker" },
  uth: { ...pt.uth, switchKey: "ultimateholdem" },
  casinoholdem: { ...pt.casinoholdem, switchKey: "casinoholdem" },
  caribbean: { ...pt.caribbean, switchKey: "caribbeanstud" },
  letitride: { ...pt.letitride, switchKey: "letitride" },
  war: { ...wp.war, switchKey: "casinowar" },
  paigow: { ...wp.paigow, switchKey: "paigowpoker" },
};
const RESULT_MS = 6000;
const IDLE_ROUNDS = 5;
const LOG_KEEP = 300;
const r2 = wallet.round2;

const TABLES = Object.values(GAMES).flatMap((g, gi) => [
  { game: g.key, name: `${g.name} 10`, min_bet: 10, max_bet: 1000, seat_count: 6, sort: gi * 10 + 1 },
  { game: g.key, name: `${g.name} 100`, min_bet: 100, max_bet: 10000, seat_count: 6, sort: gi * 10 + 2 },
]).map((t) => ({ bet_seconds: 15, decide_seconds: 15, enabled: true, ...t }));

const room = (id) => `dealer:${id}`;
const tagsOf = (game, id) => ({ game: GAMES[game]?.switchKey ?? game, bet: betRef(DealerBet, id) });
const nameOf = (user) => {
  const first = String(user?.name ?? "").trim().split(/\s+/)[0];
  return first ? first.slice(0, 14) : `Player ${String(user?._id ?? "").slice(-4)}`;
};
const gameOf = (t) => GAMES[t.game];

// ---- Tables ----
let ensured = false;
const tablesOf = async ({ game = null, all = false } = {}) => {
  // Each default table is created once (an admin's deletion sticks).
  if (!ensured) {
    ensured = true;
    for (const t of TABLES) {
      const key = `dealer:${t.game}:${t.name}`;
      if (await BoardSeed.exists({ key })) continue;
      if (!(await DealerTable.exists({ game: t.game, name: t.name }))) await DealerTable.create({ ...t, seats: Array(t.seat_count).fill(null) }).catch(() => {});
      await BoardSeed.updateOne({ key }, { $setOnInsert: { key } }, { upsert: true }).catch(() => {});
    }
  }
  return DealerTable.find({ ...(game ? { game } : {}), ...(all ? {} : { enabled: true }) }).sort({ sort: 1, min_bet: 1 }).lean();
};
const load = (id) => DealerTable.findById(id).lean().catch(() => null);
const seatOf = (t, userId) => (t.seats ?? []).findIndex((s) => s && String(s.user) === String(userId));
const betOf = (t, seat) => (t.bets ?? []).find((b) => b.seat === seat);
const inRound = (t, seat) => Boolean(t.round && !t.round.settled && t.round.players?.[seat]);

// ---- What players see ----
const publicRound = (t, seat) => {
  const g = gameOf(t);
  const round = t.round;
  if (!round) return null;
  const view = pt.publicOf(g, round, seat);
  // Pai Gow: the hands as set (the dealer's at the end); Casino War: who is at war.
  for (const [s, p] of Object.entries(round.players)) {
    if (p.set && (round.settled || Number(s) === seat)) view.players[s].set = p.set;
    if (p.tied) view.players[s].tied = true;
    if (p.choice) view.players[s].choice = Number(s) === seat || round.settled ? p.choice : "decided";
  }
  if (round.dealer?.set && round.settled) view.dealer.set = round.dealer.set;
  return view;
};
const viewFor = (t, userId) => {
  if (!t) return t;
  const g = gameOf(t);
  const mine = seatOf(t, userId);
  let options = null;
  if (mine >= 0 && t.seats[mine].state === "playing") {
    if (t.phase === "betting" && t.phase_ends_at) options = { bet: { spots: g.spots, placed: betOf(t, mine)?.spots ?? {}, min: t.min_bet, max: t.max_bet } };
    else if (t.phase === "decide" && t.round?.players?.[mine]) {
      const choices = g.choices(t.round, mine);
      if (choices) options = { choices };
    }
  }
  return {
    id: String(t._id),
    game: t.game,
    game_name: g?.name,
    name: t.name,
    min_bet: t.min_bet,
    max_bet: t.max_bet,
    seat_count: t.seat_count,
    bet_seconds: t.bet_seconds,
    decide_seconds: t.decide_seconds,
    enabled: t.enabled,
    spots: g?.spots ?? [],
    seats: (t.seats ?? []).map((s, i) => s && { seat: i, name: s.name, state: s.state, bet: betOf(t, i)?.spots ?? null }),
    phase: t.phase,
    phase_ends_at: t.phase_ends_at,
    round_no: t.round_no,
    round: publicRound(t, mine),
    my_seat: mine,
    options,
    last: t.last,
    server_time: Date.now(),
  };
};
const emit = (t) => broadcastRoomEach("board", room(t._id), "table", (account) => viewFor(t, account));

const save = async (t, set, logEntry = null) => {
  const updated = await DealerTable.findOneAndUpdate(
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
const putUp = async (t, userId, seat, spot, amount, roundNo) => {
  const bet = await DealerBet.create({ table: t._id, game: t.game, table_name: t.name, round_no: roundNo, user: userId, seat, spot, amount });
  const paid = await wallet.debit(userId, amount, "bet_amount", { ...tagsOf(t.game, bet._id), note: `${t.name}: ${spot}` });
  if (!paid.status) {
    await DealerBet.updateOne({ _id: bet._id }, { $set: { status: "refunded", settled_at: new Date() } });
    throw new BoardError(paid.message === "Insufficient Balance." ? `You need ₹${amount}.` : paid.message, "BALANCE");
  }
  return bet.toObject();
};
const refundBet = async (id, note) => {
  const b = await DealerBet.findOneAndUpdate({ _id: id, status: "active" }, { $set: { status: "refunded", payout: 0, settled_at: new Date() } }, { new: true }).lean();
  if (!b) return null;
  await wallet.credit(b.user, b.amount, "bet_refund", false, { ...tagsOf(b.game, b._id), note: `${b.table_name}: ${note}` });
  await DealerBet.updateOne({ _id: b._id }, { $set: { payout: b.amount } });
  return { user: String(b.user), amount: b.amount, bet: betRef(DealerBet, b._id) };
};
const payBet = async (id, back, outcome) => {
  const cur = await DealerBet.findById(id).select("amount").lean();
  if (!cur) return;
  const status = !(back > 0) ? "lost" : back > cur.amount ? "won" : back === cur.amount ? "push" : "lost";
  const b = await DealerBet.findOneAndUpdate({ _id: id, status: "active" }, { $set: { status, outcome, payout: back, settled_at: new Date() } }, { new: true }).lean();
  if (!b || !(back > 0)) return;
  const refund = r2(Math.min(back, b.amount));
  const won = r2(back - refund);
  if (refund > 0) await wallet.credit(b.user, refund, "bet_refund", false, { ...tagsOf(b.game, b._id), note: `${b.table_name}: ${outcome}` });
  if (won > 0) await wallet.credit(b.user, won, "winning_amount", true, { ...tagsOf(b.game, b._id), note: `${b.table_name}: ${outcome}` });
};
const mergeInto = async (mainId, extraId, amount) => {
  const folded = await DealerBet.findOneAndUpdate({ _id: extraId, status: "active" }, { $set: { status: "merged", settled_at: new Date() } }).lean();
  if (folded) await DealerBet.updateOne({ _id: mainId }, { $inc: { amount } });
};

// ---- The round ----
/** The round is over: every spot paid, the result on show. */
const settlePlan = (t, round, now) => {
  const g = gameOf(t);
  const done = g.settle(round);
  done.settled = true;
  delete done.deck;
  const after = [];
  let staked = 0;
  let paid = 0;
  for (const [s, p] of Object.entries(done.players)) {
    for (const [spot, amount] of Object.entries(p.bets)) {
      const id = p.ids?.[spot];
      const back = r2(p.back?.[spot] ?? 0);
      staked += amount;
      paid += back;
      if (id) after.push(() => payBet(id, back, p.outcome ?? "settled"));
    }
    void s;
  }
  const seats = t.seats.map((s) => (s && s.state === "leaving" ? null : s));
  return {
    set: { round: done, seats, phase: "result", phase_ends_at: new Date(now + RESULT_MS), rounds_played: (t.rounds_played ?? 0) + 1, staked: r2((t.staked ?? 0) + staked), paid: r2((t.paid ?? 0) + paid) },
    after,
    log: { type: "result", round_no: t.round_no, dealer: done.dealer && { cards: done.dealer.cards, hand: done.dealer.hand?.name ?? done.dealer.hand ?? null, qualifies: done.dealer.qualifies ?? null }, board: done.board ?? null, players: Object.fromEntries(Object.entries(done.players).map(([s, p]) => [s, { cards: p.cards, hand: p.hand?.name ?? null, bets: p.bets, back: p.back, outcome: p.outcome }])), at: new Date(now) },
  };
};

/** Everyone has decided (or time is up): the game moves on; a new decision, or the end. */
const advancePlan = (t, round, now, extra = {}) => {
  const g = gameOf(t);
  let next = g.advance(round);
  // Players who left decide the free way at once.
  while (next.step) {
    const waiting = Object.keys(next.players).map(Number).filter((s) => g.choices(next, s));
    for (const s of waiting) if (t.seats[s]?.state !== "playing") g.choose(next, s, g.auto(next, s));
    if (Object.keys(next.players).map(Number).some((s) => g.choices(next, s))) break;
    next = g.advance(next);
  }
  if (!next.step) {
    const s = settlePlan(t, next, now);
    return { ...s, set: { ...extra, ...s.set } };
  }
  return { set: { ...extra, round: next, phase: "decide", phase_ends_at: new Date(now + t.decide_seconds * 1000) } };
};

/** Betting is over: deal to every seat that bet (or open betting again if nobody did). */
const dealPlan = (t, now) => {
  const g = gameOf(t);
  const bets = [...(t.bets ?? [])].sort((a, b) => a.seat - b.seat);
  const seats = t.seats.map((s, i) => (s ? { ...s, idle: bets.some((b) => b.seat === i) ? 0 : (s.idle ?? 0) + (bets.length ? 1 : 0) } : s));
  for (let i = 0; i < seats.length; i += 1) if (seats[i] && seats[i].idle >= IDLE_ROUNDS) seats[i] = null;
  if (!bets.length) return { set: { seats, phase: "betting", phase_ends_at: seats.some(Boolean) ? new Date(now + t.bet_seconds * 1000) : null } };
  const deck = newDeck(g.decks ?? 1, g.jokers ?? 0);
  const entries = bets.map((b) => ({ seat: b.seat, bets: g.expand(b.spots) }));
  const round = g.deal(deck, entries);
  for (const b of bets) round.players[b.seat].ids = { ...b.ids };
  const extra = { seats, bets: [], round_no: t.round_no + 1, last: { type: "deal", round_no: t.round_no + 1, at: new Date(now) } };
  if (!round.step) {
    const s = settlePlan({ ...t, seats, round_no: t.round_no + 1 }, round, now);
    return { ...s, set: { ...extra, ...s.set } };
  }
  // Anyone leaving already decides the free way; if nobody is left to decide, move on.
  const plan = Object.keys(round.players).map(Number).some((s) => g.choices(round, s) && seats[s]?.state === "playing")
    ? { set: { ...extra, round, phase: "decide", phase_ends_at: new Date(now + t.decide_seconds * 1000) } }
    : advancePlan({ ...t, seats, round_no: t.round_no + 1 }, round, now, extra);
  return { ...plan, log: plan.log ?? extra.last };
};

// ---- Player actions ----
const sit = (userId, tableId, seatWanted) =>
  withLock(`dealer:${userId}`, async () => {
    if (!mongoose.isValidObjectId(tableId)) throw new BoardError("Table not found.", "NOT_FOUND");
    if (await DealerTable.exists({ "seats.user": userId })) throw new BoardError("You're already sitting at a casino table.");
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
      if (t.phase === "betting" && !t.phase_ends_at) set.phase_ends_at = new Date(now + t.bet_seconds * 1000);
      return { set, log: last };
    });
    return table;
  });

const leave = (userId, tableId) =>
  withLock(`dealer:${userId}`, async () => {
    const { table } = await update(tableId, (t) => {
      const i = seatOf(t, userId);
      if (i < 0) throw new BoardError("You aren't at this table.");
      const seats = t.seats.map((s) => (s ? { ...s } : s));
      const last = { type: "leave", seat: i, name: seats[i].name, at: new Date() };
      const placed = t.phase === "betting" ? betOf(t, i) : null;
      if (inRound(t, i)) {
        seats[i].state = "leaving";
        // Their decision (if any) is the free one, now; if that was the last one awaited, the round moves on.
        const g = gameOf(t);
        const round = structuredClone(t.round);
        if (t.phase === "decide" && g.choices(round, i)) {
          g.choose(round, i, g.auto(round, i));
          const waiting = Object.keys(round.players).map(Number).some((s) => g.choices(round, s));
          if (!waiting) return { ...advancePlan({ ...t, seats }, round, Date.now(), { seats, last }), log: last };
          return { set: { seats, round, last }, log: last };
        }
        return { set: { seats, last }, log: last };
      }
      seats[i] = null;
      const set = { seats, last, bets: (t.bets ?? []).filter((b) => b.seat !== i) };
      if (!seats.some(Boolean) && t.phase === "betting") set.phase_ends_at = null;
      return { set, log: last, after: placed ? Object.values(placed.ids).map((id) => () => refundBet(id, "left before the deal")) : [] };
    });
    return table;
  });

/** Chips on a spot while betting is open (spots the game takes with it are taken too). */
const bet = async (userId, tableId, spot, amountIn) => {
  const t = await load(tableId);
  if (!t) throw new BoardError("Table not found.", "NOT_FOUND");
  const g = gameOf(t);
  const i = seatOf(t, userId);
  if (i < 0) throw new BoardError("Take a seat first.");
  if (t.phase !== "betting" || !t.phase_ends_at || new Date(t.phase_ends_at).getTime() - Date.now() < 300) throw new BoardError("Bets are closed.");
  const s = g.spots.find((x) => x.key === spot);
  if (!s) throw new BoardError("No such bet here.");
  const amount = r2(Number(amountIn));
  if (!(amount > 0) || amount !== Number(amountIn)) throw new BoardError("Bet an amount in rupees.");
  const placed = betOf(t, i)?.spots ?? {};
  const total = r2((placed[spot] ?? 0) + amount);
  if (total > t.max_bet) throw new BoardError(`The most on ${s.label} is ₹${t.max_bet}.`);
  if (s.main && total < t.min_bet) throw new BoardError(`The smallest ${s.label} is ₹${t.min_bet}.`);
  if (!s.main && !(placed[g.spots.find((x) => x.main).key] > 0)) throw new BoardError(`Place your ${g.spots.find((x) => x.main).label} first.`);
  // What this adds, spot by spot, once the game's own spots are taken with it.
  const before = Object.keys(placed).length ? g.expand(placed) : {};
  const after = g.expand({ ...placed, [spot]: total });
  const adds = Object.entries(after).map(([k, v]) => [k, r2(v - (before[k] ?? 0))]).filter(([, v]) => v > 0);
  return withLock(`dealer:${userId}`, async () => {
    const recs = [];
    try {
      for (const [k, v] of adds) recs.push([k, v, await putUp(t, userId, i, k, v, t.round_no + 1)]);
    } catch (error) {
      for (const [, , r] of recs) await refundBet(r._id, "bet not taken");
      throw error;
    }
    try {
      const { table } = await update(tableId, (cur) => {
        if (cur.phase !== "betting" || cur.round_no !== t.round_no || seatOf(cur, userId) !== i) throw new BoardError("Bets are closed.");
        const prev = betOf(cur, i);
        const spots = { ...(prev?.spots ?? {}), [spot]: r2((prev?.spots?.[spot] ?? 0) + amount) };
        if (spots[spot] > cur.max_bet) throw new BoardError(`The most on ${s.label} is ₹${cur.max_bet}.`);
        const ids = { ...(prev?.ids ?? {}) };
        const merges = [];
        for (const [k, v, r] of recs) {
          // Ids kept as strings: the round is copied with structuredClone, which doesn't keep ObjectIds.
          if (ids[k]) merges.push(() => mergeInto(ids[k], r._id, v));
          else ids[k] = String(r._id);
        }
        const bets = prev ? cur.bets.map((b) => (b.seat === i ? { ...b, spots, ids } : b)) : [...(cur.bets ?? []), { seat: i, spots, ids }];
        return { set: { bets }, after: merges };
      });
      return table;
    } catch (error) {
      for (const [, , r] of recs) await refundBet(r._id, "bet not taken");
      throw error;
    }
  });
};

/** Takes back every chip placed this round, while betting is open. */
const clearBet = async (userId, tableId) => {
  const { table, refund } = await update(tableId, (t) => {
    const i = seatOf(t, userId);
    const b = i >= 0 ? betOf(t, i) : null;
    if (!b) return null;
    if (t.phase !== "betting") throw new BoardError("Bets are closed.");
    return { set: { bets: t.bets.filter((x) => x.seat !== i) }, extra: { refund: Object.values(b.ids) } };
  });
  for (const id of refund ?? []) await refundBet(id, "bet taken back");
  return table;
};

/** A decision: one of the keys the game offers now (Pai Gow also "set:XX,YY"). */
const decide = async (userId, tableId, key) => {
  const t = await load(tableId);
  if (!t) throw new BoardError("Table not found.", "NOT_FOUND");
  const g = gameOf(t);
  const i = seatOf(t, userId);
  if (t.phase !== "decide" || i < 0 || !t.round.players[i]) throw new BoardError("There's nothing for you to decide.");
  const choices = g.choices(t.round, i);
  if (!choices) throw new BoardError("You've decided already.");
  const base = String(key).split(":")[0];
  const choice = choices.find((c) => c.key === base);
  if (!choice) throw new BoardError("Choose one of the options.");
  const roundNo = t.round_no;
  const step = t.round.step;
  const recs = [];
  try {
    for (const [spot, amount] of Object.entries(choice.cost ?? {})) recs.push([spot, await putUp(t, userId, i, spot, amount, roundNo)]);
  } catch (error) {
    for (const [, r] of recs) await refundBet(r._id, "not taken");
    throw error;
  }
  try {
    const { table } = await update(tableId, (cur) => {
      if (cur.phase !== "decide" || cur.round_no !== roundNo || cur.round.step !== step || !g.choices(cur.round, i)) throw new BoardError("The table moved on.");
      const round = structuredClone(cur.round);
      try {
        g.choose(round, i, key);
      } catch (error) {
        if (error.rule) throw new BoardError(error.message);
        throw error;
      }
      for (const [spot, r] of recs) round.players[i].ids[spot] = String(r._id);
      const now = Date.now();
      const last = { type: "decide", seat: i, choice: base, step, round_no: roundNo, at: new Date(now) };
      const waiting = Object.keys(round.players).map(Number).some((s) => g.choices(round, s));
      if (waiting) return { set: { round, last }, log: last };
      const plan = advancePlan(cur, round, now, { last });
      return { ...plan, log: plan.log ?? last };
    });
    return table;
  } catch (error) {
    for (const [, r] of recs) await refundBet(r._id, "not taken");
    throw error;
  }
};

// ---- The clock ----
const sweep = async () => {
  const now = new Date();
  const due = await DealerTable.find({ phase_ends_at: { $lte: now } }).lean();
  for (const t of due) {
    try {
      await update(t._id, (cur) => {
        const at = Date.now();
        if (!cur.phase_ends_at || new Date(cur.phase_ends_at).getTime() > at) return null;
        const g = gameOf(cur);
        if (cur.phase === "betting") return dealPlan(cur, at);
        if (cur.phase === "decide") {
          // Time's up: everyone still deciding takes the free choice.
          const round = structuredClone(cur.round);
          for (const s of Object.keys(round.players).map(Number)) if (g.choices(round, s)) g.choose(round, s, g.auto(round, s));
          const plan = advancePlan(cur, round, at, { last: { type: "timeout", step: round.step, round_no: cur.round_no, at: new Date(at) } });
          return plan;
        }
        if (cur.phase === "result") return { set: { round: null, phase: "betting", phase_ends_at: cur.seats.some(Boolean) ? new Date(at + cur.bet_seconds * 1000) : null, bets: [] } };
        return null;
      });
    } catch (error) {
      console.error(`Dealer table ${t._id} failed:`, error.message);
    }
  }
};

// ---- Closing ----
/** Stops every table of `game` (all when null): open bets refunded, everyone stood up. */
const refundAll = async (game = null) => {
  for (const t of await DealerTable.find(game ? { game } : {}).lean()) {
    await update(t._id, (cur) => ({ set: { seats: (cur.seats ?? []).map(() => null), phase: "betting", round: null, bets: [], phase_ends_at: null, last: { type: "closed", at: new Date() } } }));
  }
  const rows = [];
  for (const b of await DealerBet.find({ status: "active", ...(game ? { game } : {}) }).lean()) {
    const row = await refundBet(b._id, "table closed");
    if (row) rows.push(row);
  }
  return rows;
};

const history = (userId, limit = 40) => DealerBet.find({ user: userId, status: { $nin: ["active", "merged"] } }).sort({ createdAt: -1 }).limit(limit).lean();
const tableOf = (userId) => DealerTable.findOne({ "seats.user": userId }).select("_id game").lean();

module.exports = { GAMES, TABLES, tablesOf, load, viewFor, emit, sit, leave, bet, clearBet, decide, sweep, refundAll, history, tableOf, room, update };
