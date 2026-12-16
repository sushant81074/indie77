// What each of a panel's own admins may do (the client's staff, not the provider).
//
//   owner    everything, including every other admin (Team)
//   admin    everything an owner can, but on Team only the roles below it
//            (not owners or other admins)
//   manager  runs the day: approves deposits and withdrawals, adds players,
//            blocks and bans them, assigns them to agents, adds and manages agents.
//            Reads everything else. No balance changes, settings or games.
//   agent    only their own players (/admin/agent/*): sees each one's
//            statement and a summary, and adds player IDs (always their own:
//            POST /admin/agent/players). Nothing else, reads included
//   finance  money: deposits, withdrawals, balance changes, payment and bonus
//            settings, voiding bets
//   support  players: active/blocked, bans
//   viewer   reads everything, changes nothing
//
// Every admin may sign out and change their own password. Checked in
// requireAdmin on every admin request, so a route can't be forgotten: new admin
// routes are for owners and admins until listed here. Admins made before roles
// existed are owners.
const ROLES = ["owner", "admin", "manager", "agent", "finance", "support", "viewer"];

// Who each role may add, change or see on the Team page.
const MANAGES = {
  owner: ROLES,
  admin: ["manager", "agent", "finance", "support", "viewer"],
  manager: ["agent"],
};

const EVERYONE = [
  ["POST", /^\/admin\/log-out$/],
  ["PUT", /^\/admin\/change-password$/],
  ["GET", /^\/admin\/me$/],
];

const REQUESTS = [
  ["PUT", /^\/admin\/update-fund-request$/],
  ["PUT", /^\/admin\/update-withdraw-request$/],
];
const PLAYERS = [
  ["PATCH", /^\/admin\/update-user-status$/],
  ["POST", /^\/admin\/players\/[^/]+\/(ban|unban)$/],
];

const BY_ROLE = {
  manager: [...REQUESTS, ...PLAYERS, ["POST", /^\/admin\/players$/], ["PUT", /^\/admin\/players\/[^/]+\/agent$/], ["POST", /^\/admin\/team$/], ["PATCH", /^\/admin\/team\/[^/]+$/]],
  finance: [
    ...REQUESTS,
    ["POST", /^\/admin\/update-user-balance$/],
    ["PUT", /^\/admin\/update-payment-setting$/],
    ["PUT", /^\/admin\/update-referal-setting$/],
    ["POST", /^\/admin\/create-commission-level$/],
    ["PUT", /^\/admin\/update-commision-level\/[^/]+$/],
    ["POST", /^\/admin\/fund-bonus$/],
    ["DELETE", /^\/admin\/fund-bonus\/[^/]+$/],
    ["POST", /^\/admin\/bets\/void$/],
    ["POST", /^\/admin\/commissions\/(close|reopen)$/],
    ["PATCH", /^\/admin\/commissions\/invoices\/[^/]+$/],
  ],
  support: PLAYERS,
};

const matches = (rules, method, path) => rules.some(([m, re]) => m === method && re.test(path));
const roleOf = (role) => (ROLES.includes(role) ? role : "owner");
const AGENT_AREA = /^\/admin\/agent(\/|$)/;
const TEAM = /^\/admin\/team(\/|$)/;

/** Whether `role` may make this request; `path` is relative to /api/v1 (e.g. "/admin/bets/void"). */
const allowed = (role, method, path) => {
  const r = roleOf(role);
  if (matches(EVERYONE, method, path)) return true;
  // The agent area is the agent's alone; an agent has nothing else.
  if (AGENT_AREA.test(path)) return r === "agent";
  if (r === "agent") return false;
  if (r === "owner" || r === "admin") return true;
  // The team (who the admins are) only for roles that manage some of it.
  if (TEAM.test(path)) return Boolean(MANAGES[r]) && (method === "GET" || matches(BY_ROLE[r] ?? [], method, path));
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  return matches(BY_ROLE[r] ?? [], method, path);
};

/** Whether `actor` may add, change or see an admin with role `target`. */
const manages = (actor, target) => (MANAGES[roleOf(actor)] ?? []).includes(roleOf(target));

/** What the admin panel shows a role (its menu hides the rest). */
const capabilities = (role) => {
  const r = roleOf(role);
  const top = r === "owner" || r === "admin";
  return {
    role: r,
    money: top || r === "finance",
    requests: top || r === "finance" || r === "manager",
    players: top || r === "support" || r === "manager",
    assign_agents: top || r === "manager",
    add_players: top || r === "manager",
    // The player site's notice, lobby order and sign-up switch.
    site: top,
    // Commissions: statements and invoices (a manager sees itself and its agents); closing
    // periods and marking invoices paid; the panel's share and payout period.
    commissions: top || r === "finance" || r === "manager" || r === "viewer",
    commissions_close: top || r === "finance",
    commissions_settings: top,
    // Setting shares: managers' (owners, admins), agents' (also their manager).
    set_manager_share: top,
    set_agent_share: top || r === "manager",
    games: top,
    team: Boolean(MANAGES[r]),
    team_roles: MANAGES[r] ?? [],
    agent: r === "agent",
    read_only: r === "viewer",
  };
};

module.exports = { ROLES, MANAGES, allowed, manages, capabilities };
