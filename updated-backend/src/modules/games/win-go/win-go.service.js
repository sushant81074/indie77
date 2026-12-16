const WinGoBetting = require("../../../models/games/win-go/betting.model");
const WinGoCustomWinner = require("../../../models/games/win-go/custom-winner.model");
const WinGoOption = require("../../../models/games/win-go/option.model");
const WinGoRoom = require("../../../models/games/win-go/room.model");
const wallet = require("../../../services/wallet.service");
const { betTags } = require("../../../services/bets.service");
const { NUMBERS, numbersFor } = require("../shared/color-wheel");
const { drawWeighted, paidIn, rtpOf, wheelOdds } = require("../shared/fair-odds");
const { claimRound, singleFlight } = require("../shared/round-results");
const { nextPeriod } = require("../shared/period");
const { roundCycle } = require("../shared/round-room");

// One room cycle per Win Go type (e.g. 1, 3, 5 and 10 minute rooms).
const rounds = roundCycle({
  key: "win-go",
  namespace: "color",
  slug: "color_game",
  Room: WinGoRoom,
  typed: true,
  defaults: { room_timimer: 180, bet_close_timer: 150 },
  build: async (roomType) => ({ room_period: await nextPeriod(WinGoRoom, roomType) }),
});

const numberOptions = () => WinGoOption.find({ id: { $in: NUMBERS } }).select("id color_values").lean();

const stakesOn = async (roomId) => {
  const rows = await WinGoBetting.aggregate([
    { $match: { room_id: roomId } },
    { $group: { _id: "$choose_option_id", total: { $sum: "$bet_amount" } } },
  ]);
  return new Map(rows.map((row) => [row._id, row.total]));
};

/**
 * The winning number, drawn fairly (each 1 in 10); an admin's pick (a
 * number, colour or size) is honoured by drawing among the numbers showing it.
 */
const chooseNumber = async (roomId, numbers) => {
  const custom = await WinGoCustomWinner.findOne({ room_id: roomId }).select("option");
  const allowed = custom ? numbersFor(custom.option, numbers) : null;
  return drawWeighted(numbers, () => 1, allowed?.length ? (option) => allowed.includes(option.id) : null).id;
};

// Pays every bet the number wins at fair odds on what the player paid (the
// house edge is in the odds, so no charge is taken from winnings).
const payWinners = async (round, numberOption, numbers) => {
  const rtp = await rtpOf("win-go");
  const table = wheelOdds(numbers, rtp, { withSizes: true }).table(numberOption);
  const bets = await WinGoBetting.find({ room_id: round._id, choose_option_id: { $in: [...table.keys()] }, refunded: { $ne: true } }).select("_id user_id bet_amount platform_service_amt choose_option_id");
  for (const bet of bets) {
    const winning = wallet.round2(paidIn(bet) * table.get(bet.choose_option_id));
    await WinGoBetting.updateOne({ _id: bet._id }, { $set: { winning_amt: winning } });
    if (winning > 0) await wallet.credit(bet.user_id, winning, "winning_amount", true, betTags(WinGoBetting, bet._id));
  }
};

const settleRound = async (roomId, numbers) => {
  const winner = await chooseNumber(roomId, numbers);
  const round = await claimRound(WinGoRoom, roomId, { winner_option: winner });
  if (!round) return null;
  await payWinners(round, numbers.find((option) => option.id === winner), numbers);
  return { _id: round._id, winner_option: round.winner_option, room_type: round.room_type };
};

const declareResults = singleFlight(async () => {
  const due = await WinGoRoom.find({ winner_option: 0, voided: { $ne: true }, room_bet_close_time: { $lte: Date.now() } }).select("_id");
  const data = [];
  if (due.length === 0) return { status: true, message: "Color prediction result successfully declared", data };
  const numbers = await numberOptions();
  for (const round of due) {
    const settled = await settleRound(round._id, numbers);
    if (settled) data.push(settled);
  }
  return { status: true, message: "Color prediction result successfully declared", data };
});

module.exports = { rounds, declareResults, numberOptions, stakesOn };
