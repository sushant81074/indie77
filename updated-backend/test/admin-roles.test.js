// A panel's own admins have roles (core/admin-roles.js): owner, admin,
// manager, agent, finance, support, viewer. Checked on every admin request; owners manage the team.
const assert = require("node:assert/strict");
const { after, before, describe, test } = require("node:test");

const { startApp } = require("./helpers");

let app;
before(async () => {
  app = await startApp();
});
after(async () => app.stop());

const adminWithRole = async (role) => {
  const admin = await app.model("admin.model").create({ name: role, email: `${role}${Date.now()}${Math.random()}@test.local`, password: "x", status: true, role });
  return { id: String(admin._id), token: await app.signIn(admin, "admin") };
};

describe("admin roles", () => {
  test("each role may do its own part and read everything", async () => {
    const { user } = await app.makeUser(100);
    const uid = String(user._id);
    const finance = await adminWithRole("finance");
    const support = await adminWithRole("support");
    const viewer = await adminWithRole("viewer");

    // Everyone reads.
    for (const a of [finance, support, viewer]) assert.equal((await app.api("GET", "/admin/fetch-user-list", { token: a.token })).status, 200);
    // Money: finance yes, support and viewer no.
    const credit = (a) => app.api("POST", "/admin/update-user-balance", { token: a.token, body: { userId: uid, amount: 10, type: "credit" } });
    assert.notEqual((await credit(finance)).status, 403);
    for (const a of [support, viewer]) {
      const r = await credit(a);
      assert.equal(r.status, 403);
      assert.equal(r.body.code, "ROLE_FORBIDDEN");
    }
    // Players: support yes, finance no.
    assert.notEqual((await app.api("POST", `/admin/players/${uid}/ban`, { token: support.token, body: { reason: "test", days: 1 } })).status, 403);
    assert.equal((await app.api("POST", `/admin/players/${uid}/unban`, { token: finance.token, body: {} })).status, 403);
    // Games and switches: the owner's.
    for (const a of [finance, support, viewer]) assert.equal((await app.api("PUT", "/game-switch/admin/jetx", { token: a.token, body: { on: false } })).status, 403);
    // Everyone signs out / changes their own password.
    assert.notEqual((await app.api("PUT", "/admin/change-password", { token: viewer.token, body: { oldPassword: "x", newPassword: "y" } })).status, 403);
    // The team is the owner's, reading included.
    assert.equal((await app.api("GET", "/admin/team", { token: finance.token })).status, 403);
    const me = await app.api("GET", "/admin/me", { token: viewer.token });
    assert.equal(me.body.data.role, "viewer");
    assert.equal(me.body.data.read_only, true);
  });

  test("owners manage the team; the panel always keeps an owner", async () => {
    const owner = await adminWithRole("owner");
    const made = await app.api("POST", "/admin/team", { token: owner.token, body: { name: "Asha", email: "asha@client.test", password: "long-enough-1", role: "support" } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    assert.equal((await app.api("POST", "/admin/team", { token: owner.token, body: { name: "Asha", email: "asha@client.test", password: "long-enough-1", role: "support" } })).status, 409);
    assert.equal((await app.api("POST", "/admin/team", { token: owner.token, body: { name: "B", email: "b@client.test", password: "long-enough-1", role: "god" } })).status, 400);
    const list = await app.api("GET", "/admin/team", { token: owner.token });
    assert.ok(list.body.data.admins.some((a) => a.email === "asha@client.test" && a.role === "support"));

    const id = made.body.data.id;
    assert.equal((await app.api("PATCH", `/admin/team/${id}`, { token: owner.token, body: { role: "finance" } })).body.data.role, "finance");
    assert.equal((await app.api("PATCH", `/admin/team/${owner.id}`, { token: owner.token, body: { role: "viewer" } })).status, 403, "not your own role");
    assert.equal((await app.api("PATCH", `/admin/team/${owner.id}`, { token: owner.token, body: { disabled: true } })).status, 403, "not yourself");

    // With every other owner disabled, the last one can't be demoted (by the provider either).
    await app.model("admin.model").updateMany({ _id: { $ne: owner.id }, $or: [{ role: "owner" }, { role: { $exists: false } }] }, { $set: { delete_status: true } });
    const second = await app.api("POST", "/admin/team", { token: owner.token, body: { name: "Co", email: "co@client.test", password: "long-enough-1", role: "owner" } });
    assert.equal((await app.api("PATCH", `/admin/team/${second.body.data.id}`, { token: owner.token, body: { role: "viewer" } })).status, 200, "another owner remains");
  });
  test("admins run everything but can't touch owners or other admins", async () => {
    const admin = await adminWithRole("admin");
    const owner = await adminWithRole("owner");
    assert.notEqual((await app.api("PUT", "/game-switch/admin/jetx", { token: admin.token, body: { on: true } })).status, 403, "games");
    const { user } = await app.makeUser(100);
    assert.notEqual((await app.api("POST", "/admin/update-user-balance", { token: admin.token, body: { userId: String(user._id), amount: 5, amountType: "cr" } })).status, 403, "money");
    const made = await app.api("POST", "/admin/team", { token: admin.token, body: { name: "Mona", email: `mona${Date.now()}@client.test`, password: "long-enough-1", role: "manager" } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    for (const role of ["owner", "admin"]) assert.equal((await app.api("POST", "/admin/team", { token: admin.token, body: { name: "X", email: `x${role}${Date.now()}@client.test`, password: "long-enough-1", role } })).status, 403, role);
    assert.equal((await app.api("PATCH", `/admin/team/${owner.id}`, { token: admin.token, body: { disabled: true } })).status, 403, "can't disable an owner");
    assert.equal((await app.api("PATCH", `/admin/team/${made.body.data.id}`, { token: admin.token, body: { role: "admin" } })).status, 403, "can't promote to admin");
    const list = await app.api("GET", "/admin/team", { token: admin.token });
    assert.ok(list.body.data.admins.every((a) => a.role !== "owner"), "owners hidden");
    assert.deepEqual(list.body.data.roles, ["manager", "agent", "finance", "support", "viewer"]);
    const me = (await app.api("GET", "/admin/me", { token: admin.token })).body.data;
    assert.equal(me.games, true);
    assert.equal(me.team, true);
  });

  test("managers approve money and handle players and agents, nothing more", async () => {
    const manager = await adminWithRole("manager");
    const { user } = await app.makeUser(100);
    const uid = String(user._id);
    assert.equal((await app.api("GET", "/admin/fetch-user-list", { token: manager.token })).status, 200);
    assert.notEqual((await app.api("PUT", "/admin/update-fund-request", { token: manager.token, body: {} })).status, 403, "settles deposits");
    assert.notEqual((await app.api("PUT", "/admin/update-withdraw-request", { token: manager.token, body: {} })).status, 403, "settles withdrawals");
    assert.notEqual((await app.api("POST", `/admin/players/${uid}/ban`, { token: manager.token, body: { reason: "test ban" } })).status, 403, "bans");
    for (const [method, path, body] of [
      ["POST", "/admin/update-user-balance", { userId: uid, amount: 5, amountType: "cr" }],
      ["PUT", "/admin/update-payment-setting", {}],
      ["POST", "/admin/bets/void", {}],
      ["PUT", "/game-switch/admin/jetx", { on: false }],
    ]) assert.equal((await app.api(method, path, { token: manager.token, body })).status, 403, path);
    // Agents only, on the team.
    const agent = await app.api("POST", "/admin/team", { token: manager.token, body: { name: "Agent A", email: `ag${Date.now()}@client.test`, password: "long-enough-1", role: "agent" } });
    assert.equal(agent.status, 201, JSON.stringify(agent.body));
    assert.match(agent.body.data.agent_code, /^AG[A-Z2-9]{6}$/);
    assert.equal((await app.api("POST", "/admin/team", { token: manager.token, body: { name: "F", email: `f${Date.now()}@client.test`, password: "long-enough-1", role: "finance" } })).status, 403);
    const team = await app.api("GET", "/admin/team", { token: manager.token });
    assert.ok(team.body.data.admins.every((a) => a.role === "agent" || a.id === manager.id));
    // Puts one of its own players (one it added) under its agent; not another's player.
    assert.equal((await app.api("PUT", `/admin/players/${uid}/agent`, { token: manager.token, body: { agent: agent.body.data.id } })).status, 404, "a player it didn't add isn't its own");
    await app.model("user.model").updateOne({ _id: uid }, { $set: { added_by: manager.id } });
    const put = await app.api("PUT", `/admin/players/${uid}/agent`, { token: manager.token, body: { agent: agent.body.data.id } });
    assert.equal(put.status, 200, JSON.stringify(put.body));
    const theirs = await app.api("GET", `/admin/fetch-user-list?agent=${agent.body.data.id}`, { token: manager.token });
    assert.equal(theirs.body.total, 1);
    assert.equal(theirs.body.data[0].agent.name, "Agent A");
    assert.equal((await app.api("PUT", `/admin/players/${uid}/agent`, { token: manager.token, body: { agent: manager.id } })).status, 400, "only an agent");
    // Finance can't assign agents.
    assert.equal((await app.api("PUT", `/admin/players/${uid}/agent`, { token: (await adminWithRole("finance")).token, body: { agent: null } })).status, 403);
  });

  test("agents see only their own players; managers add players for them", async () => {
    const owner = await adminWithRole("owner");
    const made = await app.api("POST", "/admin/team", { token: owner.token, body: { name: "Ravi", email: `ravi${Date.now()}@client.test`, password: "long-enough-1", role: "agent" } });
    const agentRow = await app.model("admin.model").findById(made.body.data.id);
    const agent = { id: String(agentRow._id), token: await app.signIn(agentRow, "admin") };
    const other = await app.makeUser(50);

    // Nothing outside the agent area, reads included; and the agent area is agents' only.
    for (const [method, path] of [["GET", "/admin/fetch-user-list"], ["GET", "/admin/fetch-dashboard-count"], ["GET", "/admin/team"], ["GET", "/admin/bets"], ["GET", `/admin/players/${other.user._id}/statement`]]) {
      const r = await app.api(method, path, { token: agent.token });
      assert.equal(r.status, 403, path);
    }
    assert.equal((await app.api("GET", "/admin/agent/players", { token: owner.token })).status, 403);
    const me = (await app.api("GET", "/admin/me", { token: agent.token })).body.data;
    assert.equal(me.agent, true);
    assert.equal(me.agent_code, agentRow.agent_code);

    // Agents add player IDs of their own (always theirs, whatever the request says)…
    const agentMobile = `6${String(Date.now()).slice(-9)}`;
    const own = await app.api("POST", "/admin/agent/players", { token: agent.token, body: { name: "Walk-in", mobile: agentMobile, password: "player-pass-1", agent: String(other.user._id) } });
    assert.equal(own.status, 201, JSON.stringify(own.body));
    assert.equal((await app.model("user.model").findById(own.body.data.id).lean()).agent.toString(), agent.id);
    assert.equal((await app.api("POST", "/admin/agent/players", { token: agent.token, body: { mobile: agentMobile, password: "player-pass-1" } })).status, 409);
    assert.equal((await app.api("POST", "/admin/agent/players", { token: agent.token, body: { mobile: "123", password: "player-pass-1" } })).status, 400);
    assert.equal((await app.api("POST", "/admin/agent/players", { token: owner.token, body: { mobile: `6${String(Date.now() + 7).slice(-9)}`, password: "player-pass-1" } })).status, 403, "agents only");
    // …but not through the staff route; a manager (or admin) does that, and may put them under the agent.
    const mobile = `9${String(Date.now()).slice(-9)}`;
    assert.equal((await app.api("POST", "/admin/players", { token: agent.token, body: { name: "Walk-in", mobile, password: "player-pass-1" } })).status, 403);
    const manager = await adminWithRole("manager");
    assert.equal((await app.api("POST", "/admin/players", { token: manager.token, body: { name: "Walk-in", mobile, password: "player-pass-1", agent: agent.id } })).status, 400, "not its agent yet");
    // The owner puts the agent under the manager; then the manager may add players for it.
    assert.equal((await app.api("PATCH", `/admin/team/${agent.id}`, { token: owner.token, body: { manager: manager.id } })).body.data.manager, manager.id);
    const add = await app.api("POST", "/admin/players", { token: manager.token, body: { name: "Walk-in", mobile, password: "player-pass-1", agent: agent.id } });
    assert.equal(add.status, 201, JSON.stringify(add.body));
    assert.equal(add.body.data.agent, agent.id);
    assert.equal((await app.api("POST", "/admin/players", { token: manager.token, body: { name: "Again", mobile, password: "player-pass-1" } })).status, 409);
    assert.equal((await app.api("POST", "/admin/players", { token: manager.token, body: { name: "Short", mobile: "12345", password: "player-pass-1" } })).status, 400);
    assert.equal((await app.api("POST", "/admin/players", { token: manager.token, body: { mobile: `7${String(Date.now()).slice(-9)}`, password: "player-pass-1", agent: manager.id } })).status, 400, "only an agent");
    assert.equal((await app.api("POST", "/admin/players", { token: (await adminWithRole("finance")).token, body: { mobile: `7${String(Date.now()).slice(-9)}`, password: "player-pass-1" } })).status, 403);
    const login = await app.api("POST", "/auth/login-mobile", { body: { mobile, password: "player-pass-1" } });
    // Past the password check (this test client opens no secure channel, so it stops there).
    assert.equal(login.body.code, "CHANNEL_REQUIRED", JSON.stringify(login.body));

    // Sign-up is closed until the panel opens it; then a sign-up with the agent's code is theirs too.
    const signupMobile = `8${String(Date.now()).slice(-9)}`;
    const signup = { mobile: signupMobile, password: "player-pass-2", confirm_password: "player-pass-2", dialCode: "+91", tandc: 1, referral_code: agentRow.agent_code.toLowerCase() };
    assert.equal((await app.api("PUT", "/admin/site/signup", { token: owner.token, body: { open: false } })).status, 200);
    const closed = await app.api("POST", "/auth/register", { body: signup });
    assert.equal(closed.status, 403);
    assert.equal(closed.body.code, "SIGNUP_CLOSED");
    assert.equal((await app.api("GET", "/admin/agent/summary", { token: agent.token })).body.data.signup_path, null);
    assert.equal((await app.api("PUT", "/admin/site/signup", { token: owner.token, body: { open: true } })).status, 200);
    const reg = await app.api("POST", "/auth/register", { body: signup });
    assert.ok([200, 201].includes(reg.status), JSON.stringify(reg.body));
    await app.model("user.model").updateOne({ mobile: signupMobile }, { $set: { isVerified: true } });
    await app.api("PUT", "/admin/site/signup", { token: owner.token, body: { open: false } });

    const list = await app.api("GET", "/admin/agent/players", { token: agent.token });
    assert.equal(list.body.total, 3);
    assert.ok(list.body.data.every((p) => [mobile, signupMobile, agentMobile].includes(p.mobile)));
    const mine = list.body.data.find((p) => p.mobile === mobile);
    assert.equal((await app.api("GET", `/admin/agent/players/${mine.id}`, { token: agent.token })).status, 200);
    assert.equal((await app.api("GET", `/admin/agent/players/${mine.id}/statement`, { token: agent.token })).status, 200);
    assert.equal((await app.api("GET", `/admin/agent/players/${other.user._id}`, { token: agent.token })).status, 404, "not theirs");
    assert.equal((await app.api("GET", `/admin/agent/players/${other.user._id}/statement`, { token: agent.token })).status, 404, "not theirs");
    const sum = (await app.api("GET", "/admin/agent/summary", { token: agent.token })).body.data;
    assert.equal(sum.players, 3);
    assert.equal(sum.agent_code, agentRow.agent_code);
  });
});
