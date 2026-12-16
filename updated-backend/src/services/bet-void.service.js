const mongoose = require("mongoose");

const { withLock } = require("../core/keyed-lock");
const BetVoid = require("../models/bet-void.model");
const User = require("../models/user.model");
const WalletTransaction = require("../models/wallet-transaction.model");
const { claimOpen, gameName, loadBet } = require("./bets.service");
const wallet = require("./wallet.service");

// A void has one of two modes:
//
// "refund" (the default) puts the player's wallet back exactly as if the bet
// had never been placed, whatever state it was in:
//
// - still open (round not settled, flight in the air, game in progress): it
//   is claimed so its game can never settle or pay it, and the stake comes back;
// - lost: the stake comes back;
// - won: the win above the stake is taken back (refused if the player no
//   longer has it; the admin can adjust the balance by hand first).
//
// "forfeit" takes everything the bet ever paid the player (stake returned
// plus winnings) and gives nothing back: the stake stays lost too. A lost
// bet only gets marked voided; an open one is stopped and its stake kept.
//
// The amounts come from the bet's own wallet entries, per wallet (a stake
// partly paid from the bonus wallet goes back there). After the void, the
// wallet refuses any further money on that bet (wallet.service forBet), so a
// voided bet always nets to zero. One void per bet (unique index).
const REASON_MAX = 300;
const MODES = ["refund", "forfeit"];

/** Per-wallet totals of a bet's entries so far (the void's own excluded). */
const totalsOf = async (ref) => {
  const rows = await WalletTransaction.find({ bet: ref, transaction_type: { $ne: "bet_void" } })
    .select("amount amount_type wallet_type user_id")
    .lean();
  const sum = { staked: 0, returned: 0, net: { main: 0, bonus: 0 }, paid: { main: 0, bonus: 0 }, users: new Set() };
  for (const row of rows) {
    const amount = Number(row.amount) || 0;
    const signed = row.amount_type === "cr" ? amount : -amount;
    const pocket = row.wallet_type === "bonus" ? "bonus" : "main";
    sum.net[pocket] += signed;
    if (row.amount_type === "cr") sum.paid[pocket] += amount;
    if (row.amount_type === "cr") sum.returned += amount;
    else sum.staked += amount;
    sum.users.add(String(row.user_id));
  }
  sum.staked = wallet.round2(sum.staked);
  sum.returned = wallet.round2(sum.returned);
  sum.net.main = wallet.round2(sum.net.main);
  sum.net.bonus = wallet.round2(sum.net.bonus);
  sum.paid.main = wallet.round2(sum.paid.main);
  sum.paid.bonus = wallet.round2(sum.paid.bonus);
  sum.entries = rows.length;
  return sum;
};

/** What a void in `mode` moves per wallet: + paid to the player, - taken back. */
const owedFor = (totals, mode) =>
  mode === "forfeit"
    ? { main: wallet.round2(-totals.paid.main) || 0, bonus: wallet.round2(-totals.paid.bonus) || 0 }
    : { main: wallet.round2(-totals.net.main) || 0, bonus: wallet.round2(-totals.net.bonus) || 0 };

/**
 * What voiding `ref` would do, without doing it:
 * `{ bet, game, game_name, user, staked, returned, adjustment, modes: { refund, forfeit }, voided }`
 * (each `{ main, bonus }`: + paid back to the player, - taken back;
 * `adjustment` is the refund mode's). Error: `{ error }`.
 */
const previewVoid = async (ref) => {
  const bet = await loadBet(ref);
  if (bet?.kind === "SportsBet") return { error: "Sports bets are voided from the Sports section.", status: 400 };
  if (!bet) return { error: "Bet not found." };
  const existing = await BetVoid.findOne({ bet: ref }).populate("admin", "name").lean();
  const totals = await totalsOf(ref);
  if (!totals.entries && !existing) return { error: "This bet has no wallet entries to void (it was placed before bet tracking)." };
  return {
    bet: ref,
    game: bet.game,
    game_name: gameName(bet.game),
    user: bet.user,
    staked: totals.staked,
    returned: totals.returned,
    adjustment: owedFor(totals, "refund"),
    modes: { refund: owedFor(totals, "refund"), forfeit: owedFor(totals, "forfeit") },
    voided: existing ? { at: existing.createdAt, reason: existing.reason, mode: existing.mode ?? "refund", by: existing.admin?.name ?? null } : null,
  };
};

/**
 * Voids a bet. Returns `{ data }` with what moved, or `{ error, status }`.
 */
const voidBet = async ({ ref, reason, mode = "refund", adminId = null, ip = null }) => {
  if (!MODES.includes(mode)) return { error: "Choose how to void: refund or forfeit.", status: 400 };
  const text = String(reason ?? "").trim();
  if (text.length < 3) return { error: "Give a reason (at least 3 characters).", status: 400 };
  if (text.length > REASON_MAX) return { error: `Keep the reason under ${REASON_MAX} characters.`, status: 400 };
  const bet = await loadBet(ref);
  if (bet?.kind === "SportsBet") return { error: "Sports bets are voided from the Sports section.", status: 400 };
  if (!bet) return { error: "Bet not found.", status: 404 };

  // Same lock the wallet takes for this bet's money: nothing moves on it meanwhile.
  return withLock(`ledger-bet:${ref}`, async () => {
    if (await BetVoid.exists({ bet: ref })) return { error: "This bet is already voided.", status: 409 };
    // Stop it settling first, so its game can't pay it after we count it.
    const wasOpen = await claimOpen(ref);
    const totals = await totalsOf(ref);
    if (!totals.entries) return { error: "This bet has no wallet entries to void (it was placed before bet tracking).", status: 400 };
    if (totals.users.size !== 1 || !totals.users.has(bet.user)) return { error: "This bet's entries don't match its player; void refused.", status: 409 };

    const owed = owedFor(totals, mode);
    // Bets are only ever paid to the main wallet; anything else needs a person to look.
    if (owed.bonus < 0) return { error: "This bet paid into the bonus wallet; void refused, adjust it by hand.", status: 409 };
    const forfeit = mode === "forfeit";
    const tags = { game: bet.game, bet: ref, voiding: true, note: `${forfeit ? "Bet voided, stake and winnings forfeited" : "Bet voided"}: ${text}` };

    // Taking money back comes first: if the player no longer has it, nothing changes.
    if (owed.main < 0) {
      const took = await wallet.debit(bet.user, -owed.main, "bet_void", { ...tags, mainWallet: true });
      if (!took.status) {
        const balance = (await User.findById(bet.user).select("wallet_balance").lean())?.wallet_balance ?? 0;
        const what = forfeit ? `was paid ₹${(-owed.main).toFixed(2)} on this bet` : `won ₹${(-owed.main).toFixed(2)} on this bet`;
        return {
          error: `The player ${what} but has ₹${Number(balance).toFixed(2)} now; adjust their balance first or leave the bet.`,
          status: 409,
        };
      }
    }
    try {
      await BetVoid.create({
        bet: ref,
        user: bet.user,
        game: bet.game,
        reason: text,
        mode,
        staked: totals.staked,
        returned: totals.returned,
        adjustment: owed,
        was_open: wasOpen,
        admin: adminId,
        ip,
      });
    } catch (error) {
      // Voided at the same moment by another server: give back what we took.
      if (owed.main < 0) await wallet.credit(bet.user, -owed.main, "bet_void", true, { ...tags, mainWallet: true, note: "Duplicate void reversed" });
      if (error.code === 11000) return { error: "This bet is already voided.", status: 409 };
      throw error;
    }
    if (owed.main > 0) await wallet.credit(bet.user, owed.main, "bet_void", true, { ...tags, mainWallet: true });
    if (owed.bonus > 0) await wallet.credit(bet.user, owed.bonus, "bet_void", false, { ...tags, bonusWallet: true });
    // (Bonus wins don't exist: wins always go to the main wallet.)

    return {
      data: {
        bet: ref,
        game: bet.game,
        game_name: gameName(bet.game),
        was_open: wasOpen,
        mode,
        staked: totals.staked,
        returned: totals.returned,
        adjustment: owed,
      },
    };
  });
};

/** Voids by bet reference, refusing a bet that isn't `userId`'s (when given). */
const voidPlayersBet = async ({ userId, ...rest }) => {
  const bet = await loadBet(rest.ref);
  if (bet?.kind === "SportsBet") return { error: "Sports bets are voided from the Sports section.", status: 400 };
  if (!bet) return { error: "Bet not found.", status: 404 };
  if (userId && mongoose.isValidObjectId(userId) && bet.user !== String(userId)) return { error: "That bet belongs to another player.", status: 400 };
  return voidBet(rest);
};

module.exports = { voidBet, voidPlayersBet, previewVoid, totalsOf, owedFor, MODES };
