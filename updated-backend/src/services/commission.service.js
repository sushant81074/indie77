const CommissionLevel = require("../models/commission-level.model");
const User = require("../models/user.model");
const UserCommission = require("../models/user-commission.model");
const { credit, round2 } = require("./wallet.service");

/**
 * Referral commission on a bet: walks up the referral chain (players store
 * their referrer's code in `referred_by`) for `maxLevels` levels, credits
 * each referrer's bonus wallet with the level's percentage of `betAmount`,
 * and records the payout in the game's commission collection and in the
 * shared commission ledger.
 */
const distributeBetCommission = async ({ game, bettorId, betAmount, maxLevels, roomId, RoomCommission }) => {
  if (!(maxLevels > 0)) return [];
  const bettor = await User.findOne({ _id: bettorId }).select("referred_by");
  if (!bettor?.referred_by) return [];

  // Only levels switched on pay out (as with deposit commission).
  const levels = await CommissionLevel.find({ status: true }).select("level commission -_id");
  const paid = [];
  let referralCode = bettor.referred_by;

  for (let level = 1; level <= maxLevels && referralCode; level += 1) {
    const referrer = await User.findOne({ referral_code: referralCode }).select("referred_by _id");
    if (!referrer) break;

    const setting = levels.find((entry) => entry.level == level);
    if (setting) {
      const amount = round2(betAmount * (setting.commission / 100));
      await credit(referrer._id, amount, "bet_commission");
      const entry = { room_id: roomId, user_id: referrer._id, level, betAmount, commission_amount: amount };
      if (RoomCommission) await RoomCommission.create(entry);
      await UserCommission.create({
        gameName: game,
        user_id: referrer._id,
        level,
        commission_amount: amount,
        commission_by: bettorId,
        betAmount,
        isSettled: true,
      });
      paid.push(entry);
    }
    referralCode = referrer.referred_by;
  }
  return paid;
};

module.exports = { distributeBetCommission };
