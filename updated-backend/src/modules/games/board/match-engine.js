const { withLock } = require("../../../core/keyed-lock");
const random = require("../../../core/random");
const { broadcastRoom, broadcastRoomEach } = require("../../../core/realtime");
const BoardEntry = require("../../../models/games/board/entry.model");
const BoardSeed = require("../../../models/games/board/seed.model");
const BoardMatch = require("../../../models/games/board/match.model");
const BoardTable = require("../../../models/games/board/table.model");
const User = require("../../../models/user.model");
const { betRef } = require("../../../services/bets.service");
const wallet = require("../../../services/wallet.service");

// What every multiplayer board game shares (see docs/multiplayer-games.md):
// tables, matchmaking, the entries held while a match fills, turns and their
// timers, leaving, and paying the prize once at the end. Each game adds its
// own moves on top (board.engine.js, ludo.engine.js, rummy.engine.js).
//
// A table is a lobby tier: entry, seats, the platform's fee and the prize
// split. Joining claims a seat in the table's oldest waiting match (or opens
// one), then takes the entry; a match starts once every seat is taken and
// paid. If it doesn't fill in time, everyone waiting gets the entry back.
//
// In play, when a turn's time runs out the server plays for the player and
// counts a missed turn; too many in a row put them out. A player who leaves
// forfeits: their entry stays in the pool and nobody takes their seat. The
// match ends when enough players finish for every prize, when one player is
// left, or when its time is up (then the game's own ranking decides). The
// prize (pool less the fee) is paid by rank, once.
//
// Every change is written with a condition on the match's turn counter, so a
// late or repeated tap never plays twice; the timers run on the instance that
// holds the "board-engine" lease (board.games.js).
const COLORS = ["red", "green", "yellow", "blue", "purple", "orange"];
// The page counts down before the first turn.
const START_MS = 3500;
const UNPAID_MS = 20000;
const LOG_KEEP = 400;

class BoardError extends Error {
  constructor(message, code = "BOARD") {
    super(message);
    this.code = code;
  }
}

const nameOf = (user) => {
  const first = String(user?.name ?? "").trim().split(/\s+/)[0];
  return first ? first.slice(0, 14) : `Player ${String(user?._id ?? "").slice(-4)}`;
};

// ---- Money ----
const poolOf = (m) => wallet.round2(m.entry * m.seats);
const prizePoolOf = (m) => wallet.round2(poolOf(m) * (1 - m.fee_pct / 100));
/** The prize for each finishing place (what the lobby shows). */
const prizesOf = (m) => m.prizes.map((share) => wallet.round2(prizePoolOf(m) * share));

// ---- Turns ----
const finishedCount = (players) => players.filter((p) => p.state === "finished").length;
const activeSeats = (players) => players.map((p, seat) => (p.state === "active" ? seat : -1)).filter((seat) => seat >= 0);
/** The next active seat after `seat`, going round. */
const nextSeat = (players, seat) => {
  for (let k = 1; k <= players.length; k += 1) {
    const s = (seat + k) % players.length;
    if (players[s].state === "active") return s;
  }
  return seat;
};

/** The first `seats - 1` prize shares, scaled to add up to 1. */
const trimPrizes = (prizes, seats) => {
  const kept = prizes.slice(0, Math.max(1, seats - 1));
  const sum = kept.reduce((a, b) => a + b, 0);
  return kept.map((share) => share / sum);
};

/**
 * One game's engine. `def`:
 * - KEY (game switch and wallet tag), GAME (stored on tables and matches), label
 * - tables: the tables set up the first time the lobby is opened
 * - fromTable(table) → extra match settings copied from the table
 * - startSet(match) → extra fields set when the match starts
 * - turnSet → fields that reset when a turn passes because a player left or was put out
 * - viewPlayer(p), viewMatch(m) → what the page sees beyond the common fields
 * - rankStill(a, b) → the order, when time is up, of players still in play
 * - autoPlay(m) → the server's move for a player whose time ran out
 * Optional, for games that need them (Rummy):
 * - viewSeat(m, seat) → what only the player in that seat sees (their cards);
 *   matches are then sent to each player separately
 * - minPlayers: when the wait runs out, a match with at least this many paid
 *   players starts with them instead of being called off
 * - outSet(player, m, seat) → changes to a player who leaves or is put out (a
 *   penalty); it may return more fields for the match (the game's own state)
 * - afterOut(m, seat) → called once that player is out (to settle their stake)
 * - outcome(m, players) → each player's rank, payout and credits at the end,
 *   in place of paying the prize pool by rank (null: pay the pool by rank)
 * - alwaysAuto(m) → true when a timed-out turn is always played by autoPlay
 *   (Teen Patti packs, or declines a sideshow) rather than counted towards
 *   putting the player out
 */
const createMatchEngine = (def) => {
  const { KEY, GAME } = def;
  const tagsOf = (entryId) => ({ game: KEY, bet: betRef(BoardEntry, entryId) });

  /** The tables of the game, set up the first time they are asked for. */
  let ensured = false;
  const tablesOf = async ({ all = false } = {}) => {
    if (!(await BoardTable.exists({ game: GAME }))) {
      await BoardTable.insertMany(def.tables.map(({ ensure, ...table }) => ({ game: GAME, fee_pct: 10, ...table }))).catch(() => {});
      for (const t of def.tables.filter((x) => x.ensure)) await BoardSeed.updateOne({ key: `${GAME}:${t.name}` }, { $setOnInsert: { key: `${GAME}:${t.name}` } }, { upsert: true }).catch(() => {});
    }
    // Default tables added later (marked `ensure`): created once on installs that already have tables.
    if (!ensured) {
      ensured = true;
      for (const { ensure, ...t } of def.tables.filter((x) => x.ensure)) {
        const key = `${GAME}:${t.name}`;
        if (await BoardSeed.exists({ key })) continue;
        if (!(await BoardTable.exists({ game: GAME, name: t.name }))) await BoardTable.create({ game: GAME, fee_pct: 10, ...t }).catch(() => {});
        await BoardSeed.updateOne({ key }, { $setOnInsert: { key } }, { upsert: true }).catch(() => {});
        void ensure;
      }
    }
    return BoardTable.find({ game: GAME, ...(all ? {} : { enabled: true }) }).sort({ sort: 1, entry: 1 }).lean();
  };

  /** Gives back one entry (claimed once). */
  const refundEntry = async (entryId, note) => {
    const entry = await BoardEntry.findOneAndUpdate({ _id: entryId, status: "active" }, { $set: { status: "refunded", payout: 0 } }, { new: true }).lean();
    if (!entry) return null;
    await wallet.credit(entry.user, entry.amount, "bet_refund", false, { ...tagsOf(entry._id), note });
    return entry;
  };

  // ---- What players see ----
  /** A match as everyone at it sees it (no account ids). */
  const view = (m) =>
    m && {
      id: String(m._id),
      game: m.game,
      table: String(m.table),
      table_name: m.table_name,
      entry: m.entry,
      seats: m.seats,
      fee_pct: m.fee_pct,
      prizes: prizesOf(m),
      status: m.status,
      players: m.players.map((p, seat) => ({ seat, name: p.name, color: p.color || COLORS[seat], state: p.state, rank: p.rank, payout: p.payout, missed: p.missed, paid: p.paid, ...def.viewPlayer(p, m) })),
      turn: m.turn,
      turn_no: m.turn_no,
      turn_seconds: m.turn_seconds,
      turn_ends_at: m.turn_ends_at,
      max_missed: m.max_missed,
      wait_until: m.wait_until,
      started_at: m.started_at,
      ends_at: m.ends_at,
      finished_at: m.finished_at,
      last: m.last,
      reason: m.reason,
      ...def.viewMatch(m),
      server_time: Date.now(),
    };

  /** The match for one of its players: the view plus their seat. */
  const viewFor = (m, userId) => {
    if (!m) return m;
    const seat = m.players.findIndex((p) => String(p.user) === String(userId));
    return { ...view(m), my_seat: seat, ...(seat >= 0 && def.viewSeat ? def.viewSeat(m, seat) : {}) };
  };

  const emit = (m) => {
    if (def.viewSeat) broadcastRoomEach("board", `board:${m._id}`, "match", (account) => viewFor(m, account));
    else broadcastRoom("board", `board:${m._id}`, "match", view(m));
  };

  // ---- Joining and leaving before the start ----
  /** The match the player is still in (one they left or were put out of no longer holds them). */
  const openMatchOf = (userId) => BoardMatch.findOne({ game: GAME, status: { $in: ["waiting", "playing"] }, players: { $elemMatch: { user: userId, state: "active" } } }).lean();

  const fromTable = (table, now) => ({
    game: GAME,
    table: table._id,
    table_name: table.name,
    entry: table.entry,
    seats: table.seats,
    fee_pct: table.fee_pct,
    prizes: table.prizes,
    turn_seconds: table.turn_seconds,
    max_missed: table.max_missed,
    match_seconds: table.match_minutes * 60,
    wait_until: new Date(now + table.wait_seconds * 1000),
    ...def.fromTable(table),
  });

  /**
   * Starts a full, fully paid match: colours by seat (opposite corners for
   * two), a random first player. `short`: the wait ran out, and the game
   * starts with the players it has (at least `def.minPlayers`).
   */
  const tryStart = async (match, { short = false } = {}) => {
    const n = match.players.length;
    if ((short ? n < (def.minPlayers ?? match.seats) : n < match.seats) || match.players.some((p) => !p.paid)) return match;
    const now = Date.now();
    const seats = short ? n : match.seats;
    const colors = Object.fromEntries(match.players.map((_, seat) => [`players.${seat}.color`, COLORS[seats === 2 ? seat * 2 : seat]]));
    const started = await BoardMatch.findOneAndUpdate(
      { _id: match._id, status: "waiting", ...(short ? { players: { $size: n } } : { $expr: { $eq: [{ $size: "$players" }, "$seats"] } }), "players.paid": { $ne: false } },
      {
        $set: {
          status: "playing",
          seats,
          started_at: new Date(now),
          ends_at: new Date(now + START_MS + match.match_seconds * 1000),
          turn: random.integer(0, seats - 1),
          turn_no: 1,
          turn_ends_at: new Date(now + START_MS + match.turn_seconds * 1000),
          pot: wallet.round2(match.entry * seats),
          // Fewer players than seats: at most one paid place fewer than the players, shares rescaled.
          ...(short && match.prizes.length >= seats ? { prizes: trimPrizes(match.prizes, seats) } : {}),
          ...colors,
          ...def.startSet({ ...match, seats }),
        },
      },
      { new: true }
    ).lean();
    if (started) emit(started);
    return started ?? (await BoardMatch.findById(match._id).lean());
  };

  /**
   * Takes a seat at `tableId` for the player: in the oldest waiting match with
   * room, or a new one. Returns the match; a player already in a match of this game gets that one.
   */
  const join = (userId, tableId) =>
    withLock(`board-join:${userId}`, async () => {
      const open = await openMatchOf(userId);
      if (open) return open;
      const table = await BoardTable.findOne({ _id: tableId, game: GAME }).lean().catch(() => null);
      if (!table || !table.enabled) throw new BoardError("This table is closed.");
      const user = await User.findById(userId).select("name wallet_balance bonus_wallet_balance").lean();
      if (!user) throw new BoardError("Unknown player.");
      const now = Date.now();
      const seat = { user: userId, name: nameOf(user), color: "", paid: false, joined_at: new Date(now) };
      let match = await BoardMatch.findOneAndUpdate(
        { table: table._id, status: "waiting", wait_until: { $gt: new Date(now + 5000) }, "players.user": { $ne: userId }, $expr: { $lt: [{ $size: "$players" }, "$seats"] } },
        { $push: { players: seat } },
        { sort: { createdAt: 1 }, new: true }
      ).lean();
      if (!match) match = (await BoardMatch.create({ ...fromTable(table, now), players: [seat] })).toObject();

      // The entry, tagged with this player's stake in the match.
      const entry = await BoardEntry.create({ game: KEY, match: match._id, table: table._id, user: userId, amount: table.entry });
      const paid = await wallet.debit(userId, table.entry, "bet_amount", { ...tagsOf(entry._id), note: `${table.name} entry` });
      if (!paid.status) {
        await BoardEntry.deleteOne({ _id: entry._id });
        await BoardMatch.updateOne({ _id: match._id, status: "waiting" }, { $pull: { players: { user: userId, paid: false } } });
        await BoardMatch.deleteOne({ _id: match._id, status: "waiting", players: { $size: 0 } });
        const after = await BoardMatch.findById(match._id).lean();
        if (after) emit(after);
        throw new BoardError(paid.message === "Insufficient Balance." ? `You need ₹${table.entry} to join this table.` : paid.message, "BALANCE");
      }
      const marked = await BoardMatch.findOneAndUpdate(
        { _id: match._id, status: "waiting", players: { $elemMatch: { user: userId, paid: false } } },
        { $set: { "players.$.paid": true, "players.$.entry": entry._id } },
        { new: true }
      ).lean();
      if (!marked) {
        // The match closed while the entry was being taken.
        await refundEntry(entry._id, "Table closed before the match started");
        throw new BoardError("That table closed before it filled; your entry was returned.");
      }
      emit(marked);
      return tryStart(marked);
    });

  // ---- In play ----
  /** Why the match is over, or null: every prize has its finisher, or at most one player is still in play. */
  const endOf = (m, players) => {
    if (finishedCount(players) >= m.prizes.length) return "finished";
    if (activeSeats(players).length <= 1) return "last_player";
    return null;
  };

  /** Writes a turn's outcome if the turn is still the one it was worked out from. */
  const commit = async (m, set, logEntry) => {
    const updated = await BoardMatch.findOneAndUpdate(
      { _id: m._id, status: "playing", turn_no: m.turn_no },
      { $set: { ...set, turn_no: m.turn_no + 1 }, ...(logEntry ? { $push: { log: { $each: [logEntry], $slice: -LOG_KEEP } } } : {}) },
      { new: true }
    ).lean();
    if (!updated) return null;
    const reason = endOf(updated, updated.players);
    if (reason) return settle(updated, reason);
    emit(updated);
    return updated;
  };

  /** The match, checked to be in play with this player to act. */
  const myTurn = async (matchId, userId) => {
    const m = await BoardMatch.findOne({ _id: matchId, game: GAME }).lean().catch(() => null);
    if (!m || !m.players.some((p) => String(p.user) === String(userId))) throw new BoardError("Match not found.", "NOT_FOUND");
    if (m.status !== "playing") throw new BoardError(m.status === "waiting" ? "The match hasn't started yet." : "This match is over.");
    if (String(m.players[m.turn].user) !== String(userId)) throw new BoardError("It isn't your turn.");
    if (Date.now() < new Date(m.started_at).getTime() + START_MS - 500) throw new BoardError("The match is about to start.");
    return m;
  };

  /** The turn's time ran out: the server plays for the player, or puts them out after too many misses. */
  const timeout = async (m) => {
    const player = m.players[m.turn];
    if (player.missed + 1 < m.max_missed || def.alwaysAuto?.(m)) return def.autoPlay(m);
    const now = Date.now();
    const players = m.players.map((p) => ({ ...p }));
    players[m.turn].state = "removed";
    players[m.turn].missed += 1;
    const extra = def.outSet?.(players[m.turn], m, m.turn) ?? {};
    const last = { seat: m.turn, removed: true, at: new Date(now), turn_no: m.turn_no };
    const done = await commit(m, { players, turn: nextSeat(players, m.turn), turn_ends_at: new Date(now + 600 + m.turn_seconds * 1000), last, ...def.turnSet, ...extra }, last);
    if (done && def.afterOut) await def.afterOut(done, m.turn);
    return done;
  };

  /** The player leaves: before the start their entry comes back; in play they forfeit it. */
  const leave = async (matchId, userId) => {
    const m = await BoardMatch.findOne({ _id: matchId, game: GAME }).lean().catch(() => null);
    if (!m || !m.players.some((p) => String(p.user) === String(userId))) throw new BoardError("Match not found.", "NOT_FOUND");
    if (m.status === "waiting") {
      const before = await BoardMatch.findOneAndUpdate({ _id: m._id, status: "waiting", "players.user": userId }, { $pull: { players: { user: userId } } }, { new: false }).lean();
      if (!before) throw new BoardError("The match has just started; leaving now forfeits your entry.", "STARTED");
      const seat = before.players.find((p) => String(p.user) === String(userId));
      if (seat?.entry) await refundEntry(seat.entry, "Left the table before the match started");
      const after = await BoardMatch.findOneAndUpdate({ _id: m._id, status: "waiting", players: { $size: 0 } }, { $set: { status: "cancelled", reason: "empty", finished_at: new Date() } }, { new: true }).lean();
      const now = after ?? (await BoardMatch.findById(m._id).lean());
      if (now) emit(now);
      return now;
    }
    if (m.status !== "playing") return m;
    // In play: out of the match; if it was their turn, the next player's begins.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const current = attempt ? await BoardMatch.findById(m._id).lean() : m;
      if (current.status !== "playing") return current;
      const seat = current.players.findIndex((p) => String(p.user) === String(userId));
      if (current.players[seat].state !== "active") return current;
      const now = Date.now();
      const players = current.players.map((p) => ({ ...p }));
      players[seat].state = "left";
      const extra = def.outSet?.(players[seat], current, seat) ?? {};
      const set = { players, last: { seat, left: true, at: new Date(now), turn_no: current.turn_no } };
      if (current.turn === seat) Object.assign(set, { turn: nextSeat(players, seat), turn_ends_at: new Date(now + 600 + current.turn_seconds * 1000), ...def.turnSet });
      // The game's own state (whose turn it is now, among other things) wins.
      Object.assign(set, extra);
      if (extra.turn != null && extra.turn !== current.turn) set.turn_ends_at = new Date(now + 600 + current.turn_seconds * 1000);
      const done = await commit(current, set, set.last);
      if (done) {
        if (def.afterOut) await def.afterOut(done, seat);
        return done;
      }
    }
    throw new BoardError("Please try again.");
  };

  // ---- The end ----
  /**
   * Closes a player's entry once (won or lost, what came back, their place)
   * and pays them `credits`: [{ amount, type, withdrawable, note }].
   */
  const closeEntry = async (p, { status, payout, rank = null, credits }) => {
    if (!p.entry) return false;
    const entry = await BoardEntry.findOneAndUpdate({ _id: p.entry, status: "active" }, { $set: { status, payout, rank } }, { new: true }).lean();
    if (!entry) return false;
    for (const c of credits) if (c.amount > 0) await wallet.credit(p.user, c.amount, c.type, c.withdrawable, { ...tagsOf(p.entry), note: c.note });
    return true;
  };

  /**
   * The prize pool paid by rank: those who finished in the order they did,
   * then those still in play in the game's order. Those who left or were put
   * out win nothing. A place nobody can take adds its share to the winner's.
   */
  const prizeOutcome = (m, players) => {
    const ranked = [...players.filter((p) => p.state === "finished").sort((a, b) => a.rank - b.rank), ...players.filter((p) => p.state === "active").sort(def.rankStill)];
    ranked.forEach((p, i) => (p.rank = i + 1));
    const prize = prizePoolOf(m);
    const shares = m.prizes.map((share, i) => (ranked[i] ? share : 0));
    const unclaimed = m.prizes.reduce((s, share, i) => s + (ranked[i] ? 0 : share), 0);
    if (ranked[0]) shares[0] += unclaimed;
    ranked.forEach((p, i) => (p.payout = i < shares.length ? wallet.round2(prize * shares[i]) : 0));
    const paidOut = wallet.round2(players.reduce((s, p) => s + (p.payout || 0), 0));
    const pot = poolOf(m);
    const close = new Map(
      players.map((p) => [p, { status: p.payout > 0 ? "won" : "lost", payout: p.payout || 0, rank: p.rank ?? null, credits: [{ amount: p.payout || 0, type: "winning_amount", withdrawable: true, note: `${m.table_name}: place ${p.rank}` }] }])
    );
    return { close, pot, paid_out: paidOut, fee: wallet.round2(pot - paidOut) };
  };

  /** Ends the match (once) and pays it out: by the game's own `outcome`, or the prize pool by rank. */
  const settle = async (m, reason) => {
    const now = new Date();
    const claimed = await BoardMatch.findOneAndUpdate({ _id: m._id, status: "playing" }, { $set: { status: "finished", reason, finished_at: now, turn_ends_at: null } }, { new: true }).lean();
    if (!claimed) return BoardMatch.findById(m._id).lean();
    const players = claimed.players.map((p) => ({ ...p }));
    const { close, pot, paid_out: paidOut, fee, set = {} } = def.outcome?.(claimed, players) ?? prizeOutcome(claimed, players);
    for (const p of players) if (close.has(p)) await closeEntry(p, close.get(p));
    const done = await BoardMatch.findOneAndUpdate({ _id: claimed._id }, { $set: { players, pot, paid_out: paidOut, fee, ...set } }, { new: true }).lean();
    emit(done);
    return done;
  };

  /** Refunds every entry of a match that will not be played out (it never filled, or it was called off). */
  const cancel = async (m, reason, note) => {
    const claimed = await BoardMatch.findOneAndUpdate({ _id: m._id, status: { $in: ["waiting", "playing"] } }, { $set: { status: "cancelled", reason, finished_at: new Date(), turn_ends_at: null } }, { new: true }).lean();
    if (!claimed) return { match: await BoardMatch.findById(m._id).lean(), refunds: [] };
    const refunds = [];
    for (const p of claimed.players) {
      if (!p.entry) continue;
      const entry = await refundEntry(p.entry, note);
      if (entry) refunds.push({ user: String(entry.user), amount: entry.amount, bet: betRef(BoardEntry, entry._id) });
    }
    emit(claimed);
    return { match: claimed, refunds };
  };

  /** The game switched off: every open match is called off and refunded. */
  const refundAll = async () => {
    const open = await BoardMatch.find({ game: GAME, status: { $in: ["waiting", "playing"] } }).lean();
    const rows = [];
    for (const m of open) rows.push(...(await cancel(m, "switched_off", `${def.label} was switched off`)).refunds);
    return rows;
  };

  // ---- The clock ----
  /** Runs every match's timers once: waits that ran out, turns that timed out, matches whose time is up. */
  const sweep = async () => {
    const now = new Date();
    // Seats claimed by a join that never finished paying.
    const stale = new Date(now - UNPAID_MS);
    await BoardMatch.updateMany({ game: GAME, status: "waiting", players: { $elemMatch: { paid: false, joined_at: { $lt: stale } } } }, { $pull: { players: { paid: false, joined_at: { $lt: stale } } } });
    const due = await BoardMatch.find({
      game: GAME,
      $or: [{ status: "waiting", wait_until: { $lte: now } }, { status: "playing", turn_ends_at: { $lte: now } }, { status: "playing", ends_at: { $lte: now } }],
    }).lean();
    for (const m of due) {
      try {
        if (m.status === "waiting") {
          // A match that filled just in time still starts.
          let started = await tryStart(m);
          if (started?.status === "waiting" && def.minPlayers) started = await tryStart(started, { short: true });
          if (started?.status === "waiting") await cancel(started, "not_filled", "Not enough players joined");
        } else if (new Date(m.ends_at) <= now) await settle(m, "time");
        else await timeout(m);
      } catch (error) {
        console.error(`${def.label} match ${m._id} failed:`, error.message);
      }
    }
  };

  return { KEY, GAME, label: def.label, tablesOf, prizesOf, poolOf, join, leave, settle, cancel, refundAll, sweep, openMatchOf, view, viewFor, emit, commit, myTurn, nextSeat, finishedCount, closeEntry, tagsOf };
};

module.exports = { createMatchEngine, BoardError, COLORS, START_MS, nextSeat, finishedCount, activeSeats };
