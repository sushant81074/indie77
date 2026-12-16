const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const adminRoles = require("../../core/admin-roles");
const { endSessionsWhere } = require("../../core/secure-channel");
const Admin = require("../../models/admin.model");
const { managerOf } = require("../../services/agent-commission.service");

// The panel's own admins. Owners manage everyone; admins and managers only the
// roles below them (core/admin-roles.js MANAGES), and see only those. The
// provider's control panel can do the same from its side (/platform/admins),
// e.g. when the client has locked itself out.

const User = require("../../models/user.model");

const view = (a, players = undefined, managers = null) => ({
  id: String(a._id),
  name: a.name,
  email: a.email,
  role: a.role ?? "owner",
  disabled: Boolean(a.delete_status),
  created_at: a.createdAt,
  ...(a.role === "manager" || a.role === "agent" ? { share_pct: a.share_pct ?? null } : {}),
  ...(a.role === "agent"
    ? { agent_code: a.agent_code ?? null, players: players ?? null, manager: a.managerId ?? null, manager_name: a.managerId && managers ? managers.get(a.managerId)?.name ?? null : null }
    : {}),
});
/** Every admin by id, and each agent's manager (set, or the manager who added it). */
const withManagers = async (rows) => {
  const all = await Admin.find({ is_platform: { $ne: true } }).select("name role manager created_by").lean();
  const byId = new Map(all.map((a) => [String(a._id), a]));
  for (const row of rows) if (row.role === "agent") row.managerId = managerOf(row, byId);
  return byId;
};
/** A share percentage from a request: a number 0–100, or null to clear; undefined if not given. */
const shareFrom = (value) => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 100) / 100 : NaN;
};
/** The signed-in admin's role ("owner" for the provider's own requests). */
const actorRole = (req) => (req.platform ? "owner" : req.admin?.role ?? "owner");
const bad = (res, message, status = StatusCodes.BAD_REQUEST) => res.status(status).json({ status: false, message });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const strongEnough = (password) => typeof password === "string" && password.length >= 8 && password.length <= 200;

/** The signed-in admin, with what their role lets them do. */
const me = async (req, res) => {
  if (req.platform) return res.json({ status: true, data: { id: null, name: req.user?.name ?? "Provider", email: null, provider: true, ...adminRoles.capabilities("owner") } });
  const admin = await Admin.findById(req.admin.id).lean();
  const players = admin.role === "agent" ? await User.countDocuments({ agent: admin._id }) : undefined;
  const byId = await withManagers([admin]);
  res.json({ status: true, data: { ...view(admin, players, byId), ...adminRoles.capabilities(admin.role) } });
};

const list = async (req, res) => {
  const visible = adminRoles.MANAGES[actorRole(req)] ?? [];
  let rows = (await Admin.find({ is_platform: { $ne: true } }).sort({ createdAt: 1 }).lean()).filter((a) => visible.includes(a.role ?? "owner") || (req.admin && String(a._id) === req.admin.id));
  const byId = await withManagers(rows);
  // A manager sees only its own agents.
  if (actorRole(req) === "manager") rows = rows.filter((a) => String(a._id) === req.admin.id || a.managerId === req.admin.id);
  const agents = rows.filter((a) => a.role === "agent").map((a) => a._id);
  const counts = agents.length ? await User.aggregate([{ $match: { agent: { $in: agents } } }, { $group: { _id: "$agent", n: { $sum: 1 } } }]) : [];
  const count = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  // Managers to pick from when owners and admins place an agent.
  const managers = ["owner", "admin"].includes(actorRole(req)) ? [...byId.values()].filter((a) => a.role === "manager").map((a) => ({ id: String(a._id), name: a.name })) : [];
  res.json({ status: true, data: { admins: rows.map((a) => view(a, count[String(a._id)] ?? 0, byId)), roles: visible, managers } });
};

/** Checks share and manager changes asked for `target` (role) by the signed-in admin; returns an error or null, and fills `out`. */
const shareChanges = async (req, targetRole, body, out, current = null) => {
  const actor = actorRole(req);
  const top = actor === "owner" || actor === "admin";
  const share = shareFrom(body.share_pct);
  if (share !== undefined) {
    if (Number.isNaN(share)) return "The share must be a percentage from 0 to 100.";
    if (targetRole === "manager" && !top) return "Only owners and admins set a manager's share.";
    if (targetRole === "agent" && !top && !(actor === "manager" && (!current || current.managerId === req.admin.id))) return "Only the agent's manager, owners and admins set its share.";
    if (targetRole !== "manager" && targetRole !== "agent") return "Only managers and agents have a share.";
    out.share_pct = share;
  }
  if (body.manager !== undefined) {
    if (targetRole !== "agent") return "Only agents have a manager.";
    if (!top) return "Only owners and admins move an agent to another manager.";
    if (body.manager === null || body.manager === "") out.manager = null;
    else {
      const manager = mongoose.isValidObjectId(body.manager) ? await Admin.findOne({ _id: body.manager, role: "manager", is_platform: { $ne: true } }).select("_id").lean() : null;
      if (!manager) return "Pick a manager.";
      out.manager = manager._id;
    }
  }
  return null;
};

const create = async (req, res) => {
  const { name, email, password, role } = req.body ?? {};
  const address = String(email ?? "").trim().toLowerCase();
  if (!String(name ?? "").trim() || !EMAIL.test(address) || !strongEnough(password)) return bad(res, "Name, email and a password of 8+ characters are required.");
  if (!adminRoles.ROLES.includes(role)) return bad(res, `Role must be one of: ${adminRoles.ROLES.join(", ")}.`);
  if (!adminRoles.manages(actorRole(req), role)) return bad(res, `Your role can't add a ${role}.`, StatusCodes.FORBIDDEN);
  if (await Admin.exists({ email: address })) return bad(res, "An admin with that email already exists.", StatusCodes.CONFLICT);
  const extra = {};
  const problem = await shareChanges(req, role, req.body ?? {}, extra);
  if (problem) return bad(res, problem, StatusCodes.BAD_REQUEST);
  // A manager's new agent is its own.
  if (role === "agent" && actorRole(req) === "manager") extra.manager = req.admin.id;
  const admin = await Admin.create({ name: String(name).trim().slice(0, 80), email: address, password: await bcrypt.hash(password, 10), status: true, role, created_by: req.admin?.id ?? null, ...extra });
  const row = admin.toObject();
  const byId = await withManagers([row]);
  res.status(StatusCodes.CREATED).json({ status: true, message: "Admin added.", data: view(row, 0, byId) });
};

/** Owners still able to sign in, other than `exceptId`. */
const otherActiveOwners = (exceptId) => Admin.countDocuments({ _id: { $ne: exceptId }, is_platform: { $ne: true }, delete_status: { $ne: true }, $or: [{ role: "owner" }, { role: { $exists: false } }] });

const update = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return bad(res, "Admin not found.", StatusCodes.NOT_FOUND);
  const admin = await Admin.findOne({ _id: req.params.id, is_platform: { $ne: true } });
  if (!admin) return bad(res, "Admin not found.", StatusCodes.NOT_FOUND);
  const self = req.admin && String(admin._id) === req.admin.id;
  // Only admins of a role this one manages (their own account only through "change password").
  if (self || !adminRoles.manages(actorRole(req), admin.role ?? "owner")) return bad(res, self ? "Change your own password from your profile." : "Your role can't change that admin.", StatusCodes.FORBIDDEN);
  const { name, role, disabled, password } = req.body ?? {};
  const changes = [];
  // A manager changes only its own agents.
  const current = admin.toObject();
  await withManagers([current]);
  if (actorRole(req) === "manager" && current.managerId !== req.admin.id) return bad(res, "That agent isn't yours.", StatusCodes.FORBIDDEN);
  const shares = {};
  const shareProblem = await shareChanges(req, role ?? admin.role ?? "owner", req.body ?? {}, shares, current);
  if (shareProblem) return bad(res, shareProblem, StatusCodes.BAD_REQUEST);
  if (shares.share_pct !== undefined && shares.share_pct !== (admin.share_pct ?? null)) {
    admin.share_pct = shares.share_pct;
    changes.push("share");
  }
  if (shares.manager !== undefined && String(shares.manager ?? "") !== String(current.managerId ?? "")) {
    admin.manager = shares.manager;
    changes.push("manager");
  }
  if (role !== undefined && role !== (admin.role ?? "owner")) {
    if (!adminRoles.ROLES.includes(role)) return bad(res, `Role must be one of: ${adminRoles.ROLES.join(", ")}.`);
    if (!adminRoles.manages(actorRole(req), role)) return bad(res, `Your role can't make anyone a ${role}.`, StatusCodes.FORBIDDEN);
    if ((admin.role ?? "owner") === "owner" && !(await otherActiveOwners(admin._id))) return bad(res, "The panel needs at least one owner.");
    admin.role = role;
    changes.push("role");
  }
  if (typeof disabled === "boolean" && disabled !== Boolean(admin.delete_status)) {
    if (self) return bad(res, "You can't disable yourself.");
    if (disabled && (admin.role ?? "owner") === "owner" && !(await otherActiveOwners(admin._id))) return bad(res, "The panel needs at least one owner.");
    admin.delete_status = disabled;
    changes.push(disabled ? "disabled" : "enabled");
  }
  if (password !== undefined) {
    if (!strongEnough(password)) return bad(res, "Password must be 8+ characters.");
    admin.password = await bcrypt.hash(password, 10);
    changes.push("password");
  }
  if (name !== undefined && String(name).trim()) {
    admin.name = String(name).trim().slice(0, 80);
    changes.push("name");
  }
  await admin.save();
  // Signed out at once when their password changes, they are disabled or their role changes.
  if (!self && changes.some((c) => ["password", "disabled", "role"].includes(c))) await endSessionsWhere({ account: admin._id, kind: "admin" });
  const saved = admin.toObject();
  const byId = await withManagers([saved]);
  res.json({ status: true, message: changes.length ? "Saved." : "Nothing changed.", data: view(saved, admin.role === "agent" ? await User.countDocuments({ agent: admin._id }) : undefined, byId) });
};

module.exports = { me, list, create, update };
