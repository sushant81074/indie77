const { StatusCodes } = require("http-status-codes");

const { hasErrors, rejectForm } = require("../../../core/http");
const { withLock } = require("../../../core/keyed-lock");
const { distributeBetCommission } = require("../../../services/commission.service");
const wallet = require("../../../services/wallet.service");
const { betTags, newBetId } = require("../../../services/bets.service");
const Game = require("../../../models/game.model");
const { activeRoomFilter } = require("./round-room");

const BET_DEFAULTS = {
  multibet_status: false,
  min_betting_amount: 10,
  platform_charges_type: "%",
  platform_charges: 10,
  referral_bet_commission_status: false,
  referral_bet_commission_level: 3,
};

const gameSetting = async (filter) => {
  const game = await Game.findOne(filter).select("setting -_id");
  return { ...BET_DEFAULTS, ...(game?.setting ?? {}) };
};

const platformCharge = (amount, { platform_charges_type, platform_charges }) =>
  platform_charges_type === "%" ? wallet.round2(amount * (platform_charges / 100)) : wallet.round2(platform_charges);

// The shared amount / option / room checks, in the order players see them.
const betFormErrors = ({ amount, option, room }, available, isValidOption) => {
  const formErrors = {};
  if (!amount) formErrors.amount = "Amount is required.";
  else if (isNaN(Number(amount)) || amount <= 0) formErrors.amount = "Amount is not a valid.";
  else if (available < amount) formErrors.amount = "Balance insufficent to play game.";

  if (!option) formErrors.option = "Option is required.";
  else if (isNaN(Number(option)) || !isValidOption(Number(option))) formErrors.option = "Option is not a valid.";

  if (!room) formErrors.room = "Room is required.";
  else if (isNaN(Number(room))) formErrors.room = "Room is not a valid.";
  return formErrors;
};

/**
 * Places a bet on an open round of a table game.
 *
 * config:
 *   game            commission ledger name
 *   Room, Betting, RoomCommission
 *   settingFilter   (body) => Game filter for the bet settings
 *   isValidOption   (option) => boolean
 *   roomFilter      optional (body) => extra round filter (room_type)
 *   extraErrors     optional (body) => additional formErrors
 *   chargeOnBet     deduct the platform charge from the stake (default true)
 *   messageOf       optional (formErrors) => response message (default
 *                   "Validation Error occurs.")
 *
 * Bets for one player are serialized, so the one-bet-per-round rule and
 * the stake top-up for a repeated option can't race.
 */
const placeRoundBet = (config) => async (req, res) => {
  const userId = req.user.userId;
  const { option, amount, room } = req.body;
  const { Room, Betting, RoomCommission, chargeOnBet = true } = config;
  const reject = (formErrors) => rejectForm(res, formErrors, config.messageOf?.(formErrors));

  const available = await wallet.availableForBet(userId, amount);
  if (available === false) return res.status(StatusCodes.UNAUTHORIZED).json({ message: "Access Denied", status: false });

  const formErrors = { ...betFormErrors(req.body, available, config.isValidOption), ...(config.extraErrors?.(req.body) ?? {}) };
  if (hasErrors(formErrors)) return reject(formErrors);

  const setting = await gameSetting(config.settingFilter(req.body));
  if (setting.min_betting_amount > amount) {
    return reject({ amount: `Minimum bet amount is ₹ ${setting.min_betting_amount}.` });
  }

  return withLock(`bet:${userId}`, async () => {
    const now = Date.now();
    const round = await Room.findOne({ room_id: room, ...activeRoomFilter(now), ...(config.roomFilter?.(req.body) ?? {}) });
    if (!round) return reject({ room: "Room does not exit." });
    if (round.room_bet_close_time < now) return reject({ room: "Room has been close for betting." });

    const charge = chargeOnBet ? platformCharge(amount, setting) : 0;
    const stake = wallet.round2(amount - charge);

    const placed = await Betting.find({ user_id: userId, room_id: round._id });
    if (placed.length > 0 && !setting.multibet_status) return reject({ room: "Room has been already betting." });
    const sameOption = placed.find((bet) => bet.choose_option_id == option);

    // More chips on the same option join that option's bet.
    const betId = sameOption?._id ?? newBetId();
    const debit = await wallet.debit(userId, amount, "bet_amount", betTags(Betting, betId));
    if (!debit.status) return reject({ amount: debit.message });

    const betting = await Betting.findOneAndUpdate(
      { user_id: userId, room_id: round._id, choose_option_id: option },
      {
        $set: {
          room_id: round._id,
          user_id: userId,
          choose_option_id: option,
          bet_amount: wallet.round2(stake + (sameOption?.bet_amount ?? 0)),
          platform_service_amt: wallet.round2(charge + (sameOption?.platform_service_amt ?? 0)),
        },
        $setOnInsert: { _id: betId },
      },
      { upsert: true, new: true }
    );

    if (setting.referral_bet_commission_status) {
      await distributeBetCommission({
        game: config.game,
        bettorId: userId,
        betAmount: stake,
        maxLevels: setting.referral_bet_commission_level,
        roomId: round._id,
        RoomCommission,
      });
    }

    return res.status(StatusCodes.OK).json({ message: "Bet has been add successfully.", data: betting, status: true });
  });
};

module.exports = { placeRoundBet, gameSetting, platformCharge, betFormErrors, BET_DEFAULTS };
