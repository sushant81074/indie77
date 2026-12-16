const random = require("../../../core/random");

// Call Break: four players, 52 cards, 13 each; spades are always trumps.
// Five rounds. Each round the deal moves one seat on; the player after the
// dealer bids first and leads the first trick.
//
// - Bids: every player calls 1 to 13 tricks, in turn.
// - Play: follow the suit led. Following, you must beat the highest card of
//   that suit in the trick if you can (unless the trick has been trumped).
//   Void in the suit, you must win with a spade if you can (over a spade
//   already played, a higher one); if you can't win, play anything. The
//   highest spade wins the trick, else the highest card of the suit led.
// - Scoring (in tenths, to stay exact): win at least your bid and score it,
//   plus 0.1 for each extra trick; fewer and you lose your bid.
// - A deal where anyone has no spades is dealt again by the same dealer.
const RANKS = "23456789TJQKA";
const SUITS = "SHDC";
const PLAYERS = 4;
const ROUNDS = 5;
const rankOf = (c) => RANKS.indexOf(c[0]);
const suitOf = (c) => c[1];
const isCard = (c) => typeof c === "string" && c.length === 2 && rankOf(c) >= 0 && SUITS.includes(c[1]);

const rule = (message) => Object.assign(new Error(message), { rule: true });
const newDeck = () => {
  const cards = [...SUITS].flatMap((s) => [...RANKS].map((r) => r + s));
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
};
/** A hand sorted for display: spades, hearts, clubs, diamonds; high to low. */
const ORDER = "SHCD";
const sortHand = (hand) => [...hand].sort((a, b) => ORDER.indexOf(suitOf(a)) - ORDER.indexOf(suitOf(b)) || rankOf(b) - rankOf(a));
const next = (seat) => (seat + 1) % PLAYERS;

/** Deals a round (dealt again while anyone has no spades, unless the deck is given). */
const dealRound = (dealer, deck = null) => {
  for (let attempt = 0; ; attempt += 1) {
    const cards = deck ?? newDeck();
    const hands = Array.from({ length: PLAYERS }, () => []);
    // One at a time from the dealer's next seat.
    cards.forEach((c, i) => hands[(dealer + 1 + i) % PLAYERS].push(c));
    const redeal = !deck && hands.some((h) => !h.some((c) => suitOf(c) === "S"));
    if (!redeal || attempt > 50) return { hands: hands.map(sortHand), redeals: attempt };
  }
};

/** A new game: round 1 dealt, bidding open. */
const newGame = ({ dealer = 0, deck = null } = {}) => startRound({ round: 0, totals: Array(PLAYERS).fill(0), history: [], events: [] }, dealer, deck);

const startRound = (s, dealer, deck = null) => {
  const { hands, redeals } = dealRound(dealer, deck);
  const first = next(dealer);
  return {
    ...s,
    round: s.round + 1,
    dealer,
    phase: "bid",
    hands,
    bids: Array(PLAYERS).fill(null),
    tricks: Array(PLAYERS).fill(0),
    trick: { lead: first, cards: [] },
    last_trick: null,
    turn: first,
    events: [...(s.events ?? []), { type: "deal", round: s.round + 1, dealer, redeals }],
  };
};

/** The card currently winning a trick ({ seat, card }), or null. */
const winnerOf = (cards) => {
  if (!cards.length) return null;
  const led = suitOf(cards[0].card);
  let best = cards[0];
  for (const x of cards.slice(1)) {
    const bs = suitOf(best.card);
    const xs = suitOf(x.card);
    if (xs === "S" && bs !== "S") best = x;
    else if (xs === bs && rankOf(x.card) > rankOf(best.card)) best = x;
    else if (xs === led && bs === led && rankOf(x.card) > rankOf(best.card)) best = x;
  }
  return best;
};

/** The cards `seat` may play to the trick now. */
const legal = (s, seat) => {
  const hand = s.hands[seat];
  const cards = s.trick.cards;
  if (!cards.length) return [...hand];
  const led = suitOf(cards[0].card);
  const best = winnerOf(cards);
  const trumped = led !== "S" && suitOf(best.card) === "S";
  const ofLed = hand.filter((c) => suitOf(c) === led);
  if (ofLed.length) {
    if (trumped) return ofLed;
    const higher = ofLed.filter((c) => rankOf(c) > rankOf(best.card));
    return higher.length ? higher : ofLed;
  }
  const spades = hand.filter((c) => suitOf(c) === "S");
  if (!spades.length) return [...hand];
  const winners = trumped ? spades.filter((c) => rankOf(c) > rankOf(best.card)) : spades;
  return winners.length ? winners : [...hand];
};

/** A round's score for a bid and the tricks won, in tenths. */
const scoreOf = (bid, won) => (won >= bid ? bid * 10 + (won - bid) : -bid * 10);

/**
 * One action: { type: "bid", bid } in the bidding, { type: "play", card } in
 * play, or { type: "next" } between rounds (deals the next one). Returns the
 * new state; throws (with `rule`) when it isn't allowed.
 */
const act = (state, seat, action) => {
  const s = structuredClone(state);
  s.events = [];
  if (action.type === "next") {
    if (s.phase !== "between") throw rule("The round isn't over.");
    return startRound(s, next(s.dealer), action.deck ?? null);
  }
  if (s.turn !== seat) throw rule("It isn't your turn.");
  if (action.type === "bid") {
    if (s.phase !== "bid") throw rule("Bidding is over.");
    const bid = Number(action.bid);
    if (!Number.isInteger(bid) || bid < 1 || bid > 13) throw rule("Bid 1 to 13 tricks.");
    s.bids[seat] = bid;
    s.events.push({ type: "bid", seat, bid });
    if (s.bids.every((b) => b != null)) {
      s.phase = "play";
      s.turn = next(s.dealer);
      s.trick = { lead: s.turn, cards: [] };
    } else s.turn = next(seat);
    return s;
  }
  if (action.type !== "play") throw rule("Bid or play a card.");
  if (s.phase !== "play") throw rule("Bidding isn't over.");
  const card = action.card;
  if (!isCard(card) || !s.hands[seat].includes(card)) throw rule("That card isn't in your hand.");
  if (!legal(s, seat).includes(card)) throw rule(s.trick.cards.length && !s.hands[seat].some((c) => suitOf(c) === suitOf(s.trick.cards[0].card)) ? "You must win with a spade if you can." : "Follow suit, and beat the highest card if you can.");
  s.hands[seat] = s.hands[seat].filter((c) => c !== card);
  s.trick.cards.push({ seat, card });
  s.events.push({ type: "play", seat, card });
  if (s.trick.cards.length < PLAYERS) {
    s.turn = next(seat);
    return s;
  }
  const win = winnerOf(s.trick.cards).seat;
  s.tricks[win] += 1;
  s.last_trick = { ...s.trick, winner: win };
  s.events.push({ type: "trick", seat: win, cards: s.trick.cards });
  s.trick = { lead: win, cards: [] };
  s.turn = win;
  if (s.hands.every((h) => h.length === 0)) {
    const scores = s.bids.map((b, p) => scoreOf(b, s.tricks[p]));
    s.totals = s.totals.map((t, p) => t + scores[p]);
    s.history = [...s.history, { round: s.round, dealer: s.dealer, bids: s.bids, tricks: s.tricks, scores }];
    s.phase = s.round >= ROUNDS ? "done" : "between";
    s.turn = -1;
    s.events.push({ type: "round", round: s.round, scores, totals: s.totals });
  }
  return s;
};

/** A sensible bid: sure tricks from aces, kings and long spades (1 to 13). */
const autoBid = (hand) => {
  let t = 0;
  const spades = hand.filter((c) => suitOf(c) === "S");
  for (const c of hand) {
    if (c[0] === "A") t += 1;
    else if (c[0] === "K" && hand.filter((x) => suitOf(x) === suitOf(c)).length <= 4) t += 0.7;
  }
  t += Math.max(0, spades.length - 3) * 0.8 + (spades.some((c) => c[0] === "K") ? 0.3 : 0);
  return Math.max(1, Math.min(13, Math.round(t)));
};

/** The server's move for a player out of time (or out of the game). */
const autoAction = (s, seat) => {
  if (s.phase === "between") return { type: "next" };
  if (s.phase === "bid") return { type: "bid", bid: autoBid(s.hands[seat]) };
  const options = legal(s, seat);
  const cards = s.trick.cards;
  // Win cheaply when the trick can be won, else throw the lowest card.
  const value = (c) => rankOf(c) + (suitOf(c) === "S" ? 13 : 0);
  if (cards.length) {
    const wins = options.filter((c) => winnerOf([...cards, { seat, card: c }]).seat === seat);
    if (wins.length) return { type: "play", card: wins.sort((a, b) => value(a) - value(b))[0] };
  }
  return { type: "play", card: [...options].sort((a, b) => value(a) - value(b))[0] };
};

/** What everyone may see: bids, tricks won, the trick on the table, scores; card counts only. */
const publicOf = (s) =>
  s && {
    round: s.round,
    rounds: ROUNDS,
    dealer: s.dealer,
    phase: s.phase,
    bids: s.bids,
    tricks: s.tricks,
    trick: s.trick,
    last_trick: s.last_trick,
    turn: s.turn,
    counts: s.hands.map((h) => h.length),
    totals: s.totals.map((t) => t / 10),
    history: s.history.map((h) => ({ ...h, scores: h.scores.map((x) => x / 10) })),
  };

module.exports = { RANKS, SUITS, PLAYERS, ROUNDS, rankOf, suitOf, newDeck, sortHand, dealRound, newGame, startRound, winnerOf, legal, scoreOf, act, autoBid, autoAction, publicOf };
