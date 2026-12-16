const mongoose = require("mongoose");

const { withLock } = require("../core/keyed-lock");
const BetVoid = require("../models/bet-void.model");
const User = require("../models/user.model");
const WalletTransaction = require("../models/wallet-transaction.model");

// Credits of these types go to the bonus wallet; everything else to main.
const BONUS_TYPES = ["bonus", "referral", "referal", "bet_commission", "fund_bonus", "fund_commission", "winning_commission"];

// Up to this share of a bet may be paid from the bonus wallet.
const BONUS_SHARE_PER_BET = 0.1;

// Rounds to the paisa, half up, on the number's decimal value: 23.895 is
// 23.90. (`toFixed` rounds the binary approximation, so 23.895 came out
// 23.89 and about one payout in 500 on a paisa boundary was short a paisa.)
const round2 = (value) => {
  const number = Number(parseFloat(value));
  if (!Number.isFinite(number)) return NaN;
  const sign = number < 0 ? -1 : 1;
  const rounded = Number(`${Math.round(Number(`${Math.abs(number)}e2`))}e-2`);
  return sign * rounded || 0;
};

// Server-side "field = round(field ± amount, 2)", applied atomically so
// concurrent bets and payouts can never overwrite each other's change.
// Amounts are rounded to cents first, so the stored balance and the one
// computed here always agree (a sum of cents never lands on a half cent).
const shift = (field, delta) => ({ $round: [{ $add: [{ $ifNull: [`$${field}`, 0] }, delta] }, 2] });

const record = (user, entries, options = {}) =>
  WalletTransaction.insertMany(
    entries.map((entry) => ({
      user_id: user._id,
      is_withdrawable: false,
      ...(options.game ? { game: options.game } : {}),
      ...(options.bet ? { bet: options.bet } : {}),
      ...(options.note ? { note: options.note } : {}),
      ...(options.ref ? { ref: options.ref } : {}),
      ...entry,
    })),
  );

/**
 * Money that belongs to a bet (`options.bet`, "<model>:<id>") moves one entry
 * at a time per bet, and never after the bet is voided: a late win, refund
 * or extra stake on a voided bet is skipped/refused, so a voided bet always
 * nets to exactly zero. (The void itself passes `options.voiding`.)
 */
const forBet = (options, onVoided, task) => {
  // The void holds this bet's lock itself while it posts its entries.
  if (!options.bet || options.voiding) return task();
  return withLock(`ledger-bet:${options.bet}`, async () => {
    if (!options.voiding && (await BetVoid.exists({ bet: options.bet }))) return onVoided();
    return task();
  });
};
const VOIDED = { status: false, voided: true, message: "This bet was voided." };

const balances = async (userId) => {
  const user = await User.findOne({ _id: userId }).select("wallet_balance bonus_wallet_balance");
  return user ? { wallet_balance: user.wallet_balance, bonus_wallet_balance: user.bonus_wallet_balance } : false;
};

/**
 * How much of `betAmount` the player can cover: the full amount if the main
 * wallet (plus up to 10% from bonus) suffices, otherwise what is available.
 * Returns false for an unknown user.
 */
const availableForBet = async (userId, betAmount) => {
  const amount = Number(betAmount);
  const user = await User.findOne({ _id: userId }).select("wallet_balance bonus_wallet_balance");
  if (!user) return false;
  const wallet = Number(user.wallet_balance) || 0;
  const bonus = Number(user.bonus_wallet_balance) || 0;
  if (wallet >= amount) return amount;
  const usableBonus = Math.min(bonus, amount * BONUS_SHARE_PER_BET);
  return wallet + usableBonus >= amount ? amount : wallet + usableBonus;
};

// Withdrawable = withdrawable credits minus every debit.
const withdrawableBalance = async (userId) => {
  const [totals] = await WalletTransaction.aggregate([
    { $match: { user_id: new mongoose.Types.ObjectId(userId) } },
    {
      $group: {
        _id: null,
        credits: {
          $sum: { $cond: [{ $and: [{ $eq: ["$amount_type", "cr"] }, { $eq: ["$is_withdrawable", true] }] }, "$amount", 0] },
        },
        debits: { $sum: { $cond: [{ $eq: ["$amount_type", "dr"] }, "$amount", 0] } },
      },
    },
  ]);
  return totals ? (totals.credits || 0) - (totals.debits || 0) : 0;
};

// `options.mainWallet` / `options.bonusWallet` force a wallet whatever the transaction type;
// `options.note` / `options.game` are shown on the player's statement.
// `options.bet` / `options.game` tag the entry (see forBet).
const credit = (userId, rawAmount, transactionType, isWithdrawable = false, options = {}) =>
  forBet(options, () => ({ ...VOIDED, status: true, skipped: true }), () => creditNow(userId, rawAmount, transactionType, isWithdrawable, options));

const creditNow = async (userId, rawAmount, transactionType, isWithdrawable, options) => {
  const amount = Number(rawAmount);
  const cents = round2(amount);
  const bonus = Boolean(options.bonusWallet) || (!options.mainWallet && BONUS_TYPES.includes(transactionType));
  const field = bonus ? "bonus_wallet_balance" : "wallet_balance";

  const before = await User.findOneAndUpdate({ _id: userId }, [{ $set: { [field]: shift(field, cents) } }], { new: false });
  if (!before) return { status: false, message: "User not valid." };

  const balanceBefore = round2(Number(before[field]) || 0);
  const balanceAfter = round2(balanceBefore + cents);
  const walletType = bonus ? "bonus" : "main";
  await record(before, [
    {
      amount_type: "cr",
      amount,
      balance_before: balanceBefore,
      balance_after: balanceAfter,
      transaction_type: transactionType,
      is_withdrawable: isWithdrawable,
      wallet_type: walletType,
    },
  ], options);
  return { status: true, message: "Transaction Added", balance: balanceAfter, wallet_type: walletType };
};

/**
 * Debits the main wallet. Bets may top up from the bonus wallet (at most 10%
 * of the bet), emptying the main wallet first. The balance check and the
 * update happen in one conditional write.
 */
const debit = (userId, rawAmount, transactionType, options = {}) => forBet(options, () => VOIDED, () => debitNow(userId, rawAmount, transactionType, options));

const debitNow = async (userId, rawAmount, transactionType, options) => {
  const amount = round2(Number(rawAmount));

  const fromMain = await User.findOneAndUpdate(
    { _id: userId, wallet_balance: { $gte: amount } },
    [{ $set: { wallet_balance: shift("wallet_balance", -amount) } }],
    { new: false },
  );
  if (fromMain) {
    const before = Number(fromMain.wallet_balance) || 0;
    const after = round2(before - amount);
    await record(fromMain, [
      { amount_type: "dr", amount, balance_before: before, balance_after: after, transaction_type: transactionType, wallet_type: "main" },
    ], options);
    return { status: true, message: "Transaction Added", balance: after };
  }

  if (transactionType === "bet_amount" && !options.mainWallet) {
    const fromBoth = await User.findOneAndUpdate(
      {
        _id: userId,
        $expr: {
          $gte: [{ $add: [{ $ifNull: ["$wallet_balance", 0] }, { $min: [amount * BONUS_SHARE_PER_BET, { $ifNull: ["$bonus_wallet_balance", 0] }] }] }, amount],
        },
      },
      [
        {
          $set: {
            bonus_wallet_balance: {
              $round: [{ $subtract: [{ $ifNull: ["$bonus_wallet_balance", 0] }, { $subtract: [amount, { $ifNull: ["$wallet_balance", 0] }] }] }, 2],
            },
            wallet_balance: 0,
          },
        },
      ],
      { new: false },
    );
    if (fromBoth) {
      const wallet = Number(fromBoth.wallet_balance) || 0;
      const bonus = Number(fromBoth.bonus_wallet_balance) || 0;
      const bonusUsed = amount - wallet;
      const bonusAfter = round2(bonus - bonusUsed);
      const entries = [];
      if (wallet > 0) {
        entries.push({ amount_type: "dr", amount: wallet, balance_before: wallet, balance_after: 0, transaction_type: transactionType, wallet_type: "main" });
      }
      if (bonusUsed > 0) {
        entries.push({
          amount_type: "dr",
          amount: bonusUsed,
          balance_before: bonus,
          balance_after: bonusAfter,
          transaction_type: transactionType,
          wallet_type: "bonus",
        });
      }
      await record(fromBoth, entries, options);
      return { status: true, message: "Transaction Added", balance: { wallet_balance: 0, bonus_wallet_balance: bonusAfter } };
    }
  }

  if (!(await User.exists({ _id: userId }))) return { status: false, message: "User not valid." };
  return { status: false, message: "Insufficient Balance." };
};

/**
 * Takes several bets' stakes, each its own entry tagged with its own bet
 * (`parts: [{ amount, options }]`). If one fails, those already taken are
 * given back and the result says why; otherwise `{ status: true, balance }`.
 */
const debitEach = async (userId, parts, transactionType = "bet_amount") => {
  const taken = [];
  let last;
  for (const part of parts) {
    last = await debit(userId, part.amount, transactionType, part.options);
    if (!last.status) {
      for (const done of taken) await credit(userId, done.amount, "bet_refund", true, { ...done.options, mainWallet: true });
      return last;
    }
    taken.push(part);
  }
  return last ?? { status: false, message: "Nothing to bet." };
};

const TRANSACTION_TYPES = WalletTransaction.schema.path("transaction_type").enumValues;

module.exports = { TRANSACTION_TYPES, balances, availableForBet, withdrawableBalance, credit, debit, debitEach, round2 };
