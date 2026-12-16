const mongoose = require("mongoose");

const wallet = require("../services/wallet.service");

/**
 * Game routes: every successful bet-side request from a player (any POST,
 * and the live-table / crash "state" reads) answers with the player's
 * wallet after it, as `wallet: { wallet_balance, bonus_wallet_balance }`,
 * so the site updates the balance it shows without asking for the whole
 * profile again. One indexed read by id; a failure to read it never fails
 * the request.
 */
const attachWallet = (req, res, next) => {
  const wanted = req.method === "POST" || (req.method === "GET" && /\/state\/?$/.test(req.path));
  if (!wanted) return next();
  const send = res.json.bind(res);
  res.json = (body) => {
    const userId = req.user?.userId;
    const ok = body && typeof body === "object" && !Array.isArray(body) && (body.status === true || body.success === true) && res.statusCode < 400;
    if (!ok || req.channel?.kind !== "user" || !mongoose.isValidObjectId(userId) || body.wallet) return send(body);
    wallet
      .balances(userId)
      .then((b) => send(b ? { ...body, wallet: b } : body))
      .catch(() => send(body));
    return res;
  };
  return next();
};

module.exports = { attachWallet };
