const CarRouletteBetting = require("../../../models/games/car-roulette/betting.model");
const CarRouletteCustomWinner = require("../../../models/games/car-roulette/custom-winner.model");
const CarRouletteRoom = require("../../../models/games/car-roulette/room.model");
const { CAR_MULTIPLIERS, drawWeighted, paidIn, rtpOf } = require("../shared/fair-odds");
const { claimRound, payBets, singleFlight } = require("../shared/round-results");
const { roundCycle } = require("../shared/round-room");

const OPTION_IDS = [1, 2, 3, 4, 5, 6, 7, 8];

const rounds = roundCycle({
  key: "car-roulette",
  namespace: "carRoulette",
  slug: "car_roulette",
  Room: CarRouletteRoom,
  defaults: { room_timimer: 60, bet_close_timer: 45, display_result_timer: 50 },
});

const settleRound = async (roomId) => {
  // A fair spin: each car wins 1 in its multiplier (or the admin's pick) and pays rtp x it.
  const custom = await CarRouletteCustomWinner.findOne({ room_id: roomId }).select("option");
  const winner = custom && OPTION_IDS.includes(custom.option) ? custom.option : drawWeighted(OPTION_IDS, (id) => 1 / CAR_MULTIPLIERS[id]);
  const pick = { option_id: winner, option_times: (await rtpOf("car-roulette")) * CAR_MULTIPLIERS[winner] };

  const round = await claimRound(CarRouletteRoom, roomId, { winner_option: pick.option_id });
  if (!round) return null;
  await payBets(CarRouletteBetting, { room_id: roomId, choose_option_id: pick.option_id }, (bet) => ({ winning_amt: paidIn(bet) * pick.option_times }));
  return { _id: round._id, winner_option: round.winner_option };
};

// Car Roulette rounds are settled once the result display time arrives.
const declareResults = singleFlight(async () => {
  const due = await CarRouletteRoom.find({ winner_option: 0, voided: { $ne: true }, result_display_time: { $lte: Date.now() } }).select("_id");
  const data = [];
  for (const round of due) {
    const settled = await settleRound(round._id);
    if (settled) data.push(settled);
  }
  return { status: true, message: "Car Roulette result successfully declared", data };
});

module.exports = { rounds, declareResults };
