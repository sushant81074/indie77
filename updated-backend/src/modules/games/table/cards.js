const random = require("../../../core/random");

// Playing cards: rank 1 (Ace) to 13 (King), four suits.
const SUITS = ["spades", "hearts", "clubs", "diamonds"];
const RED = ["hearts", "diamonds"];

const fullDeck = () => SUITS.flatMap((suit) => Array.from({ length: 13 }, (_, i) => ({ rank: i + 1, suit })));

/** A freshly shuffled 52-card deck (Fisher-Yates with secure random numbers). */
const shuffledDeck = () => {
  const deck = fullDeck();
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
};

/** A card from an endless shoe: every rank and suit equally likely, every time. */
const drawFresh = () => ({ rank: random.integer(1, 13), suit: SUITS[random.integer(0, 3)] });

const isRed = (card) => RED.includes(card.suit);
const isOdd = (card) => card.rank % 2 === 1;
// Ties on rank are broken by suit in this order (spades highest).
const suitOrder = (card) => 3 - SUITS.indexOf(card.suit);

module.exports = { SUITS, fullDeck, shuffledDeck, drawFresh, isRed, isOdd, suitOrder };
