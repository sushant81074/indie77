const crypto = require("crypto");
const { StatusCodes } = require("http-status-codes");

const sportsbook = require("../../core/sportsbook");
const Admin = require("../../models/admin.model");
const service = require("./sports.service");

/** How the app reached this API: the sportsbook's address may be given relative to it. */
const reached = (req) => ({ host: req.hostname, proto: req.protocol, origin: `${req.protocol}://${req.get("host")}` });

const OFF = { status: false, message: "Sports is not available right now.", code: "SPORTS_OFF" };

/** POST /sports/session — a signed-in player's pass to the sportsbook. */
const playerSession = async (req, res) => {
  if (!sportsbook.enabled()) return res.status(StatusCodes.SERVICE_UNAVAILABLE).json(OFF);
  res.status(StatusCodes.OK).json({
    status: true,
    message: "Sports session",
    data: service.sessionToken({ userId: req.user.userId, name: req.user.name, sid: req.channel.sid, role: "player", ...reached(req) }),
  });
};

/**
 * POST /sports/guest-session — a guest's view-only pass: matches and prices, no bets. The
 * sportsbook refuses bets, bet lists and fantasy entries for the "viewer" role, and its wallet
 * calls only ever name real players, so a viewer has nothing to move.
 */
const guestSession = async (req, res) => {
  if (!sportsbook.enabled()) return res.status(StatusCodes.SERVICE_UNAVAILABLE).json(OFF);
  const id = crypto.randomBytes(12).toString("hex");
  res.status(StatusCodes.OK).json({
    status: true,
    message: "Sports view",
    data: { ...service.sessionToken({ userId: `guest-${id}`, name: null, sid: `guest-${id}`, role: "viewer", ...reached(req) }), viewer: true },
  });
};

/** POST /sports/admin/session — the same for an admin (the sportsbook's operator tools). */
const adminSession = async (req, res) => {
  if (!sportsbook.enabled()) return res.status(StatusCodes.SERVICE_UNAVAILABLE).json(OFF);
  const admin = await Admin.findById(req.user.userId).select("name").lean();
  res.status(StatusCodes.OK).json({
    status: true,
    message: "Sports session",
    data: service.sessionToken({ userId: req.user.userId, name: admin?.name ?? req.user.name, sid: req.channel.sid, role: "admin", ...reached(req) }),
  });
};

// Wallet instructions from the sportsbook. Each carries a unique `tx_id`; an
// instruction sent twice is answered once (see sports.service.js).
// 200 + status:true  applied          200 + status:false + code  refused for good
// 409                still being applied: send it again shortly
const instruction = (apply, required) => async (req, res) => {
  const body = req.body ?? {};
  const missing = required.filter((field) => body[field] === undefined || body[field] === null || body[field] === "");
  if (missing.length) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, code: "BAD_REQUEST", message: `Missing: ${missing.join(", ")}` });
  const answer = await apply({ ...body, tx_id: String(body.tx_id), bet_id: String(body.bet_id ?? ""), amount: Number(body.amount), note: body.note ? String(body.note).slice(0, 200) : undefined });
  if (answer.busy) return res.status(StatusCodes.CONFLICT).json({ status: false, message: "Still being applied. Send it again." });
  res.status(StatusCodes.OK).json(answer);
};

const balance = async (req, res) => {
  const found = await service.balanceOf(req.body?.user_id);
  if (found === null) return res.status(StatusCodes.OK).json({ status: false, code: "USER_NOT_FOUND", message: "Player not found." });
  res.status(StatusCodes.OK).json({ status: true, data: { balance: found } });
};

module.exports = {
  playerSession,
  guestSession,
  adminSession,
  debit: instruction(service.debit, ["tx_id", "user_id", "bet_id", "amount"]),
  credit: instruction(service.credit, ["tx_id", "user_id", "bet_id", "amount", "kind"]),
  cancel: instruction(service.cancel, ["tx_id", "target_tx_id"]),
  balance,
};
