const { StatusCodes } = require("http-status-codes");

const platform = require("../core/platform");

const API = "/api/v1";

// Requests from the provider's control panel (signed with PLATFORM_KEY; see
// core/platform.js). A signed request acts as this panel's admin: it may use
// every admin tool and the /platform routes, and nothing a player can do.
// Changes it makes are written to the platform log.
const platformRequest = async (req, res, next) => {
  if (!req.headers["x-platform-sig"]) return next();
  let verified;
  try {
    verified = platform.verifyRequest(req);
  } catch (error) {
    return res.status(StatusCodes.UNAUTHORIZED).json({ status: false, code: "PLATFORM_REFUSED", message: error.message, server_time: Date.now() });
  }
  // The signature covers JSON bodies only.
  if (req.is("multipart/form-data")) {
    return res.status(StatusCodes.UNSUPPORTED_MEDIA_TYPE).json({ status: false, message: "File uploads can't be made from the control panel." });
  }
  // A platform request is never also a signed-in session.
  delete req.headers.authorization;
  delete req.headers.accesstoken;
  delete req.headers.refereshtoken;
  const adminId = await platform.platformAdminId();
  req.platform = { actor: verified.actor };
  req.channel = { kind: "admin", platform: true, account: adminId, sid: null };
  req.user = { userId: adminId, name: `${verified.actor} (provider)`, role: "admin" };
  if (req.method !== "GET" && !req.path.startsWith(`${API}/platform/`)) {
    res.on("finish", () => platform.log(verified.actor, "admin-call", { method: req.method, path: req.originalUrl.split("?")[0], status: res.statusCode, body: req.body }));
  }
  next();
};

// ---- The provider's switch ----

// Admin tools: /admin/..., and every game's /<game>/admin/... (the guard in
// requireAdmin also covers admin routes named otherwise).
const ADMIN_PATH = /^\/(admin|[\w-]+\/admin)(\/|$)/;
const OPEN_PATHS = new Set(["/panel-status"]);

const refuse = (res, status, code, state) => res.status(status).json({ status: false, code, message: state.message, panel: { level: state.level, message: state.message } });

/**
 * Refuses requests while the provider has the panel locked or suspended.
 * admin_locked: the client's admin tools (and admin login) are refused,
 * players carry on. suspended: everything is refused, except that the
 * sportsbook may still pay out and cancel (it may not take new stakes), so
 * bets already placed settle normally.
 */
const panelGate = async (req, res, next) => {
  if (req.platform || !req.path.startsWith(API)) return next();
  const path = req.path.slice(API.length);
  // The brand stays readable, so a closed site still shows its own name and logo.
  if (OPEN_PATHS.has(path) || path.startsWith("/platform/") || path === "/common/brand" || path.startsWith("/common/brand/")) return next();
  const state = await platform.currentState();
  if (state.level === "active") return next();
  if (path.startsWith("/sports/internal/")) {
    if (state.level === "suspended" && path.endsWith("/wallet/debit")) {
      return res.status(StatusCodes.OK).json({ status: false, code: "BETTING_OFF", message: state.message });
    }
    return next();
  }
  if (state.level === "admin_locked") return ADMIN_PATH.test(path) ? refuse(res, StatusCodes.LOCKED, "PANEL_LOCKED", state) : next();
  return refuse(res, StatusCodes.SERVICE_UNAVAILABLE, "PANEL_SUSPENDED", state);
};

module.exports = { platformRequest, panelGate, ADMIN_PATH };
