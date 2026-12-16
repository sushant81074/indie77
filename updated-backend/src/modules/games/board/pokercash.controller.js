const { StatusCodes } = require("http-status-codes");
const mongoose = require("mongoose");

const PokerCashSession = require("../../../models/games/board/cash-session.model");
const PokerCashTable = require("../../../models/games/board/cash-table.model");
const User = require("../../../models/user.model");
const cash = require("./pokercash.engine");
const { BoardError } = require("./match-engine");

// /api/v1/board/pokercash (poker cash tables, pokercash.engine.js) and its admin.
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
const lobbyRow = (t) => ({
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
  seated: (t.seats ?? []).filter(Boolean).length,
  enabled: t.enabled,
});

// GET /board/pokercash/tables: the tables, how full they are, and the one the player sits at.
const tables = run(async (req, res) => {
  const [list, open] = await Promise.all([cash.tablesOf(), cash.openSessionOf(req.user.userId)]);
  ok(res, { tables: list.map(lobbyRow), current: open ? String(open.table) : null });
});
const table = run(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const t = await cash.load(req.params.id);
  if (!t) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  return ok(res, cash.viewFor(t, req.user.userId));
});
const view = (t, req) => cash.viewFor(t, req.user.userId);
const sit = run(async (req, res) => ok(res, view(await cash.sit(req.user.userId, req.params.id, req.body?.buyin), req)));
const leave = run(async (req, res) => ok(res, view(await cash.leave(req.user.userId, req.params.id), req)));
const topup = run(async (req, res) => ok(res, view(await cash.topup(req.user.userId, req.params.id, req.body?.amount), req)));
const sitIn = run(async (req, res) => ok(res, view(await cash.sitIn(req.user.userId, req.params.id), req)));
const move = run(async (req, res) => ok(res, view(await cash.move(req.user.userId, req.params.id, req.body ?? {}), req)));
const history = run(async (req, res) => {
  const rows = await cash.history(req.user.userId, 20);
  ok(res, rows.map((s) => ({ id: String(s._id), table_name: s.table_name, buyin: s.buyin, cashout: s.cashout, net: s.status === "closed" ? Math.round((s.cashout - s.buyin) * 100) / 100 : null, status: s.status, at: s.closed_at ?? s.createdAt })));
});

// ---- Admin ----
const FIELDS = ["name", "game", "small", "big", "min_buy", "max_buy", "seat_count", "rake_pct", "rake_cap", "turn_seconds", "enabled", "sort"];
const tableInput = (body, current = {}) => {
  const t = { ...current };
  for (const f of FIELDS) if (body?.[f] !== undefined) t[f] = body[f];
  t.name = String(t.name ?? "").trim();
  if (!t.name) return { error: "Name the table." };
  t.game = t.game === "omaha" ? "omaha" : "holdem";
  for (const f of FIELDS.filter((f) => !["name", "enabled", "game"].includes(f))) t[f] = Number(t[f]);
  const paise = (v) => Math.round(v * 100) === Math.round(v * 100 * 1e6) / 1e6;
  if (!(t.small > 0 && t.big >= t.small * 2 - 1e-9) || !paise(t.small) || !paise(t.big)) return { error: "Blinds: the big blind at least twice the small, in paise." };
  if (!(t.min_buy >= t.big * 10 && t.max_buy >= t.min_buy)) return { error: "Buy-ins: at least 10 big blinds, the maximum at least the minimum." };
  if (![2, 3, 4, 5, 6].includes(t.seat_count)) return { error: "A table seats 2 to 6." };
  if (!(t.rake_pct >= 0 && t.rake_pct <= 10)) return { error: "Rake: 0% to 10%." };
  if (!(t.rake_cap >= 0)) return { error: "Rake cap: ₹0 or more." };
  if (!(t.turn_seconds >= 10 && t.turn_seconds <= 60)) return { error: "A turn lasts 10 to 60 seconds." };
  t.enabled = t.enabled !== false;
  t.sort = Number.isFinite(t.sort) ? t.sort : 50;
  return { table: Object.fromEntries(FIELDS.map((f) => [f, t[f]])) };
};
const adminRow = async (t) => {
  const ids = (t.seats ?? []).filter(Boolean).map((s) => s.user);
  const users = new Map((await User.find({ _id: { $in: ids } }).select("name mobile").lean()).map((u) => [String(u._id), u]));
  return {
    ...lobbyRow(t),
    sort: t.sort,
    rake_total: t.rake_total ?? 0,
    hands_played: t.hands_played ?? 0,
    playing: Boolean(t.hand && !t.hand.done),
    seats: (t.seats ?? []).map((s, i) => s && { seat: i, name: s.name, account: users.get(String(s.user))?.name ?? "", mobile: users.get(String(s.user))?.mobile ?? "", stack: cash.rupees(t.hand && !t.hand.done && t.hand.dealt[i] ? t.hand.stacks[i] : s.stack), state: s.state }),
  };
};
const adminTables = run(async (req, res) => {
  const list = await cash.tablesOf({ all: true });
  const [open] = await PokerCashSession.aggregate([{ $match: { status: "open" } }, { $group: { _id: null, players: { $sum: 1 }, buyin: { $sum: "$buyin" } } }]);
  ok(res, await Promise.all(list.map(adminRow)), { summary: { rake: Math.round(list.reduce((s, t) => s + (t.rake_total ?? 0), 0) * 100) / 100, hands: list.reduce((s, t) => s + (t.hands_played ?? 0), 0), seated: open?.players ?? 0, on_tables: open?.buyin ?? 0 } });
});
const adminCreate = run(async (req, res) => {
  const { table: t, error } = tableInput(req.body, { rake_pct: 5, rake_cap: 0, turn_seconds: 20, sort: 50, enabled: true });
  if (error) return bad(res, error);
  const created = await PokerCashTable.create({ ...t, seats: Array(t.seat_count).fill(null) });
  return ok(res, await adminRow(created.toObject()));
});
const adminUpdate = run(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const cur = await PokerCashTable.findById(req.params.id).lean();
  if (!cur) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const { table: t, error } = tableInput(req.body, cur);
  if (error) return bad(res, error);
  // Seats can't change while anyone sits there.
  if (t.seat_count !== cur.seat_count && (cur.seats ?? []).some(Boolean)) return bad(res, "Change the seats when the table is empty.");
  const set = { ...t, ...(t.seat_count !== cur.seat_count ? { seats: Array(t.seat_count).fill(null) } : {}) };
  const { table: saved } = await cash.update(cur._id, () => ({ set }));
  return ok(res, await adminRow(saved));
});
const adminSessions = run(async (req, res) => {
  const filter = req.query.status === "open" ? { status: "open" } : {};
  const rows = await PokerCashSession.find(filter).sort({ createdAt: -1 }).limit(Math.min(200, Number(req.query.limit) || 100)).populate("user", "name mobile").lean();
  ok(res, rows.map((s) => ({ id: String(s._id), player: s.user?.name ?? "", mobile: s.user?.mobile ?? "", table_name: s.table_name, buyin: s.buyin, cashout: s.cashout, net: s.status === "closed" ? Math.round((s.cashout - s.buyin) * 100) / 100 : null, status: s.status, opened: s.createdAt, closed: s.closed_at })));
});
const adminLog = run(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const t = await PokerCashTable.findById(req.params.id).select("name log seats").lean();
  if (!t) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  return ok(res, { name: t.name, log: t.log.slice(-150) });
});

module.exports = { tables, table, sit, leave, topup, sitIn, move, history, adminTables, adminCreate, adminUpdate, adminSessions, adminLog, tableInput };
