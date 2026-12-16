const wallet = require("../../../services/wallet.service");
const { betTags } = require("../../../services/bets.service");

const randomItem = (items) => items[Math.floor(Math.random() * items.length)];

/**
 * Per-option stake and potential payout for a round of a fixed-odds game:
 * one entry per option id (in order), using each option's `times`.
 */
const optionTotals = async ({ Betting, Option, roomId, optionIds }) => {
  const [bets, options] = await Promise.all([
    Betting.aggregate([
      { $match: { room_id: roomId } },
      { $group: { _id: "$choose_option_id", total_bet_amount: { $sum: "$bet_amount" } } },
    ]),
    Option.find({}, { _id: 0, id: 1, times: 1 }),
  ]);
  const timesOf = new Map(options.map((option) => [option.id, option.times ?? 0]));
  const stakeOf = new Map(bets.map((bet) => [bet._id, bet.total_bet_amount]));
  return optionIds.map((optionId) => {
    const total_bet_amount = stakeOf.get(optionId) ?? 0;
    const option_times = timesOf.get(optionId) ?? 0;
    return { option_id: optionId, total_bet_amount, total_winner_amount: total_bet_amount * option_times, option_times };
  });
};

// The option that pays out least (ties broken at random): the house pick.
const lowestPayout = (entries, payoutOf = (entry) => entry.total_winner_amount) => {
  const lowest = Math.min(...entries.map(payoutOf));
  return randomItem(entries.filter((entry) => payoutOf(entry) === lowest));
};

/**
 * Marks the round's winner unless someone already did, so a round is only
 * ever settled once even if two result runs overlap. Returns the updated
 * round, or null when it was already settled.
 */
const claimRound = (Room, roomId, fields) =>
  Room.findOneAndUpdate({ _id: roomId, winner_option: 0, voided: { $ne: true } }, { $set: fields }, { new: true });

/**
 * Pays every bet matching `filter`: winning_amt = stake × times (or what
 * `amountOf(bet)` returns) and the winnings go to the player's wallet.
 */
const payBets = async (Betting, filter, amountOf) => {
  // Refunded bets (the game was switched off) are never paid.
  const bets = await Betting.find({ ...filter, refunded: { $ne: true } }).select("_id user_id bet_amount platform_service_amt choose_option_id");
  for (const bet of bets) {
    const result = typeof amountOf === "function" ? amountOf(bet) : { winning_amt: bet.bet_amount * amountOf };
    const winning = wallet.round2(result.winning_amt);
    const paid = await Betting.updateOne({ _id: bet._id, refunded: { $ne: true } }, { $set: { ...result, winning_amt: winning } });
    if (winning > 0 && paid.matchedCount > 0) await wallet.credit(bet.user_id, winning, "winning_amount", true, betTags(Betting, bet._id));
  }
  return bets.length;
};

/**
 * Runs a game's periodic result job without overlapping itself: a run that
 * is still busy when the next tick fires makes that tick a no-op.
 */
const singleFlight = (task) => {
  let running = null;
  return () => {
    if (!running) running = Promise.resolve().then(task).finally(() => (running = null));
    return running;
  };
};

module.exports = { randomItem, optionTotals, lowestPayout, claimRound, payBets, singleFlight };
