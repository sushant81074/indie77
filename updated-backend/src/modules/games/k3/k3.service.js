const K3Betting = require("../../../models/games/k3/betting.model");
const K3CustomWinner = require("../../../models/games/k3/custom-winner.model");
const K3Option = require("../../../models/games/k3/option.model");
const K3Room = require("../../../models/games/k3/room.model");
const wallet = require("../../../services/wallet.service");
const { betTags } = require("../../../services/bets.service");
const { nextPeriod } = require("../shared/period");
const { singleFlight } = require("../shared/round-results");
const { roundCycle } = require("../shared/round-room");
const { OUTCOMES, betWins, describe, optionsHit, winChance } = require("./k3.rules");
const { drawWeighted, paidIn, rtpOf } = require("../shared/fair-odds");

const rounds = roundCycle({
  key: "k3",
  namespace: "k3",
  slug: "k3lotre",
  Room: K3Room,
  typed: true,
  defaults: { room_timimer: 180, bet_close_timer: 150 },
  build: async (roomType) => ({ room_period: await nextPeriod(K3Room, roomType) }),
});

const optionList = () => K3Option.find({}, { _id: 0, __v: 0, createdAt: 0, updatedAt: 0 }).lean();

/**
 * A fair roll of three dice; an admin's chosen option is honoured by
 * rolling among the outcomes that hit it.
 */
const chooseOutcome = (options, customOption) =>
  drawWeighted(OUTCOMES, () => 1, customOption ? (outcome) => optionsHit(outcome, options).includes(customOption) : null);

const settleRound = async (roomId, options) => {
  const [bets, custom] = await Promise.all([
    K3Betting.find({ room_id: roomId, refunded: { $ne: true } }).select("_id user_id bet_amount platform_service_amt choose_option_id select_format").lean(),
    K3CustomWinner.findOne({ room_id: roomId }).select("option"),
  ]);
  const outcome = chooseOutcome(options, custom?.option);
  const rtp = await rtpOf("k3");
  const round = await K3Room.findOneAndUpdate(
    { _id: roomId, "winner_option.0": { $exists: false }, voided: { $ne: true } },
    { $set: { winner_option: optionsHit(outcome, options), outcome } },
    { new: true }
  );
  if (!round) return null;

  const byId = new Map(options.map((option) => [option.id, option]));
  const facts = describe(outcome);
  for (const bet of bets) {
    const option = byId.get(bet.choose_option_id);
    if (!option || !betWins(option, bet.select_format, facts)) continue;
    // Fair odds: rtp / the bet's exact chance, on what the player paid.
    const winning = wallet.round2(paidIn(bet) * (rtp / winChance(option)));
    await K3Betting.updateOne({ _id: bet._id }, { $set: { winning_amt: winning } });
    if (winning > 0) await wallet.credit(bet.user_id, winning, "winning_amount", true, betTags(K3Betting, bet._id));
  }
  return { _id: round._id, winner_option: round.winner_option, outcome: round.outcome };
};

const declareResults = singleFlight(async () => {
  const due = await K3Room.find({ "winner_option.0": { $exists: false }, voided: { $ne: true }, room_bet_close_time: { $lte: Date.now() } }).select("_id");
  const data = [];
  if (due.length > 0) {
    const options = await optionList();
    for (const round of due) {
      const settled = await settleRound(round._id, options);
      if (settled) data.push(settled);
    }
  }
  return { status: true, message: "K3 Lotre result successfully declared", data };
});

module.exports = { rounds, declareResults };
