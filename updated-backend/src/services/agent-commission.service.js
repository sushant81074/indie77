const config = require("../config/env");
const Admin = require("../models/admin.model");
const CommissionInvoice = require("../models/commission-invoice.model");
const SiteSetting = require("../models/site-setting.model");
const User = require("../models/user.model");
const WalletTransaction = require("../models/wallet-transaction.model");
const WithdrawRequest = require("../models/withdraw-request.model");
const { within, blank, add, finish, GAME_TYPES, DEPOSIT } = require("./platform-report.service");
const { round2 } = require("./wallet.service");

// Commissions: who brought which players, what those players deposited and lost, and each
// party's share of that house profit (GGR: stakes less refunds, winnings and voids, measured
// from the wallet ledger exactly as the provider's billing does, platform-report.service.js).
//
// The split, each a percentage of the one above it:
//
//   house profit of a player ─┬─ provider (super admin): 100 − panel share   (the deal, e.g. 70%)
//                             └─ panel (client):        panel share           (e.g. 30%)
//                                 └─ manager's pot:     manager.share_pct of the panel's part
//                                     ├─ agent:         agent.share_pct of the manager's pot
//                                     └─ manager keeps  the rest of the pot
//
// A player counts under their agent (User.agent), and through the agent under the agent's
// manager; a player a manager added without an agent counts under that manager directly. An
// agent with no manager takes agent.share_pct of the panel's part. Everyone else's players
// (signed up alone, added by owners or admins) are the panel's own.
//
// Periods: weekly (Monday–Sunday), fortnightly (1st–15th, 16th–end) and monthly, in the report
// timezone. Closing a period freezes an invoice per party; a loss (negative profit) is carried
// into that party's next invoice instead of being owed back.

const CYCLES = ["weekly", "fortnightly", "monthly"];
const SETTINGS_KEY = "commission";
const DEFAULTS = { panel_share: 30, cycle: "weekly" };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

class Invalid extends Error {}

// ---- Settings ----

const settings = async () => {
  const row = await SiteSetting.findOne({ key: SETTINGS_KEY }).lean();
  return { ...DEFAULTS, ...(row?.value ?? {}), updated_at: row?.updatedAt ?? null };
};

const pct = (value, label) => {
  const n = Number(value);
  if (value === "" || value === null || !Number.isFinite(n) || n < 0 || n > 100) throw new Invalid(`${label} must be a percentage from 0 to 100.`);
  return round2(n);
};

const saveSettings = async (body = {}, by) => {
  const current = await settings();
  const next = { panel_share: current.panel_share, cycle: current.cycle };
  if (body.panel_share !== undefined) next.panel_share = pct(body.panel_share, "The panel's share");
  if (body.cycle !== undefined) {
    if (!CYCLES.includes(body.cycle)) throw new Invalid(`The payout period must be one of: ${CYCLES.join(", ")}.`);
    next.cycle = body.cycle;
  }
  await SiteSetting.findOneAndUpdate({ key: SETTINGS_KEY }, { key: SETTINGS_KEY, value: next, by: by ? String(by) : null }, { upsert: true });
  return settings();
};

// ---- Days and periods ----

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: config.reportTimezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const lastOfMonth = (day) => {
  const [y, m] = day.split("-").map(Number);
  return `${day.slice(0, 8)}${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
};

/** The period of `cycle` that `day` falls in: { cycle, from, to }. */
const periodOf = (cycle, day) => {
  if (cycle === "weekly") {
    const weekday = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
    const from = addDays(day, -((weekday + 6) % 7));
    return { cycle, from, to: addDays(from, 6) };
  }
  if (cycle === "fortnightly") {
    const date = Number(day.slice(8));
    return date <= 15 ? { cycle, from: `${day.slice(0, 8)}01`, to: `${day.slice(0, 8)}15` } : { cycle, from: `${day.slice(0, 8)}16`, to: lastOfMonth(day) };
  }
  return { cycle, from: `${day.slice(0, 8)}01`, to: lastOfMonth(day) };
};

/** The latest `count` periods of `cycle`, newest first (the current, unfinished one included). */
const recentPeriods = (cycle, count = 12) => {
  const out = [];
  let day = today();
  for (let i = 0; i < count; i++) {
    const period = periodOf(cycle, day);
    out.push({ ...period, ended: period.to < today() });
    day = addDays(period.from, -1);
  }
  return out;
};

const checkRange = (from, to) => {
  if (!DAY.test(String(from ?? "")) || !DAY.test(String(to ?? "")) || isNaN(Date.parse(from)) || isNaN(Date.parse(to)) || from > to) throw new Invalid("Give from and to as days (YYYY-MM-DD), from not after to.");
  if (Date.parse(to) - Date.parse(from) > 400 * DAY_MS) throw new Invalid("At most 400 days at a time.");
};

// ---- Who belongs to whom ----

/** An agent's manager: set explicitly, or (older agents) the manager who added it. */
const managerOf = (agent, byId) => {
  if (agent.manager) return String(agent.manager);
  const creator = agent.created_by && byId.get(String(agent.created_by));
  return creator?.role === "manager" ? String(creator._id) : null;
};

const team = async () => {
  const admins = await Admin.find({ is_platform: { $ne: true } }).select("name email role share_pct manager created_by delete_status agent_code").lean();
  const byId = new Map(admins.map((a) => [String(a._id), a]));
  const managers = admins.filter((a) => a.role === "manager");
  const agents = admins.filter((a) => a.role === "agent").map((a) => ({ ...a, managerId: managerOf(a, byId) }));
  return { byId, managers, agents };
};

/** Where a player counts: { agent, manager } (ids or null). */
const placeOf = (user, byId, agentManager) => {
  if (user.agent && agentManager.has(String(user.agent))) return { agent: String(user.agent), manager: agentManager.get(String(user.agent)) };
  const adder = user.added_by && byId.get(String(user.added_by));
  if (adder?.role === "manager") return { agent: null, manager: String(adder._id) };
  return { agent: null, manager: null };
};

// ---- The statement ----

const figuresBlank = () => ({ players: 0, new_players: 0, depositors: 0, ...blank() });
const publicFigures = (row) => {
  const done = finish(row);
  return {
    players: row.players,
    new_players: row.new_players,
    depositors: row.depositors,
    deposits: done.deposits,
    deposit_count: done.deposit_count,
    withdrawals: done.withdrawals,
    withdrawal_count: done.withdrawal_count,
    net_deposits: round2(done.deposits - done.withdrawals),
    turnover: done.turnover,
    wins: done.wins,
    ggr: done.ggr,
  };
};
const sumInto = (target, row) => {
  for (const key of Object.keys(target)) if (typeof row[key] === "number") target[key] += row[key];
};

/**
 * Every party's figures and share for `from`..`to` (days, inclusive):
 * { from, to, panel_share, panel: {...}, managers: [...], agents: [...] }.
 */
const statement = async ({ from, to }) => {
  checkRange(from, to);
  const [{ panel_share: panelShare }, { byId, managers, agents }] = await Promise.all([settings(), team()]);
  const agentManager = new Map(agents.map((a) => [String(a._id), a.managerId]));

  const [ledger, withdrawals, users] = await Promise.all([
    WalletTransaction.aggregate([
      { $match: { transaction_type: { $in: [...GAME_TYPES, ...DEPOSIT] } } },
      ...within("createdAt", from, to),
      { $group: { _id: { user: "$user_id", type: "$transaction_type", way: "$amount_type" }, amount: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]),
    WithdrawRequest.aggregate([{ $match: { status: "approved" } }, ...within("updatedAt", from, to), { $group: { _id: "$user_id", amount: { $sum: { $ifNull: ["$sension_amount", "$amount"] } }, count: { $sum: 1 } } }]),
    User.find({ role: "user", isVerified: true, $or: [{ agent: { $ne: null } }, { added_by: { $ne: null } }] }).select("agent added_by createdAt").lean(),
  ]);

  // Per player.
  const perUser = new Map();
  const rowOf = (id) => perUser.get(id) ?? perUser.set(id, { ...blank(), deposited: false }).get(id);
  for (const { _id, amount, count } of ledger) {
    if (!_id.user) continue;
    const row = rowOf(String(_id.user));
    add(row, _id.type, _id.way, amount, count);
    if (DEPOSIT.includes(_id.type) && _id.way === "cr") row.deposited = true;
  }
  for (const { _id, amount, count } of withdrawals) {
    if (!_id) continue;
    const row = rowOf(String(_id));
    row.withdrawals += amount;
    row.withdrawal_count += count;
  }

  // Per party (agents, managers, the whole panel).
  const agentRows = new Map(agents.map((a) => [String(a._id), figuresBlank()]));
  const managerRows = new Map(managers.map((m) => [String(m._id), figuresBlank()]));
  const managerDirect = new Map(managers.map((m) => [String(m._id), figuresBlank()]));
  const panel = figuresBlank();
  const startOfRange = Date.parse(`${from}T00:00:00Z`) - DAY_MS;
  const fromDay = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: config.reportTimezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const placed = new Set();
  for (const user of users) {
    const id = String(user._id);
    const where = placeOf(user, byId, agentManager);
    if (!where.agent && !where.manager) continue;
    placed.add(id);
    const row = { ...figuresBlank(), ...(perUser.get(id) ?? {}) };
    row.players = 1;
    const joined = user.createdAt && user.createdAt.getTime() >= startOfRange ? fromDay(user.createdAt) : null;
    row.new_players = joined && joined >= from && joined <= to ? 1 : 0;
    row.depositors = row.deposited ? 1 : 0;
    if (where.agent) sumInto(agentRows.get(where.agent), row);
    else sumInto(managerDirect.get(where.manager), row);
    if (where.manager) sumInto(managerRows.get(where.manager), row);
  }
  // The whole panel: every player with activity, placed or not (players counted from the ledger).
  for (const row of perUser.values()) sumInto(panel, { ...row, players: 0, new_players: 0, depositors: row.deposited ? 1 : 0 });
  const [allPlayers, newPlayers] = await Promise.all([
    User.countDocuments({ role: "user", isVerified: true }),
    User.aggregate([{ $match: { role: "user", isVerified: true } }, ...within("createdAt", from, to), { $count: "n" }]),
  ]);
  panel.players = allPlayers;
  panel.new_players = newPlayers[0]?.n ?? 0;

  // Shares.
  const panelPart = (ggr) => (ggr * panelShare) / 100;
  const managerPct = new Map(managers.map((m) => [String(m._id), Number(m.share_pct) || 0]));
  const agentOut = agents.map((a) => {
    const figures = publicFigures(agentRows.get(String(a._id)));
    const mPct = a.managerId ? managerPct.get(a.managerId) ?? 0 : 100;
    // The pot the agent's percentage applies to: its manager's pot from these players (the
    // panel's part when it has no manager).
    const base = (panelPart(figures.ggr) * mPct) / 100;
    const share = Number(a.share_pct) || 0;
    return {
      id: String(a._id),
      name: a.name,
      email: a.email,
      agent_code: a.agent_code ?? null,
      disabled: Boolean(a.delete_status),
      manager: a.managerId,
      manager_name: a.managerId ? byId.get(a.managerId)?.name ?? null : null,
      share_pct: a.share_pct ?? null,
      figures,
      base: round2(base),
      amount: round2((base * share) / 100),
    };
  });
  const managerOut = managers.map((m) => {
    const id = String(m._id);
    const figures = publicFigures(managerRows.get(id));
    const pot = (panelPart(figures.ggr) * (Number(m.share_pct) || 0)) / 100;
    const mine = agentOut.filter((a) => a.manager === id);
    const toAgents = mine.reduce((sum, a) => sum + a.amount, 0);
    return {
      id,
      name: m.name,
      email: m.email,
      disabled: Boolean(m.delete_status),
      share_pct: m.share_pct ?? null,
      agents: mine.length,
      figures,
      direct: publicFigures(managerDirect.get(id)),
      pot: round2(pot),
      to_agents: round2(toAgents),
      amount: round2(pot - toAgents),
    };
  });
  const panelFigures = publicFigures(panel);
  const panelGross = panelPart(panelFigures.ggr);
  const paidOut = managerOut.reduce((sum, m) => sum + m.pot, 0) + agentOut.filter((a) => !a.manager).reduce((sum, a) => sum + a.amount, 0);
  return {
    from,
    to,
    timezone: config.reportTimezone,
    currency: "INR",
    panel_share: panelShare,
    panel: {
      figures: panelFigures,
      provider_share_pct: round2(100 - panelShare),
      provider_amount: round2(panelFigures.ggr - panelGross),
      gross: round2(panelGross),
      to_managers_and_agents: round2(paidOut),
      amount: round2(panelGross - paidOut),
      // Players with no manager or agent (signed up alone, or added by owners and admins).
      unplaced_players: Math.max(0, panelFigures.players - placed.size),
    },
    managers: managerOut,
    agents: agentOut,
  };
};

/** The statement narrowed to what `viewer` ({ id, role }) may see: a manager, itself and its agents; an agent, itself. */
const scoped = (data, viewer) => {
  if (!viewer || ["owner", "admin", "finance", "viewer", "support"].includes(viewer.role)) return data;
  if (viewer.role === "manager") {
    return { ...data, panel: null, managers: data.managers.filter((m) => m.id === viewer.id), agents: data.agents.filter((a) => a.manager === viewer.id) };
  }
  if (viewer.role === "agent") return { ...data, panel: null, managers: [], agents: data.agents.filter((a) => a.id === viewer.id) };
  return { ...data, panel: null, managers: [], agents: [] };
};

// ---- Closing periods: invoices ----

const invoiceNumber = (cycle, from, kind, index) => `C${cycle[0].toUpperCase()}-${from.replace(/-/g, "")}-${kind[0].toUpperCase()}${String(index).padStart(3, "0")}`;

/** The last loss carried out of `party`'s invoices before `from` (0 if none). */
const carriedFor = async (kind, party, from) => {
  const last = await CommissionInvoice.findOne({ kind, party: party ?? null, to: { $lt: from } }).sort({ to: -1 }).select("carried_out").lean();
  return Number(last?.carried_out) || 0;
};

/**
 * Closes the period of `cycle` starting `from` (it must have ended): an invoice per manager and
 * agent with players or a carried loss, and one for the panel. Refuses a period that overlaps one
 * already closed (so no day is paid twice, whatever the cycle).
 */
const closePeriod = async ({ cycle, from }, by) => {
  if (!CYCLES.includes(cycle)) throw new Invalid(`The period must be one of: ${CYCLES.join(", ")}.`);
  if (!DAY.test(String(from ?? ""))) throw new Invalid("Give the period's first day (YYYY-MM-DD).");
  const period = periodOf(cycle, from);
  if (period.from !== from) throw new Invalid(`A ${cycle} period starts on ${period.from}, not ${from}.`);
  if (period.to >= today()) throw new Invalid("This period hasn't ended yet: close it after its last day.");
  if (await CommissionInvoice.exists({ from: { $lte: period.to }, to: { $gte: period.from } })) throw new Invalid("Some of these days are already in a closed period.");

  const data = await statement(period);
  const docs = [];
  const make = async (kind, party, name, manager, figures, shares, amount) => {
    const carriedIn = await carriedFor(kind, party, period.from);
    const total = round2(amount + carriedIn);
    docs.push({
      number: invoiceNumber(cycle, period.from, kind, docs.length + 1),
      cycle,
      from: period.from,
      to: period.to,
      kind,
      party,
      name,
      manager,
      figures,
      shares,
      amount: round2(amount),
      carried_in: carriedIn,
      payable: Math.max(0, total),
      carried_out: Math.min(0, total),
      status: total > 0 ? "unpaid" : "nothing_due",
      closed_by: by ?? null,
    });
  };
  await make("panel", null, "Panel", null, data.panel.figures, { panel_share: data.panel_share, provider_share_pct: data.panel.provider_share_pct, provider_amount: data.panel.provider_amount, gross: data.panel.gross, to_managers_and_agents: data.panel.to_managers_and_agents }, data.panel.amount);
  for (const m of data.managers) {
    if (!m.figures.players && !(await carriedFor("manager", m.id, period.from))) continue;
    await make("manager", m.id, m.name, null, m.figures, { share_pct: m.share_pct ?? 0, panel_share: data.panel_share, pot: m.pot, to_agents: m.to_agents }, m.amount);
  }
  for (const a of data.agents) {
    if (!a.figures.players && !(await carriedFor("agent", a.id, period.from))) continue;
    await make("agent", a.id, a.name, a.manager, a.figures, { share_pct: a.share_pct ?? 0, base: a.base, manager_name: a.manager_name }, a.amount);
  }
  await CommissionInvoice.insertMany(docs);
  return { period, invoices: docs.length };
};

/** Undoes closing a period, while none of its invoices is paid. */
const reopenPeriod = async ({ from, to }) => {
  if (!DAY.test(String(from ?? "")) || !DAY.test(String(to ?? ""))) throw new Invalid("Give the period's first and last day.");
  const filter = { from, to };
  if (!(await CommissionInvoice.exists(filter))) throw new Invalid("That period isn't closed.");
  if (await CommissionInvoice.exists({ ...filter, status: "paid" })) throw new Invalid("Some invoices of this period are paid: mark them unpaid first.");
  if (await CommissionInvoice.exists({ from: { $gt: to } })) throw new Invalid("A later period is closed too: reopen that one first (losses carry forward).");
  const { deletedCount } = await CommissionInvoice.deleteMany(filter);
  return { removed: deletedCount };
};

/** Invoices `viewer` may see, newest first; `filter`: { from?, to?, kind?, party?, status? }. */
const invoices = async (filter = {}, viewer) => {
  const query = {};
  if (filter.from) query.to = { $gte: filter.from };
  if (filter.to) query.from = { $lte: filter.to };
  if (["panel", "manager", "agent"].includes(filter.kind)) query.kind = filter.kind;
  if (["unpaid", "paid", "nothing_due"].includes(filter.status)) query.status = filter.status;
  if (filter.party && /^[a-f\d]{24}$/i.test(filter.party)) query.party = filter.party;
  if (viewer?.role === "manager") query.$or = [{ kind: "manager", party: viewer.id }, { kind: "agent", manager: viewer.id }];
  else if (viewer?.role === "agent") Object.assign(query, { kind: "agent", party: viewer.id });
  return CommissionInvoice.find(query).sort({ from: -1, kind: 1, name: 1 }).limit(500).lean();
};

const visible = (invoice, viewer) => {
  if (!viewer || ["owner", "admin", "finance", "viewer", "support"].includes(viewer.role)) return true;
  if (viewer.role === "manager") return (invoice.kind === "manager" && String(invoice.party) === viewer.id) || (invoice.kind === "agent" && String(invoice.manager) === viewer.id);
  if (viewer.role === "agent") return invoice.kind === "agent" && String(invoice.party) === viewer.id;
  return false;
};

const invoice = async (id, viewer) => {
  if (!/^[a-f\d]{24}$/i.test(String(id))) return null;
  const row = await CommissionInvoice.findById(id).lean();
  return row && visible(row, viewer) ? row : null;
};

/** Marks an invoice paid ({ paid: true, note? }) or unpaid again. */
const setPaid = async (id, { paid, note } = {}, by) => {
  const row = await CommissionInvoice.findById(id);
  if (!row) return null;
  if (row.status === "nothing_due") throw new Invalid("Nothing is due on this invoice.");
  row.status = paid ? "paid" : "unpaid";
  row.paid_at = paid ? new Date() : null;
  row.paid_by = paid ? by ?? null : null;
  if (note !== undefined) row.note = String(note ?? "").trim().slice(0, 300);
  await row.save();
  return row.toObject();
};

module.exports = { CYCLES, Invalid, settings, saveSettings, periodOf, recentPeriods, statement, scoped, closePeriod, reopenPeriod, invoices, invoice, setPaid, managerOf, today };
