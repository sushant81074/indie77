const crypto = require("crypto");
const express = require("express");

const config = require("../../config/env");
const { ForbiddenError } = require("../../core/errors");
const { authenticateUser, requireAdmin } = require("../../middleware/authenticate");
const sports = require("./sports.controller");

// /api/v1/sports — the app asks for a sports token, then talks to the sportsbook itself.
const router = express.Router();
router.post("/session", authenticateUser, sports.playerSession);
// Guests watch matches and prices without signing in (no bets: the sportsbook's "viewer" role).
router.post("/guest-session", sports.guestSession);

// /api/v1/sports/admin
const adminRouter = express.Router();
adminRouter.use(requireAdmin);
adminRouter.post("/session", sports.adminSession);

// /api/v1/sports/internal — called only by the sportsbook, with its own key
// (not INTERNAL_API_KEY: the sportsbook gets access to these routes and nothing else).
const requireSportsbookKey = (req, res, next) => {
  const expected = Buffer.from(String(config.sportsbook.apiKey ?? ""));
  const given = Buffer.from(String(req.headers["x-sportsbook-key"] ?? ""));
  if (!expected.length || expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) throw new ForbiddenError("Access denied.");
  // The sportsbook serves many clients and names the one each instruction is for. One meant for
  // another client is refused (no business code, so the sportsbook treats it as undelivered and
  // retries rather than recording a refusal) — a misrouted instruction never moves money here.
  const tenant = req.headers["x-sportsbook-tenant"];
  if (tenant !== undefined && String(tenant) !== config.sportsbook.tenant) throw new ForbiddenError("This platform serves another sportsbook client.");
  next();
};
const internalRouter = express.Router();
internalRouter.use(requireSportsbookKey);
internalRouter.post("/wallet/debit", sports.debit);
internalRouter.post("/wallet/credit", sports.credit);
internalRouter.post("/wallet/cancel", sports.cancel);
internalRouter.post("/wallet/balance", sports.balance);

module.exports = { router, adminRouter, internalRouter };
