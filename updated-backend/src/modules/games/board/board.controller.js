const { StatusCodes } = require("http-status-codes");
const mongoose = require("mongoose");

const BoardEntry = require("../../../models/games/board/entry.model");
const BoardMatch = require("../../../models/games/board/match.model");
const BoardTable = require("../../../models/games/board/table.model");
const User = require("../../../models/user.model");
const ludoEngine = require("./ludo.engine");
const ludoRules = require("./ludo.rules");
const rummyEngine = require("./rummy.engine");
const rummyRules = require("./rummy.rules");
const snakesEngine = require("./board.engine");
const teenEngine = require("./teenpatti.engine");
const clashEngine = require("./clash.engine");
const clashRules = require("./clash.rules");
const sngEngine = require("./pokersng.engine");
const callbreakEngine = require("./callbreak.engine");
const tourEngine = require("./rummytour.engine");
const carromEngine = require("./carrom.engine");
const { GAMES: CARD_GAMES } = require("./cardgames");
const { GAMES: SOLO_GAMES } = require("./solo/solo.engine");
const { SIZE, LADDERS, SNAKES } = require("./snakes.rules");

const ok = (res, data, extra = {}) => res.json({ status: true, data, ...extra });
const bad = (res, message, code, status = StatusCodes.BAD_REQUEST) => res.status(status).json({ status: false, message, ...(code ? { code } : {}) });
const failed = (res, error, next) => {
  if (error instanceof snakesEngine.BoardError) return bad(res, error.message, error.code, error.code === "NOT_FOUND" ? StatusCodes.NOT_FOUND : StatusCodes.BAD_REQUEST);
  return next(error);
};
const isId = (id) => mongoose.isValidObjectId(id);

/**
 * The player and admin endpoints of one board game. `options.board` is the
 * board layout the lobby sends; `options.tokens` says the game's tables set
 * how many tokens each player brings home (Ludo); `options.points` that they
 * set a point value instead of an entry (Rummy: the entry held is 80 points);
 * `options.seats` the table sizes allowed; `options.limits` that they set a
 * chaal limit and a pot limit (Teen Patti, where the entry is the boot);
 * `options.clash` that they set a rule set and pool or points money (Colour Clash).
 */
const controllerFor = (engine, options) => {

/** A table as the lobby shows it: the prize for each place, and who is waiting or playing there now. */
const tableView = (table, counts = {}) => ({
  id: String(table._id),
  name: table.name,
  entry: table.entry,
  seats: table.seats,
  fee_pct: table.fee_pct,
  prizes: engine.prizesOf(table),
  turn_seconds: table.turn_seconds,
  match_minutes: table.match_minutes,
  max_missed: table.max_missed,
  waiting: counts.waiting ?? 0,
  playing: counts.playing ?? 0,
  enabled: table.enabled,
  ...(options.tokens ? { tokens: table.tokens || 4 } : {}),
  ...(options.points ? { point_value: table.point_value, max_points: rummyRules.MAX_POINTS } : {}),
  ...(options.limits ? { chaal_limit: table.chaal_limit ?? table.entry * 128, pot_limit: table.pot_limit ?? table.entry * 1024 } : {}),
  ...(options.sng ? { chips: table.chips, level_minutes: table.level_minutes, game: table.variant === "omaha" ? "omaha" : "holdem", variant: table.variant === "omaha" ? "omaha" : "holdem" } : {}),
  ...(options.callbreak ? { money: table.money ?? "pool", point_value: table.point_value, max_points: table.max_points } : {}),
  ...(options.tour ? { variant: table.variant, format: tourEngine.FORMATS[table.variant]?.name, target: tourEngine.FORMATS[table.variant]?.target ?? null, deals_total: tourEngine.FORMATS[table.variant]?.deals ?? null } : {}),
  ...(options.clash ? { variant: table.variant, variant_name: clashEngine.NAMES[table.variant], money: table.money, point_value: table.point_value, max_points: table.max_points } : {}),
  ...(options.cardgame ? { money: table.money ?? "pool", point_value: table.point_value, max_points: table.max_points, variant: table.variant ?? engine.VARIANTS[0], variant_name: engine.VARIANT_NAMES[table.variant ?? engine.VARIANTS[0]] } : {}),
  ...(engine.rules?.clocked ? { clock_minutes: table.clock_minutes ?? 5, clock_increment: table.clock_increment ?? 0 } : {}),
});

const countsByTable = async () => {
  const rows = await BoardMatch.aggregate([
    { $match: { game: engine.GAME, status: { $in: ["waiting", "playing"] } } },
    { $group: { _id: { table: "$table", status: "$status" }, players: { $sum: { $size: "$players" } } } },
  ]);
  const counts = {};
  for (const row of rows) (counts[String(row._id.table)] ??= {})[row._id.status] = row.players;
  return counts;
};

// GET /board/<game>/lobby
const lobby = async (req, res, next) => {
  try {
    const [tables, counts, open] = await Promise.all([engine.tablesOf(), countsByTable(), engine.openMatchOf(req.user.userId)]);
    ok(res, {
      tables: tables.map((t) => tableView(t, counts[String(t._id)])),
      board: options.board,
      current: engine.viewFor(open, req.user.userId),
    });
  } catch (error) {
    next(error);
  }
};

// POST /board/<game>/join { table }
const join = async (req, res, next) => {
  try {
    if (!isId(req.body?.table)) return bad(res, "Choose a table.");
    const match = await engine.join(req.user.userId, req.body.table);
    ok(res, engine.viewFor(match, req.user.userId));
  } catch (error) {
    failed(res, error, next);
  }
};

// GET /board/<game>/match/:id
const match = async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return bad(res, "Match not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    const m = await BoardMatch.findOne({ _id: req.params.id, game: engine.GAME, "players.user": req.user.userId }).lean();
    if (!m) return bad(res, "Match not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    ok(res, engine.viewFor(m, req.user.userId));
  } catch (error) {
    next(error);
  }
};

// POST /board/<game>/match/:id/roll
const roll = async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return bad(res, "Match not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    ok(res, engine.viewFor(await engine.roll(req.params.id, req.user.userId), req.user.userId));
  } catch (error) {
    failed(res, error, next);
  }
};

// POST /board/ludo/match/:id/move { token }
const move = async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return bad(res, "Match not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    const token = Number(req.body?.token);
    if (!Number.isInteger(token) || token < 0 || token > 3) return bad(res, "Choose a token.");
    ok(res, engine.viewFor(await engine.move(req.params.id, req.user.userId, token), req.user.userId));
  } catch (error) {
    failed(res, error, next);
  }
};

/** A Rummy step: POST /board/rummy/match/:id/<draw|discard|declare|drop>. */
const cardStep = (step) => async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return bad(res, "Match not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    const card = req.body?.card;
    if ((step === "discard" || step === "declare") && !rummyRules.isCard(card)) return bad(res, "Choose a card.");
    const done =
      step === "draw" ? await engine.draw(req.params.id, req.user.userId, req.body?.from) : step === "drop" ? await engine.drop(req.params.id, req.user.userId) : await engine[step](req.params.id, req.user.userId, card);
    ok(res, engine.viewFor(done, req.user.userId));
  } catch (error) {
    failed(res, error, next);
  }
};

/** A move in a game with its own move endpoint: POST /board/<clash|pokersng>/match/:id/move { type, … }. */
const gameMove = async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return bad(res, "Match not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    ok(res, engine.viewFor(await engine.move(req.params.id, req.user.userId, req.body ?? {}), req.user.userId));
  } catch (error) {
    failed(res, error, next);
  }
};

/** A Teen Patti step: POST /board/teenpatti/match/:id/<see|bet|pack|show|sideshow|answer>. */
const tableStep = (step) => async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return bad(res, "Match not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    const extra = step === "bet" ? req.body?.raise === true : step === "answer" ? req.body?.accept === true : undefined;
    const done = await engine[step](req.params.id, req.user.userId, extra);
    ok(res, engine.viewFor(done, req.user.userId));
  } catch (error) {
    failed(res, error, next);
  }
};

// POST /board/<game>/match/:id/leave
const leave = async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return bad(res, "Match not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    ok(res, engine.viewFor(await engine.leave(req.params.id, req.user.userId), req.user.userId));
  } catch (error) {
    failed(res, error, next);
  }
};

// GET /board/<game>/history?limit=
const history = async (req, res, next) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const entries = await BoardEntry.find({ user: req.user.userId, game: engine.KEY }).sort({ createdAt: -1 }).limit(limit).lean();
    const matches = new Map((await BoardMatch.find({ _id: { $in: entries.map((e) => e.match) } }).select("table_name seats status reason finished_at createdAt").lean()).map((m) => [String(m._id), m]));
    ok(
      res,
      entries.map((e) => {
        const m = matches.get(String(e.match));
        return { id: String(e._id), match: String(e.match), table_name: m?.table_name ?? "", seats: m?.seats, amount: e.amount, status: e.status, rank: e.rank, payout: e.payout, reason: m?.reason ?? "", at: m?.finished_at ?? e.createdAt };
      })
    );
  } catch (error) {
    next(error);
  }
};

// ---- Admin ----
const TABLE_FIELDS = ["name", "entry", "seats", "fee_pct", "prizes", "turn_seconds", "max_missed", "match_minutes", "wait_seconds", "enabled", "sort", ...(options.tokens ? ["tokens"] : []), ...(options.points ? ["point_value"] : []), ...(options.limits ? ["chaal_limit", "pot_limit"] : []), ...(options.clash ? ["variant", "money", "point_value", "max_points"] : []), ...(options.sng ? ["chips", "level_minutes", "variant"] : []), ...(options.callbreak ? ["money", "point_value", "max_points"] : []), ...(options.tour ? ["variant"] : []), ...(options.cardgame ? ["money", "point_value", "max_points", "variant"] : []), ...(engine.rules?.clocked ? ["clock_minutes", "clock_increment"] : [])];
const SEATS = options.seats ?? [2, 3, 4];
/** A table's settings from the request, checked; `{ error }` when something is off. */
const tableInput = (body, current = {}) => {
  const t = { ...current };
  for (const field of TABLE_FIELDS) if (body?.[field] !== undefined) t[field] = body[field];
  t.name = String(t.name ?? "").trim();
  if (!t.name) return { error: "Name the table." };
  for (const field of ["entry", "seats", "fee_pct", "turn_seconds", "max_missed", "match_minutes", "wait_seconds", "sort", "tokens", "point_value", "chaal_limit", "pot_limit", "max_points", "chips", "level_minutes"]) if (t[field] !== undefined) t[field] = Number(t[field]);
  if (options.points) {
    if (!(t.point_value >= 0.05) || Math.round(t.point_value * 100) !== Math.round(t.point_value * 100 * 1e6) / 1e6) return { error: "A point is worth at least ₹0.05, in paise." };
    // What a sitting player holds: the most a hand can lose.
    t.entry = rummyEngine.holdOf(t.point_value);
    t.prizes = [1];
  }
  if (options.clash) {
    if (!clashRules.VARIANTS.includes(t.variant)) return { error: `Pick a rule set: ${clashRules.VARIANTS.join(", ")}.` };
    if (!["pool", "points"].includes(t.money)) return { error: "Money is pool (entry and prizes) or points." };
    if (t.money === "points") {
      if (!(t.point_value >= 0.05) || Math.round(t.point_value * 100) !== Math.round(t.point_value * 100 * 1e6) / 1e6) return { error: "A point is worth at least ₹0.05, in paise." };
      if (!(t.max_points >= 50 && t.max_points <= 1000)) return { error: "A hand costs at most 50 to 1000 points." };
      t.entry = clashEngine.holdOf(t.point_value, t.max_points);
      t.prizes = [1];
    }
  }
  // Pool & Deals Rummy: the format.
  if (options.tour && !tourEngine.FORMATS[t.variant]) return { error: `Pick a format: ${Object.keys(tourEngine.FORMATS).join(", ")}.` };
  // Call Break: pool, or points (the hold is max_points x the point value).
  if (options.callbreak) {
    t.money = t.money ?? "pool";
    if (!["pool", "points"].includes(t.money)) return { error: "Money is pool (entry and prizes) or points." };
    if (t.money === "points") {
      if (!(t.point_value >= 0.05) || Math.round(t.point_value * 100) !== Math.round(t.point_value * 100 * 1e6) / 1e6) return { error: "A point is worth at least ₹0.05, in paise." };
      if (!(t.max_points >= 10 && t.max_points <= 200)) return { error: "The most a player can lose: 10 to 200 points." };
      t.entry = Math.round(t.point_value * t.max_points * 100) / 100;
      t.prizes = [1];
    }
  }
  // The card games (cardgames.js): a variant, and pool or points money within the game's limits.
  if (options.cardgame) {
    t.variant = t.variant ?? engine.VARIANTS[0];
    if (!engine.VARIANTS.includes(t.variant)) return { error: `Pick a format: ${engine.VARIANTS.join(", ")}.` };
    t.money = t.money ?? "pool";
    if (!["pool", "points"].includes(t.money)) return { error: "Money is pool (entry and prizes) or points." };
    if (t.money === "points" && !engine.POINTS) return { error: "This game's tables are pool only." };
    if (t.money === "points") {
      const { range, min_value: least } = engine.POINTS;
      if (!(t.point_value >= least) || Math.round(t.point_value * 100) !== Math.round(t.point_value * 100 * 1e6) / 1e6) return { error: `A point is worth at least ₹${least}, in paise.` };
      if (!(t.max_points >= range[0] && t.max_points <= range[1])) return { error: `The most a player can lose: ${range[0]} to ${range[1]} points.` };
      t.entry = Math.round(t.point_value * t.max_points * 100) / 100;
      t.prizes = [1];
    } else {
      t.point_value = undefined;
      t.max_points = undefined;
    }
  }
  // Chess: each side's clock (minutes, 0.5 for 30 seconds) and the seconds added after every move.
  if (engine.rules?.clocked) {
    t.clock_minutes = Number(t.clock_minutes ?? 5);
    t.clock_increment = Number(t.clock_increment ?? 0);
    if (!(t.clock_minutes >= 0.5 && t.clock_minutes <= 60) || Math.round(t.clock_minutes * 2) !== t.clock_minutes * 2) return { error: "Each side gets 0.5 to 60 minutes (in half minutes)." };
    if (!(Number.isInteger(t.clock_increment) && t.clock_increment >= 0 && t.clock_increment <= 60)) return { error: "The increment is 0 to 60 whole seconds a move." };
    // The match lasts at least as long as both clocks could run.
    const needed = Math.ceil(2 * t.clock_minutes + (t.clock_increment * 160) / 60 + 3);
    if (!(t.match_minutes >= needed)) t.match_minutes = Math.min(180, needed);
    t.turn_seconds = 60;
    t.max_missed = 1;
  }
  if (!(t.entry >= 1) || Math.round(t.entry * 100) !== t.entry * 100) return { error: "The entry must be at least ₹1, in paise." };
  if (options.sng) {
    if (!(Number.isInteger(t.chips) && t.chips >= 200 && t.chips <= 100000)) return { error: "Starting chips: 200 to 100,000." };
    if (!(t.level_minutes >= 1 && t.level_minutes <= 30)) return { error: "Blind levels last 1 to 30 minutes." };
    t.variant = t.variant === "omaha" ? "omaha" : "holdem";
  }
  if (options.limits) {
    t.prizes = [1];
    t.chaal_limit = t.chaal_limit ?? t.entry * 128;
    t.pot_limit = t.pot_limit ?? t.entry * 1024;
    if (!(t.chaal_limit >= t.entry * 2)) return { error: "The chaal limit must be at least twice the boot." };
    if (!(t.pot_limit >= t.chaal_limit * 2)) return { error: "The pot limit must be at least twice the chaal limit." };
  }
  if (!SEATS.includes(t.seats)) return { error: `A table seats ${SEATS.slice(0, -1).join(", ")} or ${SEATS[SEATS.length - 1]} players.` };
  if (!(t.fee_pct >= 0 && t.fee_pct <= 50)) return { error: "The fee must be between 0% and 50%." };
  const prizes = (Array.isArray(t.prizes) ? t.prizes : [1]).map(Number);
  if (!prizes.length || prizes.length >= t.seats || prizes.some((p) => !(p > 0))) return { error: "Prizes need one share per paid place, fewer places than seats." };
  if (Math.abs(prizes.reduce((s, p) => s + p, 0) - 1) > 1e-6) return { error: "The prize shares must add up to 100%." };
  t.prizes = prizes;
  if (!(t.turn_seconds >= 5 && t.turn_seconds <= 60)) return { error: "A turn lasts 5 to 60 seconds." };
  if (!(t.max_missed >= 1 && t.max_missed <= 10)) return { error: "Allow 1 to 10 missed turns." };
  if (!(t.match_minutes >= 2 && t.match_minutes <= 180)) return { error: "A match lasts 2 to 180 minutes." };
  if (!(t.wait_seconds >= 15 && t.wait_seconds <= 600)) return { error: "Players wait 15 to 600 seconds for a match." };
  if (options.tokens && ![1, 2, 3, 4].includes(t.tokens)) return { error: "Each player brings 1 to 4 tokens home." };
  t.enabled = t.enabled !== false;
  return { table: Object.fromEntries(TABLE_FIELDS.map((f) => [f, t[f]]).filter(([, v]) => v !== undefined)) };
};

const adminTables = async (req, res, next) => {
  try {
    const [tables, counts] = await Promise.all([engine.tablesOf({ all: true }), countsByTable()]);
    ok(res, tables.map((t) => ({ ...tableView(t, counts[String(t._id)]), shares: t.prizes, wait_seconds: t.wait_seconds, sort: t.sort })));
  } catch (error) {
    next(error);
  }
};
const adminCreateTable = async (req, res, next) => {
  try {
    const { table, error } = tableInput(req.body, { ...options.tableDefaults, max_missed: 3, wait_seconds: 60, fee_pct: 10, sort: 50 });
    if (error) return bad(res, error);
    const created = await BoardTable.create({ ...table, game: engine.GAME });
    ok(res, tableView(created.toObject()));
  } catch (error) {
    next(error);
  }
};
const adminUpdateTable = async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    const current = await BoardTable.findOne({ _id: req.params.id, game: engine.GAME }).lean();
    if (!current) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    const { table, error } = tableInput(req.body, current);
    if (error) return bad(res, error);
    // Matches already open keep the settings they started with.
    const saved = await BoardTable.findByIdAndUpdate(current._id, { $set: table }, { new: true }).lean();
    ok(res, tableView(saved));
  } catch (error) {
    next(error);
  }
};

/** A match for the admin: everyone's account, the money and the whole log. */
const adminView = (m, users, { log = false } = {}) => ({
  ...engine.view(m),
  created_at: m.createdAt,
  pot: m.pot || engine.poolOf(m),
  fee: m.fee,
  paid_out: m.paid_out,
  players: engine.view(m).players.map((p) => {
    const user = m.players[p.seat].user;
    const u = users.get(String(user));
    return { ...p, user_id: String(user), account: u ? u.name || u.mobile : "", mobile: u?.mobile ?? "" };
  }),
  ...(log ? { log: m.log } : { moves: m.log?.length ?? 0 }),
});
const usersOf = async (matches) => {
  const ids = [...new Set(matches.flatMap((m) => m.players.map((p) => String(p.user))))];
  return new Map((await User.find({ _id: { $in: ids } }).select("name mobile").lean()).map((u) => [String(u._id), u]));
};

const adminMatches = async (req, res, next) => {
  try {
    const filter = { game: engine.GAME };
    if (["waiting", "playing", "finished", "cancelled"].includes(req.query.status)) filter.status = req.query.status;
    else if (req.query.status === "live") filter.status = { $in: ["waiting", "playing"] };
    if (isId(req.query.table)) filter.table = req.query.table;
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const matches = await BoardMatch.find(filter).sort({ createdAt: -1 }).limit(limit).select("-log").lean();
    const users = await usersOf(matches);
    const [summary] = await BoardMatch.aggregate([
      { $match: { game: engine.GAME, status: "finished" } },
      { $group: { _id: null, matches: { $sum: 1 }, pot: { $sum: "$pot" }, fee: { $sum: "$fee" }, paid: { $sum: "$paid_out" } } },
    ]);
    const live = await BoardMatch.aggregate([{ $match: { game: engine.GAME, status: { $in: ["waiting", "playing"] } } }, { $group: { _id: "$status", matches: { $sum: 1 }, players: { $sum: { $size: "$players" } } } }]);
    ok(res, matches.map((m) => adminView(m, users)), {
      summary: {
        finished: summary?.matches ?? 0,
        staked: summary?.pot ?? 0,
        fees: summary?.fee ?? 0,
        paid: summary?.paid ?? 0,
        live: Object.fromEntries(live.map((row) => [row._id, { matches: row.matches, players: row.players }])),
      },
    });
  } catch (error) {
    next(error);
  }
};
const adminMatch = async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return bad(res, "Match not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    const m = await BoardMatch.findOne({ _id: req.params.id, game: engine.GAME }).lean();
    if (!m) return bad(res, "Match not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    ok(res, adminView(m, await usersOf([m]), { log: true }));
  } catch (error) {
    next(error);
  }
};
// POST /board/admin/<game>/matches/:id/cancel: called off, every entry refunded.
const adminCancel = async (req, res, next) => {
  try {
    if (!isId(req.params.id)) return bad(res, "Match not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    const m = await BoardMatch.findOne({ _id: req.params.id, game: engine.GAME }).lean();
    if (!m) return bad(res, "Match not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
    if (!["waiting", "playing"].includes(m.status)) return bad(res, "This match has already ended.");
    const { match: cancelled, refunds } = await engine.cancel(m, "admin", "Match called off by the platform");
    ok(res, adminView(cancelled, await usersOf([cancelled])), { refunds });
  } catch (error) {
    next(error);
  }
};

  return { lobby, join, match, roll, move, leave, history, draw: cardStep("draw"), discard: cardStep("discard"), declare: cardStep("declare"), drop: cardStep("drop"), gameMove, see: tableStep("see"), bet: tableStep("bet"), pack: tableStep("pack"), show: tableStep("show"), sideshow: tableStep("sideshow"), answer: tableStep("answer"), adminTables, adminCreateTable, adminUpdateTable, adminMatches, adminMatch, adminCancel, tableInput };
};

const snakes = controllerFor(snakesEngine, { board: { size: SIZE, ladders: LADDERS, snakes: SNAKES }, tableDefaults: { turn_seconds: 12, match_minutes: 8 } });
const ludo = controllerFor(ludoEngine, {
  board: { home: ludoRules.HOME, track: ludoRules.TRACK, safe: [...ludoRules.SAFE] },
  tokens: true,
  tableDefaults: { turn_seconds: 15, match_minutes: 10, tokens: 4 },
});

const rummy = controllerFor(rummyEngine, {
  board: { max_points: rummyRules.MAX_POINTS, first_drop: rummyRules.FIRST_DROP, middle_drop: rummyRules.MIDDLE_DROP, wrong_show: rummyRules.WRONG_SHOW },
  points: true,
  seats: [2, 3, 4, 5, 6],
  tableDefaults: { turn_seconds: 30, match_minutes: 20, point_value: 1 },
});

const teenpatti = controllerFor(teenEngine, { board: {}, limits: true, seats: [2, 3, 4, 5, 6], tableDefaults: { turn_seconds: 20, match_minutes: 10, max_missed: 1 } });

const clash = controllerFor(clashEngine, { board: { variants: clashEngine.NAMES, hand: clashRules.HAND, mercy: clashRules.MERCY }, clash: true, seats: [2, 3, 4, 5, 6], tableDefaults: { turn_seconds: 20, match_minutes: 20, variant: "classic", money: "pool" } });

const carrom = controllerFor(carromEngine, { board: { colours: carromEngine.COLOURS }, seats: [2], tableDefaults: { turn_seconds: 25, match_minutes: 20 } });
const rummytour = controllerFor(tourEngine, { board: { formats: tourEngine.FORMATS, chips_per_player: tourEngine.CHIPS_PER_PLAYER }, tour: true, seats: [2, 3, 4, 5, 6], tableDefaults: { turn_seconds: 30, match_minutes: 120, variant: "pool101", wait_seconds: 60 } });
const callbreak = controllerFor(callbreakEngine, { board: { rounds: 5 }, callbreak: true, seats: [4], tableDefaults: { turn_seconds: 15, match_minutes: 45, money: "pool", wait_seconds: 90 } });
const pokersng = controllerFor(sngEngine, { board: { levels: sngEngine.LEVELS }, sng: true, seats: [2, 3, 4, 5, 6], tableDefaults: { turn_seconds: 20, match_minutes: 60, chips: 1500, level_minutes: 3 } });

// The card games on cardgame.engine.js, one controller each.
const cardgames = Object.fromEntries(Object.entries({ ...CARD_GAMES, ...SOLO_GAMES }).map(([game, engine]) => [game, controllerFor(engine, { board: { variants: engine.VARIANT_NAMES }, cardgame: true, seats: engine.SEATS, tableDefaults: { turn_seconds: 30, match_minutes: 60, money: "pool", wait_seconds: 90, variant: engine.VARIANTS[0] } })]));

module.exports = { snakes, ludo, rummy, teenpatti, clash, pokersng, callbreak, rummytour, carrom, cardgames, controllerFor };
