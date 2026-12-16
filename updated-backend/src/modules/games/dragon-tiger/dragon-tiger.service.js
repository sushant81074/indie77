const config = require("../../../config/env");
const DragonTigerBetting = require("../../../models/games/dragon-tiger/betting.model");
const DragonTigerCustomWinner = require("../../../models/games/dragon-tiger/custom-winner.model");
const DragonTigerRoom = require("../../../models/games/dragon-tiger/room.model");
const { shuffledDeck, sameRank } = require("../shared/playcards");
const { DT_CHANCES, drawWeighted, paidIn, rtpOf } = require("../shared/fair-odds");
const { claimRound, payBets, singleFlight } = require("../shared/round-results");
const { roundCycle } = require("../shared/round-room");

const DRAGON = 1;
const TIGER = 2;
const TIE = 3;
const OPTION_IDS = [DRAGON, TIGER, TIE];

const rounds = roundCycle({
  key: "dragon-tiger",
  namespace: "dragonTiger",
  slug: "dragon_tiger",
  Room: DragonTigerRoom,
  defaults: { room_timimer: 30, bet_close_timer: 25 },
});

const label = (card, optionId) => ({ ...card, option_id: optionId, option_name: optionId === DRAGON ? "Dragon" : "Tiger" });

/**
 * Two cards that agree with the result: on a tie both share a rank,
 * otherwise the winning side holds the higher rank.
 */
const dealCards = async (winner) => {
  const [first, ...rest] = await shuffledDeck();
  if (winner === TIE) {
    const twin = rest.find((card) => sameRank(card, first));
    return [label(first, DRAGON), label(twin, TIGER)];
  }
  const second = rest.find((card) => !sameRank(card, first));
  const [high, low] = first.rank > second.rank ? [first, second] : [second, first];
  const loser = winner === DRAGON ? TIGER : DRAGON;
  return [label(high, winner), label(low, loser)];
};

const cardImage = (card) => ({ ...card, card_image: `${config.baseUrl}/playcards/${card.rank}-${card.suit_text}.png` });

const settleRound = async (roomId) => {
  // A fair deal (Dragon or Tiger 24 in 51, a tie 3 in 51), or the admin's pick.
  const custom = await DragonTigerCustomWinner.findOne({ room_id: roomId }).select("option");
  const winner = custom && OPTION_IDS.includes(custom.option) ? custom.option : drawWeighted(OPTION_IDS, (id) => DT_CHANCES[id]);
  const pick = { option_id: winner, option_times: (await rtpOf("dragon-tiger")) / DT_CHANCES[winner] };

  const round = await claimRound(DragonTigerRoom, roomId, { winner_option: pick.option_id, winner_cards: await dealCards(pick.option_id) });
  if (!round) return null;
  await payBets(DragonTigerBetting, { room_id: roomId, choose_option_id: pick.option_id }, (bet) => ({ winning_amt: paidIn(bet) * pick.option_times }));
  return { _id: round._id, winner_option: round.winner_option, winner_cards: round.winner_cards };
};

// Settles every round whose betting has closed.
const declareResults = singleFlight(async () => {
  const due = await DragonTigerRoom.find({ winner_option: 0, voided: { $ne: true }, room_bet_close_time: { $lte: Date.now() } }).select("_id");
  const data = [];
  for (const round of due) {
    const settled = await settleRound(round._id);
    if (settled) data.push(settled);
  }
  return { status: true, message: "Dragon & tiger result successfully declared", data };
});

module.exports = { rounds, declareResults, cardImage, OPTION_IDS };
