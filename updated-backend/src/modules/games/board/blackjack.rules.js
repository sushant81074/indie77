const random = require("../../../core/random");

// Blackjack against the dealer, several players at one table, from a shoe.
//
// - 6 decks, shuffled; one card burned; the cut card about three-quarters
//   in. The round the cut card comes out in is the shoe's last.
// - Each betting seat gets two cards face up; the dealer one up and one down.
//   With an ace up the players may insure (up to half their bet, pays 2:1).
//   With an ace or a ten-value card up the dealer checks for blackjack: if
//   it has one, the round ends at once (player blackjacks push).
// - Players act in seat order, hand by hand: hit, stand, double (any first
//   two cards: one more card, the bet doubled), split a pair (up to four
//   hands; split aces get one card each and can't be split again; 21 after a
//   split isn't blackjack), surrender (first two cards, before anything
//   else: half the bet back). Over 21 loses at once.
// - The dealer then draws to 17 and stands on all 17s (soft 17 too).
// - Blackjack pays 3:2, a win 1:1, a tie pushes.
const RANKS = "A23456789TJQK";
const SUITS = "SHDC";
const DECKS = 6;
const MAX_HANDS = 4;

const valueOf = (card) => {
  const i = RANKS.indexOf(card[0]);
  return i === 0 ? 11 : i >= 9 ? 10 : i + 1;
};
/** A hand's best total and whether an ace still counts 11 (soft). */
const totalOf = (cards) => {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    total += valueOf(c);
    if (c[0] === "A") aces += 1;
  }
  while (total > 21 && aces) {
    total -= 10;
    aces -= 1;
  }
  return { total, soft: aces > 0 };
};
const isBlackjack = (cards) => cards.length === 2 && totalOf(cards).total === 21;
const rankOf = (c) => (valueOf(c) === 10 ? "T" : c[0]);

const shuffle = (cards) => {
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
};
/** A new shoe: shuffled, one card burned, the cut card about three-quarters in. */
const newShoe = ({ decks = DECKS, cards = null, no = 1 } = {}) => {
  const all = cards ?? shuffle(Array.from({ length: decks }, () => [...SUITS].flatMap((s) => [...RANKS].map((r) => r + s))).flat());
  return { cards: all, pos: 1, cut: Math.floor(all.length * 0.75), no };
};
const draw = (shoe) => {
  if (shoe.pos >= shoe.cards.length) throw new Error("The shoe is empty.");
  const c = shoe.cards[shoe.pos];
  shoe.pos += 1;
  return c;
};

/**
 * Deals a round: `bets` is [{ seat, amount }] in seat order. Returns the
 * round: hands (one per betting seat to start), the dealer's cards, and the
 * phase it starts in ("insurance", "play", or "done" when the dealer's
 * blackjack ends it or nobody has anything to play).
 */
const deal = (shoe, bets) => {
  const hands = bets.map(({ seat, amount }) => ({ seat, bet: amount, cards: [], doubled: false, split: false, splitAces: false, done: false, surrendered: false, result: null }));
  // A card to each player, one up to the dealer, a second to each player, the hole card.
  for (const h of hands) h.cards.push(draw(shoe));
  const up = draw(shoe);
  for (const h of hands) h.cards.push(draw(shoe));
  const hole = draw(shoe);
  const round = { hands, dealer: [up, hole], turn: 0, phase: "play", insurance: {}, peeked: false, events: [{ type: "deal" }] };
  for (const h of round.hands) if (isBlackjack(h.cards)) h.done = true;
  if (up[0] === "A") round.phase = "insurance";
  else peek(round);
  return round;
};

/** The dealer checks for blackjack (ace or ten up); with one the round ends. */
const peek = (round) => {
  round.peeked = true;
  const up = round.dealer[0];
  if ((up[0] === "A" || valueOf(up) === 10) && isBlackjack(round.dealer)) {
    for (const h of round.hands) h.done = true;
    round.phase = "done";
    round.dealer_blackjack = true;
    round.events.push({ type: "dealer_blackjack" });
    settle(round);
    return round;
  }
  round.phase = "play";
  round.turn = round.hands.findIndex((h) => !h.done);
  if (round.turn < 0) return dealerPlays(round, null);
  return round;
};

/** Insurance is over (everyone answered, or time ran out): the dealer peeks. */
const closeInsurance = (round) => {
  if (round.phase !== "insurance") throw Object.assign(new Error("Insurance isn't open."), { rule: true });
  return peek(round);
};

/** What the hand to act may do. */
const options = (round) => {
  const h = round.hands[round.turn];
  if (!h || round.phase !== "play") return [];
  const first = h.cards.length === 2;
  const seatHands = round.hands.filter((x) => x.seat === h.seat).length;
  const out = ["hit", "stand"];
  if (first) out.push("double");
  if (first && rankOf(h.cards[0]) === rankOf(h.cards[1]) && seatHands < MAX_HANDS && !(h.splitAces && h.cards[0][0] === "A")) out.push("split");
  if (first && !h.split) out.push("surrender");
  return out;
};

const nextHand = (round, shoe) => {
  const i = round.hands.findIndex((h) => !h.done);
  if (i >= 0) {
    round.turn = i;
    return round;
  }
  return dealerPlays(round, shoe);
};

/** The hand to act does `action`; the shoe gives any cards. */
const act = (state, action, shoe) => {
  const round = structuredClone(state);
  round.events = [];
  if (round.phase !== "play") throw Object.assign(new Error("It isn't time to play."), { rule: true });
  const h = round.hands[round.turn];
  if (!options(round).includes(action)) throw Object.assign(new Error(`You can't ${action} now.`), { rule: true });
  round.events.push({ type: action, seat: h.seat, hand: round.turn });
  if (action === "stand") h.done = true;
  else if (action === "surrender") {
    h.surrendered = true;
    h.done = true;
  } else if (action === "hit") {
    h.cards.push(draw(shoe));
    const t = totalOf(h.cards).total;
    if (t >= 21) h.done = true;
  } else if (action === "double") {
    h.doubled = true;
    h.cards.push(draw(shoe));
    h.done = true;
  } else if (action === "split") {
    const aces = h.cards[0][0] === "A";
    const second = { ...h, cards: [h.cards[1]], split: true, splitAces: aces, done: false };
    h.cards = [h.cards[0], draw(shoe)];
    h.split = true;
    h.splitAces = aces;
    second.cards.push(draw(shoe));
    round.hands.splice(round.turn + 1, 0, second);
    // Split aces: one card each, nothing more.
    if (aces) {
      h.done = true;
      second.done = true;
    } else {
      if (totalOf(h.cards).total === 21) h.done = true;
      if (totalOf(second.cards).total === 21) second.done = true;
    }
  }
  return nextHand(round, shoe);
};

/** The dealer turns the hole card and draws to 17 (standing on soft 17) unless every hand is already decided. */
const dealerPlays = (round, shoe) => {
  const live = round.hands.some((h) => !h.surrendered && totalOf(h.cards).total <= 21 && !(isBlackjack(h.cards) && !h.split));
  if (live && shoe) while (totalOf(round.dealer).total < 17) round.dealer.push(draw(shoe));
  round.phase = "done";
  round.turn = -1;
  settle(round);
  return round;
};

/** Each hand's result and what it pays back (stake included); insurance separately. */
const settle = (round) => {
  const d = totalOf(round.dealer).total;
  const dealerBJ = isBlackjack(round.dealer);
  for (const h of round.hands) {
    const stake = h.bet * (h.doubled ? 2 : 1);
    const t = totalOf(h.cards).total;
    const bj = isBlackjack(h.cards) && !h.split;
    let result;
    let back;
    if (h.surrendered) [result, back] = ["surrender", stake / 2];
    else if (bj && !dealerBJ) [result, back] = ["blackjack", stake * 2.5];
    else if (bj && dealerBJ) [result, back] = ["push", stake];
    else if (dealerBJ) [result, back] = ["lose", 0];
    else if (t > 21) [result, back] = ["bust", 0];
    else if (d > 21 || t > d) [result, back] = ["win", stake * 2];
    else if (t === d) [result, back] = ["push", stake];
    else [result, back] = ["lose", 0];
    h.result = result;
    h.back = Math.round(back * 100) / 100;
  }
  round.insurance_pays = dealerBJ;
  return round;
};

/** What everyone may see: the dealer's hole card only once it's turned. */
const publicOf = (round) => {
  if (!round) return null;
  const hidden = round.phase === "insurance" || round.phase === "play";
  return {
    phase: round.phase,
    turn: round.turn,
    hands: round.hands.map((h) => ({ seat: h.seat, bet: h.bet, cards: h.cards, total: totalOf(h.cards), doubled: h.doubled, split: h.split, done: h.done, surrendered: h.surrendered, result: h.result, back: h.back, blackjack: isBlackjack(h.cards) && !h.split })),
    dealer: hidden ? [round.dealer[0], null] : round.dealer,
    dealer_total: hidden ? totalOf([round.dealer[0]]) : totalOf(round.dealer),
    dealer_blackjack: Boolean(round.dealer_blackjack),
    insurance: round.insurance,
    options: options(round),
  };
};

module.exports = { RANKS, SUITS, DECKS, MAX_HANDS, valueOf, totalOf, isBlackjack, newShoe, draw, deal, peek, closeInsurance, options, act, dealerPlays, settle, publicOf };
