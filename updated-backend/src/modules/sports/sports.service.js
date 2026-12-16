const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const config = require("../../config/env");
const SportsBet = require("../../models/sports-bet.model");
const SportsWalletTx = require("../../models/sports-wallet-tx.model");
const User = require("../../models/user.model");
const WalletTransaction = require("../../models/wallet-transaction.model");
const { betRef } = require("../../services/bets.service");
const wallet = require("../../services/wallet.service");

const GAME = "sports";
// Matches the access token's life: the app asks for a new sports token when it reconnects with an old one.
const TOKEN_TTL_SECONDS = 6 * 60 * 60;
const TOKEN_AUDIENCE = "sportsbook";
const TOKEN_ISSUER = "games-platform";
// A "pending" instruction older than this was interrupted (a crash), not in flight.
const STALE_PENDING_MS = 30 * 1000;

/**
 * A token the sportsbook accepts as proof of who is connecting. Signed with
 * a secret only this API and the sportsbook hold; it never works here.
 */
const sessionToken = ({ userId, name, sid, role, host, proto, origin }) => {
  const expiresAt = Date.now() + TOKEN_TTL_SECONDS * 1000;
  const token = jwt.sign({ name: name ?? null, tid: config.sportsbook.tenant, sid, role }, config.sportsbook.tokenSecret, {
    algorithm: "HS256",
    subject: String(userId),
    audience: TOKEN_AUDIENCE,
    issuer: TOKEN_ISSUER,
    expiresIn: TOKEN_TTL_SECONDS,
  });
  const url = config.sportsbook.url
    .replace("{origin}", origin ?? "http://localhost")
    .replace("{host}", host ?? "localhost")
    .replace("{proto}", proto ?? "http");
  return { token, expires_at: new Date(expiresAt).toISOString(), url, path: config.sportsbook.socketPath };
};

const balanceOf = async (userId) => {
  const found = await wallet.balances(userId);
  return found ? wallet.round2(Number(found.wallet_balance) || 0) : null;
};

const applied = async (tx, extra = {}) => ({ status: true, data: { balance: await balanceOf(tx.user), ref: String(tx._id), ...extra } });
const refusal = (code, message) => ({ status: false, code, message });

const finish = (tx, patch) => SportsWalletTx.updateOne({ _id: tx._id }, { $set: patch });
const refuse = async (tx, code, message) => {
  await finish(tx, { status: "refused", code, message });
  return refusal(code, message);
};

// Everything here rests on two unique indexes (one instruction per tx_id, one
// record per bet). Mongoose builds indexes in the background, so the first
// instruction waits until they exist rather than trusting that they do.
let indexes;
const indexesReady = () => (indexes ??= Promise.all([SportsWalletTx.init(), SportsBet.init()]));

/**
 * Registers an instruction, or finds the earlier one with the same id.
 * Returns `{ tx, replay }`: `replay` is the answer to send when the
 * instruction was already handled (or is being handled right now).
 */
const begin = async (fields) => {
  await indexesReady();
  try {
    return { tx: await SportsWalletTx.create({ ...fields, status: "pending" }) };
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  const tx = await SportsWalletTx.findOne({ tx_id: fields.tx_id });
  if (tx.status === "applied") return { tx, replay: await applied(tx, { duplicate: true }) };
  if (tx.status === "refused") return { tx, replay: refusal(tx.code, tx.message) };
  // Still pending: either another request is applying it this moment, or an
  // earlier attempt was interrupted. The ledger entry carries the id, so it
  // says whether the money already moved.
  if (await WalletTransaction.exists({ ref: tx.tx_id })) {
    await finish(tx, { status: "applied" });
    return { tx, replay: await applied(tx, { duplicate: true }) };
  }
  if (Date.now() - tx.createdAt.getTime() < STALE_PENDING_MS) return { tx, replay: { busy: true } };
  return { tx }; // interrupted before any money moved: apply it now
};

/** The local record of a sportsbook bet (created with its first debit). */
const betRecord = (betId, userId, description) =>
  SportsBet.findOneAndUpdate({ ref: betId }, { $setOnInsert: { ref: betId, user: userId, description: description ?? "" } }, { upsert: true, new: true });

const tags = (bet, txId, note) => ({ game: GAME, bet: betRef("SportsBet", bet._id), note: note ?? bet.description, mainWallet: true, ref: txId });

const validUser = async (userId) => mongoose.isValidObjectId(userId) && Boolean(await User.exists({ _id: userId, is_deleted: { $ne: true } }));
const validAmount = (amount, allowZero = false) => Number.isFinite(amount) && (allowZero ? amount >= 0 : amount > 0) && Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6;

/** Takes a bet's stake (or the difference owed after a corrected result). */
const debit = async ({ tx_id, user_id, bet_id, amount, note }) => {
  const { tx, replay } = await begin({ tx_id, kind: "debit", user: mongoose.isValidObjectId(user_id) ? user_id : undefined, bet_ref: bet_id, amount });
  if (replay) return replay;
  if (!(await validUser(user_id))) return refuse(tx, "USER_NOT_FOUND", "Player not found.");
  if (!validAmount(amount)) return refuse(tx, "BAD_AMOUNT", "Invalid amount.");
  // A cancel that overtook its debit: the debit must never apply.
  if (await SportsWalletTx.exists({ kind: "cancel", target_tx_id: tx_id })) return refuse(tx, "CANCELLED", "This debit was cancelled.");

  const bet = await betRecord(bet_id, user_id, note);
  const taken = await wallet.debit(user_id, amount, "bet_amount", tags(bet, tx_id, note));
  if (!taken.status) {
    if (bet.amount === 0) await SportsBet.updateOne({ _id: bet._id, amount: 0 }, { $set: { status: "cancelled" } });
    return taken.voided ? refuse(tx, "BET_VOIDED", "This bet was voided.") : refuse(tx, "INSUFFICIENT_FUNDS", "Insufficient balance.");
  }
  await SportsBet.updateOne({ _id: bet._id }, { $inc: { amount }, $set: { status: "active" } });
  await finish(tx, { status: "applied" });
  return applied(tx);
};

/**
 * Pays a bet out. `kind` WIN is a winning payout, REFUND a returned stake
 * (void). An amount of 0 moves no money: it only closes a losing bet.
 */
const credit = async ({ tx_id, user_id, bet_id, amount, kind, note }) => {
  const { tx, replay } = await begin({ tx_id, kind: "credit", user: mongoose.isValidObjectId(user_id) ? user_id : undefined, bet_ref: bet_id, amount });
  if (replay) return replay;
  if (!(await validUser(user_id))) return refuse(tx, "USER_NOT_FOUND", "Player not found.");
  if (!validAmount(amount, true)) return refuse(tx, "BAD_AMOUNT", "Invalid amount.");

  const bet = await betRecord(bet_id, user_id, note);
  if (amount > 0) {
    const paid = await wallet.credit(user_id, amount, kind === "WIN" ? "winning_amount" : "bet_refund", true, tags(bet, tx_id, note));
    if (!paid.status) return refuse(tx, "USER_NOT_FOUND", "Player not found.");
  }
  await SportsBet.updateOne({ _id: bet._id }, { $inc: { payout: amount }, $set: { status: amount === 0 ? "lost" : kind === "WIN" ? "won" : "refunded" } });
  await finish(tx, { status: "applied" });
  return applied(tx);
};

/**
 * Withdraws a debit whose answer the sportsbook never received: paid back if
 * it was applied, blocked for good if it has not arrived yet.
 */
const cancel = async ({ tx_id, target_tx_id, user_id, bet_id }) => {
  const { tx, replay } = await begin({ tx_id, kind: "cancel", user: mongoose.isValidObjectId(user_id) ? user_id : undefined, bet_ref: bet_id, target_tx_id });
  if (replay) return replay;
  const target = await SportsWalletTx.findOne({ tx_id: target_tx_id, kind: "debit" });
  let refunded = false;
  if (target?.status === "pending") {
    // The debit is being applied right now; decide once it has finished.
    await SportsWalletTx.deleteOne({ _id: tx._id });
    return { busy: true };
  }
  if (target?.status === "applied" && !target.refunded_by) {
    const claimed = await SportsWalletTx.updateOne({ _id: target._id, refunded_by: null }, { $set: { refunded_by: tx_id } });
    if (claimed.modifiedCount) {
      const bet = await betRecord(target.bet_ref, target.user, "");
      await wallet.credit(target.user, target.amount, "bet_refund", true, tags(bet, tx_id, "Bet not placed"));
      await SportsBet.updateOne({ _id: bet._id }, { $inc: { payout: target.amount }, $set: { status: "cancelled" } });
      refunded = true;
    }
  }
  await finish(tx, { status: "applied", user: target?.user ?? tx.user });
  return { status: true, data: { balance: await balanceOf(target?.user ?? user_id), ref: String(tx._id), refunded } };
};

module.exports = { sessionToken, balanceOf, debit, credit, cancel };
