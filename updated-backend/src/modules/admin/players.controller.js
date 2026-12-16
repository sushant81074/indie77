const mongoose = require("mongoose");
const { StatusCodes } = require("http-status-codes");

const { escapeRegex } = require("../../core/http");
const { pagination } = require("../../core/list-query");
const wallet = require("../../services/wallet.service");
const { banPlayer, unbanPlayer, validateBan } = require("../../services/ban.service");
const BanLog = require("../../models/ban-log.model");
const { betsOf, statementOf, gamesOf } = require("../../services/statement.service");
const { previewVoid, voidPlayersBet } = require("../../services/bet-void.service");
const WinGoBetting = require("../../models/games/win-go/betting.model");
const { managerOf } = require("../../services/agent-commission.service");
const Admin = require("../../models/admin.model");
const User = require("../../models/user.model");
const WalletTransaction = require("../../models/wallet-transaction.model");

// Credentials and one-time codes never leave the server.
const SECRET_FIELDS = "-password -passwordToken -passwordTokenExpirationDate -otp -otp_expire -verificationToken";

const invalid = (res) => res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Invalid Data For Processing!.." });
const serverError = (res) => res.status(StatusCodes.INTERNAL_SERVER_ERROR).json({ status: false, error: "Internal server error" });

const list = async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const query = { role: "user", isVerified: true };
  // `userId` picks out one player (the admin panel's player page).
  if (req.query.userId) {
    if (!mongoose.isValidObjectId(req.query.userId)) return invalid(res);
    query._id = req.query.userId;
  }
  // `status`: "banned" or "active" narrows the list.
  if (req.query.status === "banned") query.status = false;
  else if (req.query.status === "active") query.status = { $ne: false };
  // `agent`: one agent's players, or "none" for players with no agent.
  if (req.query.agent === "none") query.agent = null;
  else if (req.query.agent) {
    if (!mongoose.isValidObjectId(req.query.agent)) return invalid(res);
    query.agent = req.query.agent;
  }
  if (req.query.search) {
    const pattern = new RegExp(escapeRegex(req.query.search), "i");
    query.$or = ["name", "email", "mobile", "referral_code", "referred_by"].map((field) => ({ [field]: pattern }));
  }
  // A manager sees only its own players: its agents' and those it added itself.
  const own = await managerScope(req);
  if (own) query.$and = [own];
  const [total, data] = await Promise.all([
    User.countDocuments(query),
    User.find(query).select(SECRET_FIELDS).populate("ban.by", "name email").populate("agent", "name email agent_code").populate("added_by", "name role").sort({ createdAt: -1 }).skip(skip).limit(limit),
  ]);
  res.status(StatusCodes.OK).json({ status: true, total, page, limit, data });
};

// A player's Win Go bets.
const bettings = async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const query = { user_id: req.query.userId };
  try {
    const [total, data] = await Promise.all([
      WinGoBetting.countDocuments(query),
      WinGoBetting.find(query)
        .populate("choose_option_id", "option_name option_value color_values option_type color_img")
        .populate("room_id", "room_id room_type")
        .populate("user_id", "_id name email mobile")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);
    res.status(StatusCodes.OK).json({ status: true, total, page, limit, data });
  } catch {
    serverError(res);
  }
};

const walletTransactions = async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const query = { user_id: req.query.userId };
  if (req.query.transaction_type) query.transaction_type = req.query.transaction_type;
  try {
    const [total, data] = await Promise.all([
      WalletTransaction.countDocuments(query),
      WalletTransaction.find(query).populate("user_id", "_id name email mobile").sort({ createdAt: -1 }).skip(skip).limit(limit),
    ]);
    res.status(StatusCodes.OK).json({ status: true, total, page, limit, data });
  } catch {
    serverError(res);
  }
};

// A ban the provider set (by hand or by its blocklist) is the provider's to
// change: the client's own admins can't lift or overwrite it. Requests from the
// provider's control panel (req.platform) can.
const refuseProviderBan = async (req, res, userId) => {
  if (req.platform) return false;
  const user = await User.findById(userId).select("status ban").lean();
  if (!(user?.status === false && user.ban?.source === "platform")) return false;
  res.status(StatusCodes.FORBIDDEN).json({ status: false, code: "PLATFORM_BAN", message: "This player was banned by the provider. Only the provider can change that ban." });
  return true;
};

// The older block/unblock switch: blocking is a permanent ban (the player is
// thrown out of every session and game at once), unblocking lifts it.
const updateStatus = async (req, res) => {
  const { userId, status } = req.body;
  if (!mongoose.isValidObjectId(userId) || (status !== true && status !== false)) return invalid(res);
  if (await refuseProviderBan(req, res, userId)) return;
  const actor = { userId, adminId: req.user.userId, ip: req.ip };
  const done = status ? await unbanPlayer(actor) : await banPlayer({ ...actor, reason: "Blocked by admin" });
  if (!done) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Player not found" });
  res.status(StatusCodes.OK).json({ status: true, message: "User Status updated successfully!.." });
};

// Bans a player: { reason, hours } (hours null or absent = permanent).
const ban = async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) return invalid(res);
  const hours = req.body?.hours ?? null;
  const problem = validateBan({ reason: req.body?.reason, hours });
  if (problem) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: problem });
  if (await refuseProviderBan(req, res, userId)) return;
  const done = await banPlayer({ userId, reason: req.body.reason, hours: hours == null ? null : Number(hours), adminId: req.user.userId, ip: req.ip });
  if (!done) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Player not found" });
  res.status(StatusCodes.OK).json({
    status: true,
    message: done.kicked ? `Player banned and thrown out of ${done.kicked} live connection${done.kicked === 1 ? "" : "s"}.` : "Player banned. They are signed out everywhere.",
    data: { ban: done.user.ban, kicked: done.kicked },
  });
};

const unban = async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) return invalid(res);
  if (await refuseProviderBan(req, res, userId)) return;
  const user = await unbanPlayer({ userId, adminId: req.user.userId, ip: req.ip });
  if (!user) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Player not found" });
  res.status(StatusCodes.OK).json({ status: true, message: "Ban lifted. The player can log in again.", data: { status: user.status } });
};

// A player's bans and unbans, newest first.
const banHistory = async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) return invalid(res);
  const { page, limit, skip } = pagination(req.query);
  const [total, data] = await Promise.all([
    BanLog.countDocuments({ user: userId }),
    BanLog.find({ user: userId }).populate("admin", "name email").sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
  ]);
  res.status(StatusCodes.OK).json({ status: true, total, page, limit, data });
};

// Manual credit/debit of a player's main wallet.
const updateBalance = async (req, res) => {
  const { userId, amount, amountType } = req.body;
  if (!userId || !(Number(amount) > 0) || !["cr", "dr"].includes(amountType)) return invalid(res);
  try {
    if (!(await User.exists({ _id: userId }))) {
      return res.status(StatusCodes.NOT_FOUND).json({ status: false, error: "User wallet balance not found" });
    }
    const result =
      amountType === "cr"
        ? await wallet.credit(userId, amount, "direct_credit")
        : await wallet.debit(userId, amount, "direct_debit");
    if (!result.status) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, error: "Insufficient balance" });
    res.status(StatusCodes.OK).json({ status: true, message: "User Amount Updated Successfully!.." });
  } catch {
    serverError(res);
  }
};

// A player's statement (every entry with game, debit/credit, voids).
const statement = async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) return invalid(res);
  const data = await statementOf(userId, req.query);
  res.status(StatusCodes.OK).json({ status: true, ...data, games: await gamesOf(userId) });
};

// What voiding a bet would move (?bet=<ref>).
const voidPreview = async (req, res) => {
  const result = await previewVoid(String(req.query.bet ?? ""));
  if (result.error) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: result.error });
  res.status(StatusCodes.OK).json({ status: true, data: result });
};

// Voids a bet: { bet, reason, mode: "refund" | "forfeit", userId? } (userId
// guards against the wrong player).
const voidBet = async (req, res) => {
  const mode = req.body?.mode == null ? "refund" : String(req.body.mode);
  const result = await voidPlayersBet({ userId: req.body?.userId, ref: String(req.body?.bet ?? ""), reason: req.body?.reason, mode, adminId: req.user.userId, ip: req.ip });
  if (result.error) return res.status(result.status ?? StatusCodes.BAD_REQUEST).json({ status: false, message: result.error });
  const { main, bonus } = result.data.adjustment;
  const taken = mode === "forfeit" ? "taken back (stake and winnings)" : "win taken back";
  const moved = [main > 0 && `₹${main.toFixed(2)} returned`, main < 0 && `₹${(-main).toFixed(2)} ${taken}`, bonus > 0 && `₹${bonus.toFixed(2)} to bonus`]
    .filter(Boolean)
    .join(", ");
  res.status(StatusCodes.OK).json({ status: true, message: `Bet voided${moved ? `: ${moved}` : ""}.`, data: result.data });
};

// Every player's bets, one row each (the "Bets & voids" page).
const allBets = async (req, res) => {
  const data = await betsOf(req.query);
  const { GAMES } = require("../games/shared/game-switch");
  res.status(StatusCodes.OK).json({ status: true, ...data, games: GAMES.map((g) => ({ key: g.key, name: g.name })).sort((a, b) => a.name.localeCompare(b.name)) });
};

// The panel's agents, for picking one (players list filter, assigning a player).
/** For a manager: the players it may see ({ $or: [its agents' players, players it added] }); else null. */
const managerScope = async (req) => {
  if (req.platform || req.admin?.role !== "manager") return null;
  const agents = await Admin.find({ role: "agent", is_platform: { $ne: true } }).select("manager created_by").lean();
  const creators = new Map((await Admin.find({ role: "manager" }).select("_id role").lean()).map((a) => [String(a._id), a]));
  const mine = agents.filter((a) => managerOf(a, creators) === req.admin.id).map((a) => a._id);
  return { $or: [{ agent: { $in: mine } }, { added_by: new mongoose.Types.ObjectId(req.admin.id) }] };
};

const agents = async (req, res) => {
  let rows = await Admin.find({ role: "agent", is_platform: { $ne: true } }).select("name email agent_code delete_status manager created_by").sort({ name: 1 }).lean();
  // A manager picks only from its own agents.
  if (!req.platform && req.admin?.role === "manager") {
    const creators = new Map((await Admin.find({ role: "manager" }).select("_id role").lean()).map((a) => [String(a._id), a]));
    rows = rows.filter((a) => managerOf(a, creators) === req.admin.id);
  }
  const counts = await User.aggregate([{ $match: { agent: { $in: rows.map((a) => a._id) } } }, { $group: { _id: "$agent", n: { $sum: 1 } } }]);
  const count = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  res.status(StatusCodes.OK).json({ status: true, data: rows.map((a) => ({ id: String(a._id), name: a.name, email: a.email, agent_code: a.agent_code ?? null, disabled: Boolean(a.delete_status), players: count[String(a._id)] ?? 0 })) });
};

// Puts a player under an agent ({ agent: id }) or takes them out ({ agent: null }). A manager
// only moves its own players, and only to its own agents.
const assignAgent = async (req, res) => {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) return invalid(res);
  const target = req.body?.agent ?? null;
  const own = await managerScope(req);
  let agentRow = null;
  if (target !== null) {
    agentRow = mongoose.isValidObjectId(target) ? await Admin.findOne({ _id: target, role: "agent", delete_status: { $ne: true } }).select("name email agent_code").lean() : null;
    if (!agentRow || (own && !own.$or[0].agent.$in.some((id) => String(id) === String(agentRow._id)))) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: own ? "Pick one of your active agents." : "Pick an active agent." });
  }
  const user = await User.findOneAndUpdate({ _id: userId, role: "user", ...(own ? { $and: [own] } : {}) }, { $set: { agent: agentRow?._id ?? null } }, { new: true }).select("_id agent").lean();
  if (!user) return res.status(StatusCodes.NOT_FOUND).json({ status: false, message: "Player not found." });
  res.status(StatusCodes.OK).json({ status: true, message: agentRow ? `Now ${agentRow.name}'s player.` : "No agent now.", data: { agent: agentRow ? { _id: String(agentRow._id), name: agentRow.name, email: agentRow.email, agent_code: agentRow.agent_code } : null } });
};

module.exports = { agents, assignAgent, list, bettings, walletTransactions, updateStatus, updateBalance, ban, unban, banHistory, statement, voidPreview, voidBet, allBets };
