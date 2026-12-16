const { StatusCodes } = require("http-status-codes");
const mongoose = require("mongoose");

const DealerBet = require("../../../models/games/dealer/bet.model");
const DealerTable = require("../../../models/games/dealer/table.model");
const User = require("../../../models/user.model");
const dealer = require("./dealer.engine");
const { BoardError } = require("../board/match-engine");

// /api/v1/board/dealer/<game> (casino tables against the dealer) and its admin.
const ok = (res, data, extra = {}) => res.json({ status: true, data, ...extra });
const bad = (res, message, code, status = StatusCodes.BAD_REQUEST) => res.status(status).json({ status: false, message, ...(code ? { code } : {}) });
const run = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (error) {
    if (error instanceof BoardError) return bad(res, error.message, error.code, error.code === "NOT_FOUND" ? StatusCodes.NOT_FOUND : StatusCodes.BAD_REQUEST);
    return next(error);
  }
  return undefined;
};
const isId = (id) => mongoose.isValidObjectId(id);
const r2 = (v) => Math.round(v * 100) / 100;
const lobbyRow = (t) => ({ id: String(t._id), game: t.game, game_name: dealer.GAMES[t.game]?.name, name: t.name, min_bet: t.min_bet, max_bet: t.max_bet, seat_count: t.seat_count, bet_seconds: t.bet_seconds, decide_seconds: t.decide_seconds, seated: (t.seats ?? []).filter(Boolean).length, phase: t.phase, enabled: t.enabled });
const gameParam = (req, res) => {
  if (dealer.GAMES[req.params.game]) return req.params.game;
  bad(res, "Unknown game.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  return null;
};
/** The table, checked to be this game's. */
const tableParam = async (req, res) => {
  const game = gameParam(req, res);
  if (!game) return null;
  if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND) && null;
  const t = await dealer.load(req.params.id);
  if (!t || t.game !== game) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND) && null;
  return t;
};

const tables = run(async (req, res) => {
  const game = gameParam(req, res);
  if (!game) return;
  const [list, mine] = await Promise.all([dealer.tablesOf({ game }), dealer.tableOf(req.user.userId)]);
  const g = dealer.GAMES[game];
  ok(res, { game, name: g.name, spots: g.spots, tables: list.map(lobbyRow), current: mine && mine.game === game ? String(mine._id) : null, elsewhere: mine && mine.game !== game ? { id: String(mine._id), game: mine.game } : null });
});
const table = run(async (req, res) => {
  const t = await tableParam(req, res);
  if (t) ok(res, dealer.viewFor(t, req.user.userId));
});
const view = (t, req) => dealer.viewFor(t, req.user.userId);
const guarded = (fn) => run(async (req, res) => {
  const t = await tableParam(req, res);
  if (t) ok(res, view(await fn(req, t), req));
});
const sit = guarded((req, t) => dealer.sit(req.user.userId, t._id, req.body?.seat));
const leave = guarded((req, t) => dealer.leave(req.user.userId, t._id));
const bet = guarded((req, t) => dealer.bet(req.user.userId, t._id, String(req.body?.spot ?? ""), req.body?.amount));
const clear = guarded((req, t) => dealer.clearBet(req.user.userId, t._id));
const decide = guarded((req, t) => dealer.decide(req.user.userId, t._id, String(req.body?.choice ?? "")));
const history = run(async (req, res) => {
  const game = gameParam(req, res);
  if (!game) return;
  const rows = (await dealer.history(req.user.userId, 60)).filter((b) => b.game === game);
  ok(res, rows.map((b) => ({ id: String(b._id), table_name: b.table_name, round_no: b.round_no, spot: b.spot, amount: b.amount, payout: b.payout, outcome: b.outcome, status: b.status, net: b.status === "refunded" ? 0 : r2(b.payout - b.amount), at: b.settled_at ?? b.createdAt })));
});

// ---- Admin ----
const FIELDS = ["game", "name", "min_bet", "max_bet", "seat_count", "bet_seconds", "decide_seconds", "enabled", "sort"];
const tableInput = (body, current = {}) => {
  const t = { ...current };
  for (const f of FIELDS) if (body?.[f] !== undefined) t[f] = body[f];
  t.name = String(t.name ?? "").trim();
  if (!t.name) return { error: "Name the table." };
  if (!dealer.GAMES[t.game]) return { error: `Pick a game: ${Object.keys(dealer.GAMES).join(", ")}.` };
  for (const f of ["min_bet", "max_bet", "seat_count", "bet_seconds", "decide_seconds", "sort"]) t[f] = Number(t[f]);
  if (!(t.min_bet >= 1 && t.max_bet >= t.min_bet)) return { error: "Bets: at least ₹1, the maximum at least the minimum." };
  if (!(Number.isInteger(t.seat_count) && t.seat_count >= 1 && t.seat_count <= 7)) return { error: "A table seats 1 to 7." };
  if (!(t.bet_seconds >= 5 && t.bet_seconds <= 60)) return { error: "Betting lasts 5 to 60 seconds." };
  if (!(t.decide_seconds >= 8 && t.decide_seconds <= 60)) return { error: "A decision lasts 8 to 60 seconds." };
  t.enabled = t.enabled !== false;
  t.sort = Number.isFinite(t.sort) ? t.sort : 50;
  return { table: Object.fromEntries(FIELDS.map((f) => [f, t[f]])) };
};
const adminRow = async (t) => {
  const ids = (t.seats ?? []).filter(Boolean).map((s) => s.user);
  const users = new Map((await User.find({ _id: { $in: ids } }).select("name mobile").lean()).map((u) => [String(u._id), u]));
  return { ...lobbyRow(t), sort: t.sort, round_no: t.round_no, rounds_played: t.rounds_played ?? 0, staked: t.staked ?? 0, paid: t.paid ?? 0, seats: (t.seats ?? []).map((s, i) => s && { seat: i, name: s.name, account: users.get(String(s.user))?.name ?? "", mobile: users.get(String(s.user))?.mobile ?? "", state: s.state }) };
};
const adminTables = run(async (req, res) => {
  const game = req.query.game && dealer.GAMES[req.query.game] ? req.query.game : null;
  const list = await dealer.tablesOf({ game, all: true });
  const staked = r2(list.reduce((s, t) => s + (t.staked ?? 0), 0));
  const paid = r2(list.reduce((s, t) => s + (t.paid ?? 0), 0));
  const open = await DealerBet.aggregate([{ $match: { status: "active", ...(game ? { game } : {}) } }, { $group: { _id: null, sum: { $sum: "$amount" } } }]);
  ok(res, await Promise.all(list.map(adminRow)), { games: Object.fromEntries(Object.entries(dealer.GAMES).map(([k, g]) => [k, g.name])), summary: { rounds: list.reduce((s, t) => s + (t.rounds_played ?? 0), 0), staked, paid, house: r2(staked - paid), seated: list.reduce((s, t) => s + (t.seats ?? []).filter(Boolean).length, 0), on_table: r2(open[0]?.sum ?? 0) } });
});
const adminCreate = run(async (req, res) => {
  const { table: t, error } = tableInput(req.body, { bet_seconds: 15, decide_seconds: 15, sort: 50, enabled: true, seat_count: 6 });
  if (error) return bad(res, error);
  const created = await DealerTable.create({ ...t, seats: Array(t.seat_count).fill(null) });
  return ok(res, await adminRow(created.toObject()));
});
const adminUpdate = run(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const cur = await DealerTable.findById(req.params.id).lean();
  if (!cur) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const { table: t, error } = tableInput({ ...req.body, game: cur.game }, cur);
  if (error) return bad(res, error);
  if (t.seat_count !== cur.seat_count && (cur.seats ?? []).some(Boolean)) return bad(res, "Change the seats when the table is empty.");
  const set = { ...t, ...(t.seat_count !== cur.seat_count ? { seats: Array(t.seat_count).fill(null) } : {}) };
  const { table: saved } = await dealer.update(cur._id, () => ({ set }));
  return ok(res, await adminRow(saved));
});
const adminLog = run(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const t = await DealerTable.findById(req.params.id).select("name game log").lean();
  if (!t) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  return ok(res, { name: t.name, game: t.game, log: t.log.slice(-150) });
});
const adminBets = run(async (req, res) => {
  const filter = { status: req.query.status === "active" ? "active" : { $ne: "merged" }, ...(req.query.game && dealer.GAMES[req.query.game] ? { game: req.query.game } : {}) };
  const rows = await DealerBet.find(filter).sort({ createdAt: -1 }).limit(Math.min(300, Number(req.query.limit) || 150)).populate("user", "name mobile").lean();
  ok(res, rows.map((b) => ({ id: String(b._id), game: b.game, player: b.user?.name ?? "", mobile: b.user?.mobile ?? "", table_name: b.table_name, round_no: b.round_no, spot: b.spot, amount: b.amount, payout: b.payout, outcome: b.outcome, status: b.status, at: b.createdAt })));
});

module.exports = { tables, table, sit, leave, bet, clear, decide, history, adminTables, adminCreate, adminUpdate, adminLog, adminBets };
