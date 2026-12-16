const RouletteBetting = require("../../../models/games/number-roulette/betting.model");
const RouletteCustomWinner = require("../../../models/games/number-roulette/custom-winner.model");
const RouletteRoom = require("../../../models/games/number-roulette/room.model");
const { drawWeighted, paidIn, rouletteMultiplier, rtpOf } = require("../shared/fair-odds");
const { payBets, singleFlight } = require("../shared/round-results");
const { roundCycle } = require("../shared/round-room");

const GAME_SLUG = "roulette_game";
const POCKETS = Array.from({ length: 37 }, (_, number) => number);

const rounds = roundCycle({
  key: "roulette",
  namespace: "roulette",
  slug: GAME_SLUG,
  Room: RouletteRoom,
  defaults: { room_timimer: 180, bet_close_timer: 150 },
  build: async () => ({ room_game_slug: GAME_SLUG }),
});

// A bet covering k numbers pays rtp x 37 / k (paid on what the player paid) when one comes up.
const winningsFor = (bet, rtp = 0.93) => paidIn(bet) * rouletteMultiplier(rtp, bet.choose_option_id.length);

// 0 is a real pocket here, so settled rounds are marked by `is_declared`.
const settleRound = async (roomId) => {
  const custom = await RouletteCustomWinner.findOne({ room_id: roomId }).select("option");
  // A fair spin (each pocket 1 in 37), or the admin's pick.
  const winner = custom && POCKETS.includes(custom.option) ? custom.option : drawWeighted(POCKETS);
  const round = await RouletteRoom.findOneAndUpdate({ _id: roomId, is_declared: false, voided: { $ne: true } }, { $set: { winner_option: winner, is_declared: true } }, { new: true });
  if (!round) return null;
  const rtp = await rtpOf("roulette");
  await payBets(RouletteBetting, { room_id: roomId, choose_option_id: winner }, (bet) => ({ winning_amt: winningsFor(bet, rtp) }));
  return { _id: round._id, winner_option: round.winner_option };
};

const declareResults = singleFlight(async () => {
  const due = await RouletteRoom.find({ winner_option: 0, is_declared: false, voided: { $ne: true }, room_bet_close_time: { $lte: Date.now() } }).select("_id");
  const data = [];
  for (const round of due) {
    const settled = await settleRound(round._id);
    if (settled) data.push(settled);
  }
  return { status: true, message: "Roulette result successfully declared", data };
});

module.exports = { rounds, declareResults, winningsFor, GAME_SLUG, POCKETS };
