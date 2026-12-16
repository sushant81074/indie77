const { StatusCodes } = require("http-status-codes");
const mongoose = require("mongoose");

const BjBet = require("../../../models/games/board/bj-bet.model");
const BjTable = require("../../../models/games/board/bj-table.model");
const User = require("../../../models/user.model");
const bj = require("./blackjack.engine");
const { BoardError } = require("./match-engine");

// /api/v1/board/blackjack (multiplayer blackjack tables, blackjack.engine.js) and its admin.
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
const lobbyRow = (t) => ({ id: String(t._id), name: t.name, min_bet: t.min_bet, max_bet: t.max_bet, seat_count: t.seat_count, bet_seconds: t.bet_seconds, turn_seconds: t.turn_seconds, seated: (t.seats ?? []).filter(Boolean).length, phase: t.phase, enabled: t.enabled });

const tables = run(async (req, res) => {
  const [list, mine] = await Promise.all([bj.tablesOf(), bj.tableOf(req.user.userId)]);
  ok(res, { tables: list.map(lobbyRow), current: mine ? String(mine._id) : null });
});
const table = run(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const t = await bj.load(req.params.id);
  if (!t) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  return ok(res, bj.viewFor(t, req.user.userId));
});
const view = (t, req) => bj.viewFor(t, req.user.userId);
const sit = run(async (req, res) => ok(res, view(await bj.sit(req.user.userId, req.params.id, req.body?.seat), req)));
const leave = run(async (req, res) => ok(res, view(await bj.leave(req.user.userId, req.params.id), req)));
const bet = run(async (req, res) => ok(res, view(await bj.bet(req.user.userId, req.params.id, req.body?.amount), req)));
const clear = run(async (req, res) => ok(res, view(await bj.clearBet(req.user.userId, req.params.id), req)));
const insure = run(async (req, res) => ok(res, view(await bj.insure(req.user.userId, req.params.id, req.body?.take === true), req)));
const decide = run(async (req, res) => {
  const action = String(req.body?.action ?? "");
  if (!["hit", "stand", "double", "split", "surrender"].includes(action)) return bad(res, "Hit, stand, double, split or surrender.");
  return ok(res, view(await bj.decide(req.user.userId, req.params.id, action), req));
});
const history = run(async (req, res) => {
  const rows = await bj.history(req.user.userId, 30);
  ok(res, rows.map((b) => ({ id: String(b._id), table_name: b.table_name, round_no: b.round_no, kind: b.kind, amount: b.amount, payout: b.payout, result: b.result, status: b.status, net: b.status === "refunded" ? 0 : r2(b.payout - b.amount), at: b.settled_at ?? b.createdAt })));
});

// ---- Admin ----
const FIELDS = ["name", "min_bet", "max_bet", "seat_count", "bet_seconds", "turn_seconds", "enabled", "sort"];
const tableInput = (body, current = {}) => {
  const t = { ...current };
  for (const f of FIELDS) if (body?.[f] !== undefined) t[f] = body[f];
  t.name = String(t.name ?? "").trim();
  if (!t.name) return { error: "Name the table." };
  for (const f of FIELDS.filter((f) => !["name", "enabled"].includes(f))) t[f] = Number(t[f]);
  if (!(t.min_bet >= 1 && t.max_bet >= t.min_bet)) return { error: "Bets: at least ₹1, the maximum at least the minimum." };
  if (![1, 2, 3, 4, 5, 6].includes(t.seat_count)) return { error: "A table seats 1 to 6." };
  if (!(t.bet_seconds >= 5 && t.bet_seconds <= 60)) return { error: "Betting lasts 5 to 60 seconds." };
  if (!(t.turn_seconds >= 8 && t.turn_seconds <= 60)) return { error: "A turn lasts 8 to 60 seconds." };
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
    round_no: t.round_no,
    rounds_played: t.rounds_played ?? 0,
    staked: t.staked ?? 0,
    paid: t.paid ?? 0,
    seats: (t.seats ?? []).map((s, i) => s && { seat: i, name: s.name, account: users.get(String(s.user))?.name ?? "", mobile: users.get(String(s.user))?.mobile ?? "", state: s.state }),
  };
};
const adminTables = run(async (req, res) => {
  const list = await bj.tablesOf({ all: true });
  const staked = list.reduce((s, t) => s + (t.staked ?? 0), 0);
  const paid = list.reduce((s, t) => s + (t.paid ?? 0), 0);
  const open = await BjBet.aggregate([{ $match: { status: "active" } }, { $group: { _id: null, sum: { $sum: "$amount" } } }]);
  ok(res, await Promise.all(list.map(adminRow)), { summary: { rounds: list.reduce((s, t) => s + (t.rounds_played ?? 0), 0), staked: r2(staked), paid: r2(paid), house: r2(staked - paid), seated: list.reduce((s, t) => s + (t.seats ?? []).filter(Boolean).length, 0), on_table: r2(open[0]?.sum ?? 0) } });
});
const adminCreate = run(async (req, res) => {
  const { table: t, error } = tableInput(req.body, { bet_seconds: 15, turn_seconds: 15, sort: 50, enabled: true });
  if (error) return bad(res, error);
  const created = await BjTable.create({ ...t, seats: Array(t.seat_count).fill(null) });
  return ok(res, await adminRow(created.toObject()));
});
const adminUpdate = run(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const cur = await BjTable.findById(req.params.id).lean();
  if (!cur) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const { table: t, error } = tableInput(req.body, cur);
  if (error) return bad(res, error);
  if (t.seat_count !== cur.seat_count && (cur.seats ?? []).some(Boolean)) return bad(res, "Change the seats when the table is empty.");
  const set = { ...t, ...(t.seat_count !== cur.seat_count ? { seats: Array(t.seat_count).fill(null) } : {}) };
  const { table: saved } = await bj.update(cur._id, () => ({ set }));
  return ok(res, await adminRow(saved));
});
const adminLog = run(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const t = await BjTable.findById(req.params.id).select("name log").lean();
  if (!t) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  return ok(res, { name: t.name, log: t.log.slice(-150) });
});
const adminBets = run(async (req, res) => {
  const filter = req.query.status === "active" ? { status: "active" } : { status: { $ne: "merged" } };
  const rows = await BjBet.find(filter).sort({ createdAt: -1 }).limit(Math.min(300, Number(req.query.limit) || 150)).populate("user", "name mobile").lean();
  ok(res, rows.map((b) => ({ id: String(b._id), player: b.user?.name ?? "", mobile: b.user?.mobile ?? "", table_name: b.table_name, round_no: b.round_no, kind: b.kind, amount: b.amount, payout: b.payout, result: b.result, status: b.status, at: b.createdAt })));
});

module.exports = { tables, table, sit, leave, bet, clear, insure, decide, history, adminTables, adminCreate, adminUpdate, adminLog, adminBets };
