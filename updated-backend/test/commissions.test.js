// Commissions of managers and agents (services/agent-commission.service.js, /admin/commissions,
// /admin/team, /admin/agent/commissions): who added which players, their deposits and house
// profit, the split (provider → panel → manager's pot → agent, manager keeps the rest),
// closing a period into invoices, losses carried forward, and who may see and set what.
const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");

const { startApp } = require("./helpers");

let app;
before(async () => {
  app = await startApp();
});
after(async () => app.stop());

const adminWithRole = async (role, extra = {}) => {
  const admin = await app.model("admin.model").create({ name: `${role} ${Math.random().toString(36).slice(2, 6)}`, email: `${role}${Date.now()}${Math.random()}@test.local`, password: "x", status: true, role, ...extra });
  return { id: String(admin._id), token: await app.signIn(admin, "admin") };
};
const DAY_MS = 86400000;
const tx = (user, type, way, amount, at) =>
  app.model("wallet-transaction.model").create({ user_id: user, transaction_type: type, amount_type: way, amount, balance_before: 0, balance_after: 0, createdAt: at, updatedAt: at });
const ok = (res) => {
  assert.ok(res.status === 200 || res.status === 201, JSON.stringify(res.body));
  return res.body.data;
};

test("shares of house profit: panel 30%, manager 30% of that, agent 75% of the manager's; invoices with losses carried forward", async () => {
  const owner = await adminWithRole("owner");
  const finance = await adminWithRole("finance");
  ok(await app.api("PUT", "/admin/commissions/settings", { token: owner.token, body: { panel_share: 30, cycle: "weekly" } }));
  assert.equal((await app.api("PUT", "/admin/commissions/settings", { token: finance.token, body: { panel_share: 50 } })).status, 403, "finance can't change the deal");

  // The owner adds a manager with its share; the manager adds its agent and sets the agent's share.
  const managerRow = (await app.api("POST", "/admin/team", { token: owner.token, body: { name: "Mona Manager", email: `mona${Date.now()}@test.local`, password: "password1", role: "manager", share_pct: 30 } })).body.data;
  assert.equal(managerRow.share_pct, 30);
  const manager = { id: managerRow.id, token: await app.signIn(await app.model("admin.model").findById(managerRow.id), "admin") };
  const agentRow = (await app.api("POST", "/admin/team", { token: manager.token, body: { name: "Arun Agent", email: `arun${Date.now()}@test.local`, password: "password1", role: "agent" } })).body.data;
  assert.equal(agentRow.manager, manager.id, "a manager's new agent is its own");
  assert.equal((await app.api("PATCH", `/admin/team/${manager.id}`, { token: manager.token, body: { share_pct: 90 } })).status, 403, "a manager can't set its own share");
  assert.equal((await app.api("PATCH", `/admin/team/${agentRow.id}`, { token: manager.token, body: { share_pct: 150 } })).status, 400);
  assert.equal(ok(await app.api("PATCH", `/admin/team/${agentRow.id}`, { token: manager.token, body: { share_pct: 75 } })).share_pct, 75);
  const agent = { id: agentRow.id, token: await app.signIn(await app.model("admin.model").findById(agentRow.id), "admin") };

  // Another manager's agent: the first manager can't see or change it.
  const other = await adminWithRole("manager", { share_pct: 10 });
  const otherAgent = await adminWithRole("agent", { manager: other.id, share_pct: 50 });
  assert.equal((await app.api("PATCH", `/admin/team/${otherAgent.id}`, { token: manager.token, body: { share_pct: 60 } })).status, 403);
  const team = ok(await app.api("GET", "/admin/team", { token: manager.token })).admins;
  assert.deepEqual(team.filter((a) => a.role === "agent").map((a) => a.id), [agent.id], "a manager sees only its own agents");

  // Players: one the agent adds, one the manager adds itself, one who signs up alone.
  const viaAgent = ok(await app.api("POST", "/admin/agent/players", { token: agent.token, body: { mobile: "9876500001", password: "password1" } }));
  const direct = ok(await app.api("POST", "/admin/players", { token: manager.token, body: { mobile: "9876500002", password: "password1" } }));
  const { user: alone } = await app.makeUser(0);
  const users = app.model("user.model");
  assert.equal(String((await users.findById(direct._id)).added_by), manager.id, "who added the player is kept");
  assert.equal(String((await users.findById(viaAgent.id)).added_by), agent.id);
  assert.equal((await app.api("POST", "/admin/players", { token: manager.token, body: { mobile: "9876500003", password: "password1", agent: otherAgent.id } })).status, 400, "only its own agents");

  // The manager's player list has only its two.
  const mine = (await app.api("GET", "/admin/fetch-user-list?limit=50", { token: manager.token })).body.data;
  assert.deepEqual(mine.map((u) => String(u._id)).sort(), [String(viaAgent.id), String(direct._id)].sort());
  assert.equal(mine.find((u) => String(u._id) === String(direct._id)).added_by.name, "Mona Manager", "the list says who added each player");
  assert.equal((await app.api("PUT", `/admin/players/${alone._id}/agent`, { token: manager.token, body: { agent: agent.id } })).status, 404, "not another's player");

  // Last week: the agent's player deposits 1000 and loses 1000; the manager's own player stakes
  // 500 and wins 100 (profit 400); the lone player loses 200.
  const lastWeekDay = new Date(Date.now() - 14 * DAY_MS);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(lastWeekDay);
  const { periodOf } = require("../src/services/agent-commission.service");
  const week = periodOf("weekly", day);
  const at = new Date(`${week.from}T12:00:00+05:30`);
  await tx(viaAgent.id, "fund_request", "cr", 1000, at);
  await tx(viaAgent.id, "bet_amount", "dr", 1000, at);
  await tx(direct._id, "bet_amount", "dr", 500, at);
  await tx(direct._id, "winning_amount", "cr", 100, at);
  await tx(alone._id, "bet_amount", "dr", 200, at);

  const all = ok(await app.api("GET", `/admin/commissions/statement?from=${week.from}&to=${week.to}`, { token: owner.token }));
  const a = all.agents.find((x) => x.id === agent.id);
  const m = all.managers.find((x) => x.id === manager.id);
  assert.deepEqual([a.figures.players, a.figures.depositors, a.figures.deposits, a.figures.ggr], [1, 1, 1000, 1000]);
  assert.equal(a.base, 90, "the manager's pot from the agent's players: 1000 × 30% × 30%");
  assert.equal(a.amount, 67.5, "the agent's 75% of it");
  assert.deepEqual([m.figures.players, m.figures.ggr, m.pot, m.to_agents, m.amount], [2, 1400, 126, 67.5, 58.5]);
  assert.equal(all.panel.figures.ggr, 1600);
  assert.equal(all.panel.provider_amount, 1120, "the provider's 70%");
  assert.equal(all.panel.gross, 480);
  assert.equal(all.panel.amount, 354, "the panel keeps 480 − 126");

  // A manager sees itself and its agents, not the panel; an agent only itself.
  const seen = ok(await app.api("GET", `/admin/commissions/statement?from=${week.from}&to=${week.to}`, { token: manager.token }));
  assert.equal(seen.panel, null);
  assert.deepEqual(seen.managers.map((x) => x.id), [manager.id]);
  assert.deepEqual(seen.agents.map((x) => x.id), [agent.id]);
  assert.equal((await app.api("GET", `/admin/commissions/statement?from=${week.from}&to=${week.to}`, { token: agent.token })).status, 403, "agents use their own page");

  // Closing: only after the period ends, once, by owners, admins or finance.
  assert.equal((await app.api("POST", "/admin/commissions/close", { token: manager.token, body: { cycle: "weekly", from: week.from } })).status, 403);
  const thisWeek = periodOf("weekly", new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()));
  assert.equal((await app.api("POST", "/admin/commissions/close", { token: finance.token, body: { cycle: "weekly", from: thisWeek.from } })).status, 400, "not ended yet");
  ok(await app.api("POST", "/admin/commissions/close", { token: finance.token, body: { cycle: "weekly", from: week.from } }));
  assert.equal((await app.api("POST", "/admin/commissions/close", { token: finance.token, body: { cycle: "monthly", from: `${week.from.slice(0, 8)}01` } })).status, 400, "no day is closed twice");

  const invoices = ok(await app.api("GET", "/admin/commissions/invoices", { token: owner.token }));
  const agentInvoice = invoices.find((i) => i.kind === "agent" && String(i.party) === agent.id);
  assert.deepEqual([agentInvoice.amount, agentInvoice.payable, agentInvoice.status], [67.5, 67.5, "unpaid"]);
  assert.equal(invoices.find((i) => i.kind === "panel").amount, 354);

  // The agent sees its own invoice; marking it paid is for finance.
  const own = ok(await app.api("GET", "/admin/agent/commissions", { token: agent.token }));
  assert.deepEqual(own.invoices.map((i) => i.number), [agentInvoice.number]);
  assert.equal((await app.api("PATCH", `/admin/commissions/invoices/${agentInvoice._id}`, { token: manager.token, body: { paid: true } })).status, 403);
  assert.equal(ok(await app.api("PATCH", `/admin/commissions/invoices/${agentInvoice._id}`, { token: finance.token, body: { paid: true, note: "UPI ref 123" } })).status, "paid");
  assert.equal((await app.api("POST", "/admin/commissions/reopen", { token: finance.token, body: { from: week.from, to: week.to } })).status, 400, "a paid period stays closed");

  // The week after: the agent's player wins 400 more than staked: nothing due, the loss carries.
  const next = periodOf("weekly", new Date(Date.parse(`${week.to}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10));
  assert.ok(next.to < thisWeek.from, "the test's second week has ended");
  {
    const later = new Date(`${next.from}T12:00:00+05:30`);
    await tx(viaAgent.id, "bet_amount", "dr", 100, later);
    await tx(viaAgent.id, "winning_amount", "cr", 500, later);
    ok(await app.api("POST", "/admin/commissions/close", { token: owner.token, body: { cycle: "weekly", from: next.from } }));
    const loss = ok(await app.api("GET", `/admin/commissions/invoices?party=${agent.id}&from=${next.from}`, { token: owner.token })).find((i) => i.from === next.from);
    assert.equal(loss.amount, -27, "−400 × 30% × 30% × 75%");
    assert.deepEqual([loss.payable, loss.carried_out, loss.status], [0, -27, "nothing_due"]);
  }
});
