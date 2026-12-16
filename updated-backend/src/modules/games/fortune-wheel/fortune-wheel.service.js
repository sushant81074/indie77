const FortuneWheelBetting = require("../../../models/games/fortune-wheel/betting.model");
const FortuneWheelCustomWinner = require("../../../models/games/fortune-wheel/custom-winner.model");
const FortuneWheelOption = require("../../../models/games/fortune-wheel/option.model");
const FortuneWheelRoom = require("../../../models/games/fortune-wheel/room.model");
const { NUMBERS, numbersFor } = require("../shared/color-wheel");
const { drawWeighted, paidIn, rtpOf, wheelOdds } = require("../shared/fair-odds");
const { claimRound, payBets, singleFlight } = require("../shared/round-results");
const { roundCycle } = require("../shared/round-room");

// Fortune Wheel has no live countdown; clients poll the room.
const rounds = roundCycle({
  key: "fortune-wheel",
  slug: "fortune_wheel_game",
  Room: FortuneWheelRoom,
  defaults: { room_timimer: 180, bet_close_timer: 150 },
});

// A fair spin (each number 1 in 10, or among the admin's pick), paid at fair
// odds on what each player paid.
const settleRound = async (roomId, numbers) => {
  const custom = await FortuneWheelCustomWinner.findOne({ room_id: roomId }).select("option");
  const allowed = custom ? numbersFor(custom.option, numbers) : null;
  const winner = drawWeighted(numbers, () => 1, allowed?.length ? (option) => allowed.includes(option.id) : null).id;

  const round = await claimRound(FortuneWheelRoom, roomId, { winner_option: winner });
  if (!round) return null;
  const table = wheelOdds(numbers, await rtpOf("fortune-wheel")).table(numbers.find((option) => option.id === winner));
  await payBets(FortuneWheelBetting, { room_id: roomId, choose_option_id: { $in: [...table.keys()] } }, (bet) => ({
    winning_amt: paidIn(bet) * table.get(bet.choose_option_id),
  }));
  return { _id: round._id, winner_option: round.winner_option };
};

const declareResults = singleFlight(async () => {
  const due = await FortuneWheelRoom.find({ winner_option: 0, voided: { $ne: true }, room_bet_close_time: { $lte: Date.now() } }).select("_id");
  const data = [];
  if (due.length > 0) {
    const numbers = await FortuneWheelOption.find({ id: { $in: NUMBERS } }).select("id color_values").lean();
    for (const round of due) {
      const settled = await settleRound(round._id, numbers);
      if (settled) data.push(settled);
    }
  }
  return { status: true, message: "Color prediction result successfully declared", data };
});

module.exports = { rounds, declareResults };
