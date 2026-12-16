const SevenUpDownBetting = require("../../../models/games/seven-up-down/betting.model");
const SevenUpDownCustomWinner = require("../../../models/games/seven-up-down/custom-winner.model");
const SevenUpDownRoom = require("../../../models/games/seven-up-down/room.model");
const { SEVEN_CHANCES, drawWeighted, paidIn, rtpOf } = require("../shared/fair-odds");
const { claimRound, payBets, randomItem, singleFlight } = require("../shared/round-results");
const { roundCycle } = require("../shared/round-room");

const SEVEN_DOWN = 1;
const SEVEN_UP = 2;
const SEVEN = 3;
const OPTION_IDS = [SEVEN_DOWN, SEVEN_UP, SEVEN];

const rounds = roundCycle({
  key: "seven-up-down",
  namespace: "sevenUpDown",
  slug: "seven_up_and_down",
  Room: SevenUpDownRoom,
  defaults: { room_timimer: 30, bet_close_timer: 25 },
});

// Every two-dice roll, grouped by outcome (below 7, above 7, exactly 7).
const ROLLS = { [SEVEN_DOWN]: [], [SEVEN_UP]: [], [SEVEN]: [] };
for (let firstDice = 1; firstDice <= 6; firstDice += 1) {
  for (let secondDice = 1; secondDice <= 6; secondDice += 1) {
    const sum = firstDice + secondDice;
    const outcome = sum < 7 ? SEVEN_DOWN : sum > 7 ? SEVEN_UP : SEVEN;
    ROLLS[outcome].push({ firstDice, secondDice });
  }
}

const settleRound = async (roomId) => {
  // A fair roll (down / up 15 in 36, seven 6 in 36), or the admin's pick.
  const custom = await SevenUpDownCustomWinner.findOne({ room_id: roomId }).select("option");
  const winner = custom && OPTION_IDS.includes(custom.option) ? custom.option : drawWeighted(OPTION_IDS, (id) => SEVEN_CHANCES[id]);
  const pick = { option_id: winner, option_times: (await rtpOf("seven-up-down")) / SEVEN_CHANCES[winner] };

  const round = await claimRound(SevenUpDownRoom, roomId, { winner_option: pick.option_id, winner_cards: [randomItem(ROLLS[pick.option_id])] });
  if (!round) return null;
  await payBets(SevenUpDownBetting, { room_id: roomId, choose_option_id: pick.option_id }, (bet) => ({ winning_amt: paidIn(bet) * pick.option_times }));
  return { _id: round._id, winner_option: round.winner_option, winner_cards: round.winner_cards };
};

const declareResults = singleFlight(async () => {
  const due = await SevenUpDownRoom.find({ winner_option: 0, voided: { $ne: true }, room_bet_close_time: { $lte: Date.now() } }).select("_id");
  const data = [];
  for (const round of due) {
    const settled = await settleRound(round._id);
    if (settled) data.push(settled);
  }
  return { status: true, message: "seven_up & seven_down result successfully declared", data };
});

module.exports = { rounds, declareResults, OPTION_IDS };
