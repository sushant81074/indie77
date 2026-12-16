const { StatusCodes } = require("http-status-codes");
const mongoose = require("mongoose");

const ChemmyStake = require("../../../models/games/board/chemmy-stake.model");
const ChemmyTable = require("../../../models/games/board/chemmy-table.model");
const User = require("../../../models/user.model");
const chemmy = require("./chemmy.engine");
const { BoardError } = require("./match-engine");

// /api/v1/board/chemmy (Chemin de fer tables, chemmy.engine.js) and its admin.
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
const lobbyRow = (t) => ({
  id: String(t._id),
  name: t.name,
  min_bank: t.min_bank,
  max_bank: t.max_bank,
  min_stake: t.min_stake,
  seat_count: t.seat_count,
  commission_pct: t.commission_pct,
  turn_seconds: t.turn_seconds,
  seated: (t.seats ?? []).filter(Boolean).length,
  phase: t.phase,
  enabled: t.enabled,
});

// GET /board/chemmy/tables: the tables, how full they are, and the one the player sits at.
const tables = run(async (req, res) => {
  const [list, mine] = await Promise.all([chemmy.tablesOf(), chemmy.tableOf(req.user.userId)]);
  ok(res, { tables: list.map(lobbyRow), current: mine ? String(mine._id) : null });
});
const table = run(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const t = await chemmy.load(req.params.id);
  if (!t) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  return ok(res, chemmy.viewFor(t, req.user.userId));
});
const view = (t, req) => chemmy.viewFor(t, req.user.userId);
const sit = run(async (req, res) => ok(res, view(await chemmy.sit(req.user.userId, req.params.id), req)));
const leave = run(async (req, res) => ok(res, view(await chemmy.leave(req.user.userId, req.params.id), req)));
const move = run(async (req, res) => ok(res, view(await chemmy.move(req.user.userId, req.params.id, req.body ?? {}), req)));
const history = run(async (req, res) => {
  const rows = await chemmy.history(req.user.userId, 30);
  ok(res, rows.map((s) => ({ id: String(s._id), table_name: s.table_name, coup_no: s.coup_no, role: s.role, banco: s.banco, amount: s.amount, covered: s.covered, payout: s.payout, net: s.status === "refunded" ? 0 : r2(s.payout - (s.role === "banker" && s.covered != null ? s.covered : s.amount)), status: s.status, at: s.settled_at ?? s.createdAt })));
});

// ---- Admin ----
const FIELDS = ["name", "min_bank", "max_bank", "min_stake", "seat_count", "commission_pct", "turn_seconds", "enabled", "sort"];
const tableInput = (body, current = {}) => {
  const t = { ...current };
  for (const f of FIELDS) if (body?.[f] !== undefined) t[f] = body[f];
  t.name = String(t.name ?? "").trim();
  if (!t.name) return { error: "Name the table." };
  for (const f of FIELDS.filter((f) => !["name", "enabled"].includes(f))) t[f] = Number(t[f]);
  if (!(t.min_bank > 0 && t.max_bank >= t.min_bank)) return { error: "Bank: the maximum at least the minimum, above ₹0." };
  if (!(t.min_stake > 0 && t.min_stake <= t.min_bank)) return { error: "The smallest stake: above ₹0 and at most the smallest bank." };
  if (![2, 3, 4, 5, 6, 7].includes(t.seat_count)) return { error: "A table seats 2 to 7." };
  if (!(t.commission_pct >= 0 && t.commission_pct <= 10)) return { error: "Commission: 0% to 10%." };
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
    banker: t.banker,
    commission_total: t.commission_total ?? 0,
    coups_played: t.coups_played ?? 0,
    bank: t.coup && !t.coup.settled ? t.coup.bank : null,
    seats: (t.seats ?? []).map((s, i) => s && { seat: i, name: s.name, account: users.get(String(s.user))?.name ?? "", mobile: users.get(String(s.user))?.mobile ?? "", state: s.state, banker: i === t.banker && t.phase !== "idle" }),
  };
};
const adminTables = run(async (req, res) => {
  const list = await chemmy.tablesOf({ all: true });
  const [totals] = await ChemmyStake.aggregate([{ $match: { status: { $in: ["won", "lost", "push"] } } }, { $group: { _id: null, staked: { $sum: { $cond: [{ $eq: ["$role", "punter"] }, "$amount", 0] } }, paid: { $sum: "$payout" } } }]);
  ok(res, await Promise.all(list.map(adminRow)), {
    summary: {
      commission: r2(list.reduce((s, t) => s + (t.commission_total ?? 0), 0)),
      coups: list.reduce((s, t) => s + (t.coups_played ?? 0), 0),
      seated: list.reduce((s, t) => s + (t.seats ?? []).filter(Boolean).length, 0),
      punted: r2(totals?.staked ?? 0),
      on_table: r2((await ChemmyStake.aggregate([{ $match: { status: "active" } }, { $group: { _id: null, sum: { $sum: "$amount" } } }]))[0]?.sum ?? 0),
    },
  });
});
const adminCreate = run(async (req, res) => {
  const { table: t, error } = tableInput(req.body, { commission_pct: 5, turn_seconds: 15, sort: 50, enabled: true });
  if (error) return bad(res, error);
  const created = await ChemmyTable.create({ ...t, seats: Array(t.seat_count).fill(null) });
  return ok(res, await adminRow(created.toObject()));
});
const adminUpdate = run(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const cur = await ChemmyTable.findById(req.params.id).lean();
  if (!cur) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const { table: t, error } = tableInput(req.body, cur);
  if (error) return bad(res, error);
  if (t.seat_count !== cur.seat_count && (cur.seats ?? []).some(Boolean)) return bad(res, "Change the seats when the table is empty.");
  const set = { ...t, ...(t.seat_count !== cur.seat_count ? { seats: Array(t.seat_count).fill(null) } : {}) };
  const { table: saved } = await chemmy.update(cur._id, () => ({ set }));
  return ok(res, await adminRow(saved));
});
const adminLog = run(async (req, res) => {
  if (!isId(req.params.id)) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  const t = await ChemmyTable.findById(req.params.id).select("name log").lean();
  if (!t) return bad(res, "Table not found.", "NOT_FOUND", StatusCodes.NOT_FOUND);
  return ok(res, { name: t.name, log: t.log.slice(-150) });
});
const adminStakes = run(async (req, res) => {
  const filter = req.query.status === "active" ? { status: "active" } : {};
  const rows = await ChemmyStake.find(filter).sort({ createdAt: -1 }).limit(Math.min(300, Number(req.query.limit) || 150)).populate("user", "name mobile").lean();
  ok(res, rows.map((s) => ({ id: String(s._id), player: s.user?.name ?? "", mobile: s.user?.mobile ?? "", table_name: s.table_name, coup_no: s.coup_no, role: s.role, banco: s.banco, amount: s.amount, covered: s.covered, payout: s.payout, commission: s.commission, status: s.status, at: s.createdAt })));
});

module.exports = { tables, table, sit, leave, move, history, adminTables, adminCreate, adminUpdate, adminLog, adminStakes, tableInput };
