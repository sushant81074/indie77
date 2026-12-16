// /api/v1/platform — the provider's control panel only (signed requests; see
// core/platform.js and middleware/platform.js), plus the public panel status.
const bcrypt = require("bcryptjs");
const express = require("express");
const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const config = require("../../config/env");
const platform = require("../../core/platform");
const { UnauthenticatedError } = require("../../core/errors");
const Admin = require("../../models/admin.model");
const PlatformLog = require("../../models/platform-log.model");
const { endSessionsWhere } = require("../../core/secure-channel");
const User = require("../../models/user.model");
const sportsbook = require("../../core/sportsbook");
const { listSwitches } = require("../games/shared/game-switch");
const reports = require("../../services/platform-report.service");
const brand = require("../../core/brand");
const adminRoles = require("../../core/admin-roles");
const requestStats = require("../../core/request-stats");
const { version } = require("../../../package.json");
const blocklist = require("../../core/blocklist");
const { banPlayer, unbanPlayer, isBanned, validateBan } = require("../../services/ban.service");

const STARTED = Date.now();

// Public: what the sites show while the provider has the panel locked or suspended.
const statusRouter = express.Router();
statusRouter.get("/", async (req, res) => {
  const { level, message } = await platform.currentState();
  res.json({ status: true, data: { level, message } });
});

const router = express.Router();
router.use((req, res, next) => {
  if (!req.platform) throw new UnauthenticatedError("Control panel requests only.");
  next();
});

router.get("/info", async (req, res) => {
  const [players, admins, switches, state] = await Promise.all([
    User.countDocuments({ is_deleted: { $ne: true } }),
    Admin.countDocuments({ delete_status: { $ne: true }, is_platform: { $ne: true } }),
    listSwitches(),
    platform.currentState(),
  ]);
  res.json({
    status: true,
    data: {
      client_code: config.platform.clientCode,
      version,
      node: process.version,
      uptime_s: Math.round((Date.now() - STARTED) / 1000),
      server_time: Date.now(),
      timezone: config.reportTimezone,
      base_url: config.baseUrl ?? null,
      db: mongoose.connection.readyState === 1,
      sportsbook: sportsbook.enabled(),
      sports_tenant: sportsbook.enabled() ? config.sportsbook.tenant : null,
      players,
      admins,
      games: { total: switches.length, off: switches.filter((g) => !g.on).map((g) => g.key) },
      state,
      // Requests and server errors over the last 15 minutes (this instance).
      traffic_15m: requestStats.recent(),
    },
  });
});

router.get("/state", async (req, res) => res.json({ status: true, data: await platform.currentState() }));

router.put("/state", async (req, res) => {
  const { level, reason, message } = req.body ?? {};
  if (!platform.LEVELS.includes(level)) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: `level must be one of: ${platform.LEVELS.join(", ")}` });
  const { state, changed } = await platform.setState({ level, reason, message, actor: req.platform.actor });
  // A locked or suspended panel's admins are signed out (they sign in again once it is active).
  if (level !== "active") await endSessionsWhere({ kind: "admin" });
  res.json({ status: true, message: changed ? `Panel is now ${level}.` : `Panel was already ${level}.`, data: state });
});

router.get("/report", async (req, res) => {
  const { from, to } = req.query;
  const problem = reports.rangeProblem(from, to);
  if (problem) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: problem });
  res.json({ status: true, data: await reports.report({ from, to }) });
});

// The client's own admin accounts: the provider can add one, reset a
// password or disable one (e.g. when the client is locked out of its panel).
const adminView = (a) => ({ id: String(a._id), name: a.name, email: a.email, role: a.role ?? "owner", disabled: Boolean(a.delete_status), created_at: a.createdAt });

router.get("/admins", async (req, res) => {
  const rows = await Admin.find({ is_platform: { $ne: true } }).sort({ createdAt: 1 }).lean();
  res.json({ status: true, data: rows.map(adminView) });
});

const strongEnough = (password) => typeof password === "string" && password.length >= 8;

router.post("/admins", async (req, res) => {
  const { name, email, password, role = "owner" } = req.body ?? {};
  if (!name || !email || !strongEnough(password)) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "name, email and a password of 8+ characters are required." });
  if (!adminRoles.ROLES.includes(role)) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: `role must be one of: ${adminRoles.ROLES.join(", ")}` });
  if (await Admin.exists({ email: String(email).toLowerCase().trim() })) return res.status(StatusCodes.CONFLICT).json({ status: false, message: "An admin with that email already exists." });
  const admin = await Admin.create({ name: String(name).slice(0, 80), email: String(email).toLowerCase().trim(), password: await bcrypt.hash(password, 10), status: true, role });
  await platform.log(req.platform.actor, "admin-create", { admin: String(admin._id), email: admin.email, role });
  res.status(StatusCodes.CREATED).json({ status: true, data: adminView(admin) });
});

router.patch("/admins/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Admin not found." });
  const admin = await Admin.findOne({ _id: req.params.id, is_platform: { $ne: true } });
  if (!admin) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Admin not found." });
  const { password, disabled, name, role } = req.body ?? {};
  const changes = [];
  if (role !== undefined) {
    if (!adminRoles.ROLES.includes(role)) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: `role must be one of: ${adminRoles.ROLES.join(", ")}` });
    if (role !== (admin.role ?? "owner")) {
      admin.role = role;
      changes.push("role");
    }
  }
  if (password !== undefined) {
    if (!strongEnough(password)) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Password must be 8+ characters." });
    admin.password = await bcrypt.hash(password, 10);
    changes.push("password");
  }
  if (typeof disabled === "boolean") {
    admin.delete_status = disabled;
    changes.push(disabled ? "disabled" : "enabled");
  }
  if (name) {
    admin.name = String(name).slice(0, 80);
    changes.push("name");
  }
  await admin.save();
  // A changed password or a disabled account ends its sessions.
  if (changes.includes("password") || changes.includes("disabled")) await endSessionsWhere({ account: admin._id, kind: "admin" });
  await platform.log(req.platform.actor, "admin-update", { admin: String(admin._id), changes });
  res.json({ status: true, data: adminView(admin) });
});

// ---- Players: the provider keeps its own copy of every player and can act on any of them ----

/** A player as the control panel keeps it. Never passwords, OTPs or tokens. */
const playerView = (u) => ({
  id: String(u._id),
  name: u.name ?? null,
  mobile: u.mobile ?? null,
  dial_code: u.dial_code ?? null,
  email: u.email || null,
  username: null,
  referral_code: u.referral_code ?? null,
  referred_by: u.referred_by ?? null,
  balance: Number(u.wallet_balance) || 0,
  bonus_balance: Number(u.bonus_wallet_balance) || 0,
  status: u.is_deleted ? "deleted" : isBanned(u) ? "banned" : u.status === false && !u.ban ? "disabled" : "active",
  ban: u.ban ? { reason: u.ban.reason ?? null, until: u.ban.until ?? null, at: u.ban.at ?? null, source: u.ban.source ?? "admin", blocklist: Boolean(u.ban.blocklist) } : null,
  verified: Boolean(u.isVerified),
  kyc: u.aadhar_no || u.aadhar_image ? { aadhar_no: u.aadhar_no ?? null, aadhar_image: Boolean(u.aadhar_image) } : null,
  created_at: u.createdAt ?? null,
  updated_at: u.updatedAt ?? null,
  last_login_at: null,
  extra: { is_active: u.is_active !== false },
});
const PLAYER_FIELDS = "-password -otp -otp_expire -verificationToken -passwordToken -passwordTokenExpirationDate -active_session";

// Every player, in the order they last changed: the control panel pages through
// with `next` and comes back later with the last cursor for what changed since.
router.get("/players", async (req, res) => {
  const limit = Math.min(1000, Math.max(1, Number.parseInt(req.query.limit, 10) || 500));
  const filter = { role: "user" };
  if (req.query.since) {
    const since = new Date(String(req.query.since));
    if (Number.isNaN(since.getTime())) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "since must be a date." });
    const after = mongoose.isValidObjectId(req.query.after) ? new mongoose.Types.ObjectId(String(req.query.after)) : null;
    filter.$or = after ? [{ updatedAt: { $gt: since } }, { updatedAt: since, _id: { $gt: after } }] : [{ updatedAt: { $gte: since } }];
  }
  const rows = await User.find(filter).select(PLAYER_FIELDS).sort({ updatedAt: 1, _id: 1 }).limit(limit).lean();
  const last = rows[rows.length - 1];
  res.json({ status: true, data: { players: rows.map(playerView), next: rows.length === limit && last ? { since: last.updatedAt, after: String(last._id) } : null } });
});

const LISTED = { status: false, code: "BLOCKLISTED", message: "This player's number or email is banned everywhere. Remove it from the global bans to let them back in." };
const findPlayer = async (req, res) => {
  const user = mongoose.isValidObjectId(req.params.id) ? await User.findOne({ _id: req.params.id, role: "user" }).select("_id mobile email status ban").lean() : null;
  if (!user) res.status(StatusCodes.NOT_FOUND).json({ status: false, code: "NOT_FOUND", message: "Player not found." });
  return user;
};
const freshPlayer = async (id) => playerView(await User.findById(id).select(PLAYER_FIELDS).lean());

router.post("/players/:id/ban", async (req, res) => {
  const { reason, hours = null } = req.body ?? {};
  const problem = validateBan({ reason, hours });
  if (problem) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: problem });
  const user = await findPlayer(req, res);
  if (!user) return;
  // The blocklist's ban stays until its entry is removed (a ban set now would replace it).
  if (user.status === false && user.ban?.blocklist) return res.status(StatusCodes.CONFLICT).json(LISTED);
  await banPlayer({ userId: req.params.id, reason: String(reason), hours: hours == null ? null : Number(hours), source: "platform" });
  await platform.log(req.platform.actor, "player-ban", { player: req.params.id, reason: String(reason).slice(0, 300), hours });
  res.json({ status: true, data: { player: await freshPlayer(req.params.id) } });
});

router.post("/players/:id/unban", async (req, res) => {
  const user = await findPlayer(req, res);
  if (!user) return;
  if (await blocklist.listedEntry(user)) return res.status(StatusCodes.CONFLICT).json(LISTED);
  await unbanPlayer({ userId: req.params.id });
  await platform.log(req.platform.actor, "player-unban", { player: req.params.id });
  res.json({ status: true, data: { player: await freshPlayer(req.params.id) } });
});

// The provider's blocklist (core/blocklist.js): replaced whole.
router.get("/blocklist", async (req, res) => res.json({ status: true, data: await blocklist.list() }));
router.put("/blocklist", async (req, res) => {
  let result;
  try {
    result = await blocklist.replace(req.body?.entries);
  } catch (error) {
    if (error.status === 400) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: error.message });
    throw error;
  }
  await platform.log(req.platform.actor, "blocklist", result);
  res.json({ status: true, data: result });
});

// The site's brand (core/brand.js). Fields not sent are kept; "" or null resets one.
router.get("/brand", async (req, res) => res.json({ status: true, data: await brand.publicBrand() }));

router.put("/brand", async (req, res) => {
  let data;
  try {
    data = await brand.update(req.body ?? {}, req.platform.actor);
  } catch (error) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: error.message });
  }
  const fields = Object.keys(req.body ?? {});
  await platform.log(req.platform.actor, "brand", { fields });
  res.json({ status: true, message: "Brand saved.", data });
});

router.get("/logs", async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const rows = await PlatformLog.find().sort({ createdAt: -1 }).limit(limit).lean();
  res.json({ status: true, data: rows.map((r) => ({ at: r.createdAt, actor: r.actor, action: r.action, detail: r.detail })) });
});

module.exports = { router, statusRouter };
