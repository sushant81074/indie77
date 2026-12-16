const ZooRouletteBetting = require("../../../models/games/zoo-roulette/betting.model");
const ZooRouletteCustomWinner = require("../../../models/games/zoo-roulette/custom-winner.model");
const ZooRouletteRoom = require("../../../models/games/zoo-roulette/room.model");
const { ZOO_CHANCES: chance, drawWeighted, paidIn, rtpOf } = require("../shared/fair-odds");
const { claimRound, payBets, singleFlight } = require("../shared/round-results");
const { roundCycle } = require("../shared/round-room");

// Track results 1-9 (shark is 9); 10 and 11 are group bets on beasts
// (monkey, rabbit, tiger, panda, and shark) and birds (pigeon, parrot,
// eagle, peacock), each paying rtp / its chance.
const ANIMALS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const BEAST = 10;
const BIRD = 11;
const GROUPS = { [BEAST]: [5, 6, 7, 8, 9], [BIRD]: [1, 2, 3, 4] };

const rounds = roundCycle({
  key: "zoo-roulette",
  namespace: "zooRoulette",
  slug: "zoo_roulette",
  Room: ZooRouletteRoom,
  defaults: { room_timimer: 60, bet_close_timer: 45, display_result_timer: 50 },
});

const groupOf = (animal) => Number(Object.keys(GROUPS).find((group) => GROUPS[group].includes(animal)));

// A fair spin: animals weighted by 1 / their classic multiplier (or among the
// admin's pick, an animal or a group); each bet pays rtp / its chance on
// what the player paid, group bets included.
const settleRound = async (roomId) => {
  const custom = await ZooRouletteCustomWinner.findOne({ room_id: roomId }).select("option");
  const allowed = custom ? (GROUPS[custom.option] ?? (ANIMALS.includes(custom.option) ? [custom.option] : null)) : null;
  const winner = drawWeighted(ANIMALS, (a) => chance[a], allowed ? (a) => allowed.includes(a) : null);

  const round = await claimRound(ZooRouletteRoom, roomId, { winner_option: winner });
  if (!round) return null;
  const rtp = await rtpOf("zoo-roulette");
  await payBets(ZooRouletteBetting, { room_id: roomId, choose_option_id: winner }, (bet) => ({ winning_amt: paidIn(bet) * (rtp / chance[winner]) }));
  const group = groupOf(winner);
  if (group) await payBets(ZooRouletteBetting, { room_id: roomId, choose_option_id: group }, (bet) => ({ winning_amt: paidIn(bet) * (rtp / chance[group]) }));
  return { _id: round._id, winner_option: round.winner_option };
};

const declareResults = singleFlight(async () => {
  const due = await ZooRouletteRoom.find({ winner_option: 0, voided: { $ne: true }, result_display_time: { $lte: Date.now() } }).select("_id");
  const data = [];
  for (const round of due) {
    const settled = await settleRound(round._id);
    if (settled) data.push(settled);
  }
  return { status: true, message: "Zoo Roulette result successfully declared", data };
});

module.exports = { rounds, declareResults, ANIMALS };
