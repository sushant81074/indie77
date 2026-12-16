const { StatusCodes } = require("http-status-codes");

const WinGoBetting = require("../../../models/games/win-go/betting.model");
const WinGoCustomWinner = require("../../../models/games/win-go/custom-winner.model");
const WinGoOption = require("../../../models/games/win-go/option.model");
const WinGoRoom = require("../../../models/games/win-go/room.model");
const { payoutTable } = require("../shared/color-wheel");
const { roundAdmin } = require("../shared/round-admin");
const { activeRoomFilter } = require("../shared/round-room");
const { numberOptions, stakesOn } = require("./win-go.service");

// What a single bet would return if its option wins.
const POTENTIAL_WINNING = {
  $switch: {
    branches: [
      { case: { $in: ["$choose_option_id", [14, 15]] }, then: { $multiply: ["$bet_amount", 2] } },
      { case: { $gte: ["$choose_option_id", 4] }, then: { $multiply: ["$bet_amount", 9] } },
      { case: { $in: ["$choose_option_id", [1, 2]] }, then: { $multiply: ["$bet_amount", 2] } },
      { case: { $eq: ["$choose_option_id", 3] }, then: { $multiply: ["$bet_amount", 4.5] } },
    ],
    default: "$winning_amt",
  },
};
const POTENTIAL_TIMES = (optionId) => (optionId === 14 || optionId === 15 ? 2 : optionId >= 4 ? 9 : optionId === 3 ? 4.5 : 2);

/**
 * Per option 1-15: stakes, what those bets alone would pay, and for the
 * numbers what the whole round would pay if that number came up (number,
 * colour and Big/Small bets, as settlement pays them).
 */
const consolidatedWinning = async (round) => {
  const [stakes, numbers] = await Promise.all([stakesOn(round._id), numberOptions()]);
  const consolidated = {};
  for (let optionId = 1; optionId <= 15; optionId += 1) {
    const stake = stakes.get(optionId) ?? 0;
    consolidated[optionId] = { total_potential_winning: stake * POTENTIAL_TIMES(optionId), total_bet_amount: stake, color_plus_number_win_amount: 0 };
  }
  for (const number of numbers) {
    let payout = 0;
    for (const [optionId, times] of payoutTable(number, { withSizes: true })) payout += (stakes.get(optionId) ?? 0) * times;
    consolidated[number.id].color_plus_number_win_amount = +payout.toFixed(2);
  }
  return { consolidated_winning: consolidated };
};

const admin = roundAdmin({
  Room: WinGoRoom,
  Betting: WinGoBetting,
  Option: WinGoOption,
  CustomWinner: WinGoCustomWinner,
  rooms: "colorrooms",
  options: "coloroptions",
  typed: true,
  statsPath: "admin/color/current-room-stats",
  roomFields: "room_id room_start_time room_close_time room_bet_close_time room_status room_game_slug winner_option _id",
  payout: { potential_winning_amount: POTENTIAL_WINNING },
  extraStats: consolidatedWinning,
  optionProjection: { "optionDetails.color_values": 1 },
  optionFilter: { option_name: { $nin: ["big", "small"] } },
});

/**
 * POST /admin/choose-custom-winner: picks the result of a round that is
 * still open; a pick can't be changed once made.
 */
const chooseOpenRoomWinner = async (req, res) => {
  const { room_id, winner_option } = req.body;
  if (!winner_option || !room_id) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Please Provide Valid Details" });

  const open = await WinGoRoom.exists({ _id: room_id, ...activeRoomFilter() });
  if (!open) return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Room Is Not Open For Choosing Winners!..🤠" });
  if (await WinGoCustomWinner.exists({ room_id })) {
    return res.status(StatusCodes.BAD_REQUEST).json({ status: false, message: "Winner Is Already Selected By You!.." });
  }
  await WinGoCustomWinner.create({ room_id, option: winner_option });
  res.status(StatusCodes.OK).json({ status: true, message: "Wiiner Option Choose SuccessFully!.." });
};

module.exports = { ...admin, chooseOpenRoomWinner };
