const AndarBaharBetting = require("../../../models/games/andar-bahar/betting.model");
const AndarBaharCustomWinner = require("../../../models/games/andar-bahar/custom-winner.model");
const AndarBaharRoom = require("../../../models/games/andar-bahar/room.model");
const { shuffledDeck, sameRank } = require("../shared/playcards");
const { AB_CHANCES, drawWeighted, paidIn, rtpOf } = require("../shared/fair-odds");
const { claimRound, payBets, singleFlight } = require("../shared/round-results");
const { roundCycle } = require("../shared/round-room");

const ANDAR = 1;
const OPTION_IDS = [1, 2];

// Each round opens with a face-up card; the result is the side that is
// dealt a card of the same rank first.
const rounds = roundCycle({
  key: "andar-bahar",
  namespace: "andarBahar",
  slug: "andar_bahar",
  Room: AndarBaharRoom,
  defaults: { room_timimer: 60, bet_close_timer: 45, display_result_timer: 50 },
  build: async () => ({ open_card: (await shuffledDeck())[0] }),
});

// Same card art as the other card games (public/playcards); the old
// andar-bhar/ sub-folder never existed.
const cardImagePath = (card) => `playcards/${card.rank}-${card.suit_text}.png`;
const withImage = (card) => (card ? { ...card, suit_image: cardImagePath(card) } : card);

/**
 * Deals the round so `winner` matches: cards alternate Andar (even
 * positions) / Bahar (odd), the first same-rank card lands on the winning
 * side, and everything after it (with the other two same-rank cards
 * shuffled in) stays face down.
 */
const dealFrom = (cards, openCard, winner) => {
  const matches = cards.filter((card) => sameRank(card, openCard));
  const others = cards.filter((card) => !sameRank(card, openCard));
  const matchCard = matches.shift();

  let position = Math.floor(Math.random() * 47);
  const wantsEven = winner === ANDAR;
  if ((position % 2 === 0) !== wantsEven) position += 1;
  others.splice(position, 0, matchCard);

  const andar = [];
  const bahar = [];
  const closed = [];
  others.forEach((card, index) => {
    if (index > position) closed.push(card);
    else if (index % 2 === 0) andar.push(card);
    else bahar.push(card);
  });
  for (const card of matches) closed.splice(Math.floor(Math.random() * closed.length), 0, card);

  return { andar_open_cards: andar, bahar_open_cards: bahar, close_cards: closed, match_card: matchCard };
};

const settleRound = async (round) => {
  // A fair side (its exact chance of matching first), or the admin's pick.
  const custom = await AndarBaharCustomWinner.findOne({ room_id: round._id }).select("option");
  const winner = custom && OPTION_IDS.includes(custom.option) ? custom.option : drawWeighted(OPTION_IDS, (id) => AB_CHANCES[id]);
  const pick = { option_id: winner, option_times: (await rtpOf("andar-bahar")) / AB_CHANCES[winner] };

  const deck = (await shuffledDeck()).filter((card) => card.sno !== round.open_card.sno);
  const settled = await claimRound(AndarBaharRoom, round._id, { winner_option: pick.option_id, winner_detail: dealFrom(deck, round.open_card, pick.option_id) });
  if (!settled) return null;
  await payBets(AndarBaharBetting, { room_id: round._id, choose_option_id: pick.option_id }, (bet) => ({ winning_amt: paidIn(bet) * pick.option_times }));
  return { _id: settled._id, winner_option: settled.winner_option, winner_detail: settled.winner_detail };
};

const declareResults = singleFlight(async () => {
  const due = await AndarBaharRoom.find({ winner_option: 0, voided: { $ne: true }, room_bet_close_time: { $lte: Date.now() } }).select("_id open_card").lean();
  const data = [];
  for (const round of due) {
    const settled = await settleRound(round);
    if (settled) data.push(settled);
  }
  return { status: true, message: "Andar Bahar result successfully declared", data };
});

module.exports = { rounds, declareResults, cardImagePath, withImage };
