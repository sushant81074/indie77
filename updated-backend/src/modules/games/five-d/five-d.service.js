const FiveDBetting = require("../../../models/games/five-d/betting.model");
const FiveDCustomWinner = require("../../../models/games/five-d/custom-winner.model");
const FiveDOption = require("../../../models/games/five-d/option.model");
const FiveDRoom = require("../../../models/games/five-d/room.model");
const wallet = require("../../../services/wallet.service");
const { betTags } = require("../../../services/bets.service");
const { nextPeriod } = require("../shared/period");
const { singleFlight } = require("../shared/round-results");
const { roundCycle } = require("../shared/round-room");
const random = require("../../../core/random");
const { paidIn, rtpOf } = require("../shared/fair-odds");
const { fairDraw, optionsHit, winChance } = require("./five-d.rules");

const rounds = roundCycle({
  key: "five-d",
  namespace: "fived",
  slug: "fived",
  Room: FiveDRoom,
  typed: true,
  defaults: { room_timimer: 180, bet_close_timer: 150 },
  build: async (roomType) => ({ room_period: await nextPeriod(FiveDRoom, roomType) }),
});

const settleRound = async (roomId, options) => {
  const custom = await FiveDCustomWinner.findOne({ room_id: roomId }).select("option");
  const required = custom ? options.find((option) => option.id === custom.option) : null;
  // A fair draw (an admin's chosen option: a fair draw among those hitting it).
  const digits = fairDraw(required, () => random.integer(0, 9));
  const winners = optionsHit(digits, options);

  const round = await FiveDRoom.findOneAndUpdate(
    { _id: roomId, "winner_option.0": { $exists: false }, voided: { $ne: true } },
    { $set: { winner_option: winners, outcome: digits } },
    { new: true }
  );
  if (!round) return null;

  const rtp = await rtpOf("five-d");
  const byId = new Map(options.map((option) => [option.id, option]));
  const bets = await FiveDBetting.find({ room_id: roomId, choose_option_id: { $in: winners }, refunded: { $ne: true } }).select("_id user_id bet_amount platform_service_amt choose_option_id");
  for (const bet of bets) {
    const winning = wallet.round2(paidIn(bet) * (rtp / winChance(byId.get(bet.choose_option_id))));
    await FiveDBetting.updateOne({ _id: bet._id }, { $set: { winning_amt: winning } });
    if (winning > 0) await wallet.credit(bet.user_id, winning, "winning_amount", true, betTags(FiveDBetting, bet._id));
  }
  return { _id: round._id, winner_option: round.winner_option, outcome: round.outcome };
};

const declareResults = singleFlight(async () => {
  const due = await FiveDRoom.find({ "winner_option.0": { $exists: false }, voided: { $ne: true }, room_bet_close_time: { $lte: Date.now() } }).select("_id");
  const data = [];
  if (due.length > 0) {
    const options = await FiveDOption.find({}).select("id option_name option_value times").lean();
    for (const round of due) {
      const settled = await settleRound(round._id, options);
      if (settled) data.push(settled);
    }
  }
  return { status: true, message: "5D result successfully declared", data };
});

module.exports = { rounds, declareResults };
