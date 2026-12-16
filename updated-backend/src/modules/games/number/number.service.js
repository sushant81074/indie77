const Game = require("../../../models/game.model");
const NumberBetting = require("../../../models/games/number/betting.model");
const NumberCustomWinner = require("../../../models/games/number/custom-winner.model");
const NumberRoom = require("../../../models/games/number/room.model");
const { withLock } = require("../../../core/keyed-lock");
const { lowestPayout, payBets, singleFlight } = require("../shared/round-results");

const range = (from, to, step = 1) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

// The number board each market plays on, row by row.
const FULL_BOARD = [range(1, 4), range(5, 12), range(13, 20), range(21, 30), range(31, 40), range(41, 50), range(51, 60), range(61, 70), range(71, 80), range(81, 88), range(89, 96), range(97, 100)];
const GRIDS = {
  gaziyabaad_number: FULL_BOARD,
  faridabad_number: FULL_BOARD,
  gali_number: FULL_BOARD,
  desaver_number: FULL_BOARD,
  city_club_number: [range(1, 4), range(5, 10), range(11, 16), range(17, 22), range(23, 28), range(29, 34), range(35, 40), range(41, 46), range(47, 50)],
  night_club_number: [range(5, 25, 5), range(30, 50, 5), range(55, 75, 5), range(80, 95, 5)],
  dubai_diamond_number: [range(1, 3), range(4, 6), range(7, 9)],
  mumbai_city_number: [[10, 20, 30], [40, 50, 60], [70, 80, 90], [100]],
  double_shot_number: [[11, 22, 33], [44, 55, 66], [77, 88, 99]],
  money_dubai_number: [[91, 92, 93], [94, 95, 96], [97, 98, 99, 100]],
};

// When each market opens a round (cron syntax, Asia/Kolkata).
const MARKETS = [
  { slug: "desaver_number", cronTime: "0 5 * * *", time: "5:00 AM" },
  { slug: "gali_number", cronTime: "0 11 * * *", time: "11:00 AM" },
  { slug: "gaziyabaad_number", cronTime: "0 20 * * *", time: "8:00 PM" },
  { slug: "faridabad_number", cronTime: "0 18 * * *", time: "6:00 PM" },
  { slug: "city_club_number", cronTime: "0 * * * *", time: "12:00 PM" },
  { slug: "dubai_diamond_number", cronTime: "*/5 * * * *", time: "2:00 PM" },
  { slug: "night_club_number", cronTime: "*/15 * * * *", time: "9:00 PM" },
  { slug: "money_dubai_number", cronTime: "*/10 * * * *", time: "7:00 PM" },
  { slug: "double_shot_number", cronTime: "*/8 * * * *", time: "10:00 PM" },
];

const DEFAULT_TIMES = 9;

const settingOf = async (slug) => (await Game.findOne({ game_slug: slug }).select("setting -_id"))?.setting ?? {};

// Opens a market's next round (room ids are shared by all markets).
const openRound = (slug, marketTime) =>
  withLock("room:number", async () => {
    const game = await Game.findOne({ game_slug: slug, game_status: true }).select("setting -_id");
    if (!game) return null;
    const { room_timimer = 180, bet_close_timer = 150 } = game.setting ?? {};
    const last = await NumberRoom.findOne({}, {}, { sort: { room_id: -1 } });
    if (last && !last.room_status) await NumberRoom.updateOne({ _id: last._id }, { $set: { room_status: true } });
    const now = Date.now();
    return NumberRoom.create({
      room_id: (last ? last.room_id : 100000) + 1,
      room_start_time: now,
      room_close_time: now + room_timimer * 1000,
      room_bet_close_time: now + bet_close_timer * 1000,
      room_status: false,
      room_game_slug: slug,
      market_open_time: marketTime,
    });
  });

const settleRound = async (round) => {
  const { winning_multiply = DEFAULT_TIMES } = await settingOf(round.room_game_slug);
  const custom = await NumberCustomWinner.findOne({ room_id: round._id }).select("option");
  let winner = custom?.option;
  if (!winner) {
    const stakes = await NumberBetting.aggregate([{ $match: { room_id: round._id } }, { $group: { _id: "$choose_option_id", total: { $sum: "$bet_amount" } } }]);
    const stakeOf = new Map(stakes.map((row) => [row._id, row.total]));
    const board = (GRIDS[round.room_game_slug] ?? FULL_BOARD).flat();
    winner = lowestPayout(board.map((number) => ({ number, payout: stakeOf.get(number) ?? 0 })), (entry) => entry.payout).number;
  }

  const claimed = await NumberRoom.findOneAndUpdate({ _id: round._id, winner_option: 0 }, { $set: { winner_option: winner } }, { new: true });
  if (!claimed) return null;
  await payBets(NumberBetting, { room_id: round._id, choose_option_id: winner }, winning_multiply);
  return { _id: claimed._id, winner_option: claimed.winner_option };
};

const declareResults = singleFlight(async () => {
  const due = await NumberRoom.find({ winner_option: 0, room_close_time: { $lte: Date.now() } }).select("_id room_game_slug");
  const data = [];
  for (const round of due) {
    const settled = await settleRound(round);
    if (settled) data.push(settled);
  }
  return { status: true, message: "Number game result successfully declared", data };
});

module.exports = { GRIDS, FULL_BOARD, MARKETS, openRound, declareResults, settingOf, DEFAULT_TIMES };
