// Hi-Lo: every card comes from a fresh 52-card deck (ranks A=1 .. K=13, so
// each rank has chance 1/13 and each colour 1/2). From the current card a
// player can guess:
//   red / black       chance 1/2
//   higher or same    chance (14 - rank) / 13
//   lower or same     chance rank / 13
// except at the ends, where "or same" would be certain: on an Ace "higher"
// means strictly higher (12/13), on a King "lower" means strictly lower
// (12/13). So all four guesses are open on every card.
// The first correct guess multiplies the stake by rtp / chance; every later
// one by 1 / chance (fair odds), kept exact (shown floored to cents, paid to
// the paisa). So whatever the player does (how often they guess, skip or
// collect), a game returns exactly `rtp` on average.
const random = require("../../../core/random");

const SUITS = ["spades", "clubs", "hearts", "diamonds"];
const RED = ["hearts", "diamonds"];
const CHOICES = ["red", "black", "higher", "lower"];
const MAX_MULTIPLIER = 5000;
const MAX_SKIPS = 5;

const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;
const drawCard = () => ({ rank: random.integer(1, 13), suit: SUITS[random.integer(0, 3)] });
const isCard = (card) => card && Number.isInteger(card.rank) && card.rank >= 1 && card.rank <= 13 && SUITS.includes(card.suit);
const colourOf = (card) => (RED.includes(card.suit) ? "red" : "black");

/** Whether this guess excludes "same": higher on an Ace, lower on a King. */
const isStrict = (choice, card) => (choice === "higher" && card.rank === 1) || (choice === "lower" && card.rank === 13);

const chanceOf = (choice, card) => {
  if (choice === "red" || choice === "black") return 0.5;
  if (isStrict(choice, card)) return 12 / 13;
  if (choice === "higher") return (14 - card.rank) / 13;
  if (choice === "lower") return card.rank / 13;
  return 0;
};

const correct = (choice, from, next) => {
  if (choice === "red" || choice === "black") return colourOf(next) === choice;
  if (choice === "higher") return isStrict(choice, from) ? next.rank > from.rank : next.rank >= from.rank;
  return isStrict(choice, from) ? next.rank < from.rank : next.rank <= from.rank;
};

/**
 * What each choice would multiply the current win to: `first` is whether
 * no guess has been made yet (the house edge applies once, there).
 */
const offers = ({ card, multiplier, first, rtp }) =>
  Object.fromEntries(
    CHOICES.map((choice) => {
      const chance = chanceOf(choice, card);
      const strict = isStrict(choice, card);
      if (chance >= 1) return [choice, { chance, strict, multiplier: null, available: false }];
      const next = first ? rtp / chance : multiplier / chance;
      // Every guess that isn't certain and raises the win is offered, judged
      // on the exact value: lower-or-same on a Queen pays 0.93 x 13/12 =
      // 1.0075x, which shows as 1.00x at cents but still pays more than 1x.
      return [choice, { chance, strict, multiplier: next, available: next <= MAX_MULTIPLIER && next > (first ? 1 : multiplier) }];
    })
  );

module.exports = { SUITS, CHOICES, MAX_MULTIPLIER, MAX_SKIPS, floor2, drawCard, isCard, colourOf, isStrict, chanceOf, correct, offers };
