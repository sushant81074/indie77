const M = require("./cards/melds");

// Straight Rummy (basic rummy), 2 to 4 players, one 52-card deck.
//
// - Deal: 10 cards each with two players, 7 with three or four; one card up
//   starts the discard pile. The player after the dealer goes first; the deal
//   moves one seat each hand.
// - A turn: draw the top card of the stock or of the discard pile; then lay
//   down melds (sets of 3-4, runs of 3+ in a suit, the ace low or high but
//   never both: Q-K-A and A-2-3, not K-A-2) and lay off cards onto any meld on
//   the table; then discard one card. A card taken from the discard pile can't
//   go straight back, and no meld or lay-off may leave it as your only card.
// - Going out (no cards left: by melding, laying off or discarding the last
//   card) ends the hand. Going out in one turn without having melded or laid
//   off before in the hand is "rummy": the score is doubled.
// - Stock empty: the first time, the discard pile (all but its top card) is
//   turned over to make a new stock, unshuffled; the second time the hand
//   ends and nobody scores.
// - Scoring: only the player who goes out scores, the value of every card
//   left in the others' hands (ace 1, number cards their number, court cards
//   10). The game ends after the hand in which someone reaches the target
//   (200, or 100 on quick tables); the highest score wins, ties share.
const ACE_HIGH = { aceHigh: true };
const VARIANTS = { standard: { name: "To 200", target: 200 }, quick: { name: "To 100", target: 100 } };
const handSize = (seats) => (seats === 2 ? 10 : 7);

const rule = M.rule;
const deal = (s, dealer) => {
  const deck = M.newDeck();
  const hands = Array.from({ length: s.seats }, () => []);
  for (let k = 0; k < handSize(s.seats) * s.seats; k += 1) hands[(dealer + 1 + k) % s.seats].push(deck.pop());
  const discard = [deck.pop()];
  const first = (dealer + 1) % s.seats;
  return {
    ...s,
    hand_no: (s.hand_no ?? 0) + 1,
    dealer,
    hands: hands.map(M.sortHand),
    stock: deck,
    discard,
    melds: [],
    phase: "draw",
    turn: first,
    taken: null,
    turned: false,
    laid: Array(s.seats).fill(false),
    // What each player has done this turn (for "rummy": everything in one go).
    played_now: false,
    events: [...(s.events ?? []), { type: "deal", hand: (s.hand_no ?? 0) + 1, dealer }],
  };
};

const newGame = ({ seats = 4, dealer = 0, variant = "standard" } = {}) => {
  if (seats < 2 || seats > 4) throw rule("Straight Rummy is for 2 to 4 players.");
  const target = (VARIANTS[variant] ?? VARIANTS.standard).target;
  return deal({ seats, variant: VARIANTS[variant] ? variant : "standard", target, totals: Array(seats).fill(0), history: [], events: [] }, dealer);
};

const next = (s, seat) => (seat + 1) % s.seats;

/** The hand ends: `winner` (or null when the stock ran out twice) collects the others' cards. */
const endHand = (s, winner, { rummy = false } = {}) => {
  const left = s.hands.map((h) => M.handValue(h));
  const won = winner == null ? 0 : left.reduce((sum, v, seat) => sum + (seat === winner ? 0 : v), 0) * (rummy ? 2 : 1);
  const scores = s.hands.map((_, seat) => (seat === winner ? won : 0));
  s.totals = s.totals.map((t, seat) => t + scores[seat]);
  s.history = [...s.history, { hand: s.hand_no, winner, rummy, scores, left }];
  s.events.push({ type: "hand", winner, rummy, scores, totals: s.totals, hands: s.hands });
  s.reveal = s.hands.map((h) => [...h]);
  s.phase = s.totals.some((t) => t >= s.target) ? "done" : "between";
  s.turn = -1;
  return s;
};

/** Whether the play leaves only the card just taken from the discard pile (not allowed). */
const strandsTaken = (s, left) => s.taken && left.length === 1 && left[0] === s.taken;

/** One action (see the top); returns the next state or throws a rule error. */
const act = (state, seat, action) => {
  const s = structuredClone(state);
  s.events = [];
  if (action.type === "next") {
    if (s.phase !== "between") throw rule("The hand isn't over.");
    const { reveal, ...rest } = s;
    void reveal;
    return deal(rest, next(s, s.dealer));
  }
  if (s.phase === "between" || s.phase === "done") throw rule("The hand is over.");
  if (s.turn !== seat) throw rule("It isn't your turn.");
  const hand = s.hands[seat];

  if (action.type === "draw") {
    if (s.phase !== "draw") throw rule("You have already drawn.");
    if (action.from === "discard") {
      if (!s.discard.length) throw rule("The discard pile is empty.");
      const card = s.discard.pop();
      s.hands[seat] = M.sortHand([...hand, card]);
      s.taken = card;
      s.events.push({ type: "draw", seat, from: "discard", card });
    } else {
      if (!s.stock.length) {
        // The stock ran out: turn the discard pile over once; the second time the hand ends.
        if (s.turned || s.discard.length < 2) {
          s.events.push({ type: "stock_out" });
          return endHand(s, null);
        }
        const top = s.discard.pop();
        s.stock = s.discard.reverse();
        s.discard = [top];
        s.turned = true;
        s.events.push({ type: "turned" });
      }
      s.hands[seat] = M.sortHand([...hand, s.stock.pop()]);
      s.taken = null;
      s.events.push({ type: "draw", seat, from: "stock" });
    }
    s.phase = "play";
    s.played_now = false;
    return s;
  }
  if (s.phase !== "play") throw rule("Draw a card first.");

  if (action.type === "meld") {
    const cards = action.cards ?? [];
    const left = M.take(hand, cards);
    if (!left) throw rule("Those cards aren't all in your hand.");
    if (!M.meldKind(cards, ACE_HIGH)) throw rule("A meld is 3 or 4 of a kind, or 3 or more in a row in one suit.");
    if (strandsTaken(s, left)) throw rule("You can't be left holding only the card you took from the discard pile.");
    s.hands[seat] = left;
    s.melds.push({ owner: seat, cards: M.orderMeld(cards, ACE_HIGH) });
    s.events.push({ type: "meld", seat, cards });
    s.played_now = true;
    if (!left.length) return goOut(s, seat);
    return s;
  }
  if (action.type === "layoff") {
    const cards = action.cards ?? [];
    const meld = s.melds[action.meld];
    if (!meld) throw rule("Pick a meld on the table.");
    const left = M.take(hand, cards);
    if (!left || !cards.length) throw rule("Those cards aren't all in your hand.");
    const grown = M.extend(meld.cards, cards, ACE_HIGH);
    if (!grown) throw rule("Those cards don't fit that meld.");
    if (strandsTaken(s, left)) throw rule("You can't be left holding only the card you took from the discard pile.");
    s.hands[seat] = left;
    meld.cards = grown;
    s.events.push({ type: "layoff", seat, meld: action.meld, cards });
    s.played_now = true;
    if (!left.length) return goOut(s, seat);
    return s;
  }
  if (action.type === "discard") {
    const card = action.card;
    if (!hand.includes(card)) throw rule("That card isn't in your hand.");
    if (card === s.taken && hand.length > 1) throw rule("You can't discard the card you just took from the discard pile.");
    s.hands[seat] = M.take(hand, [card]);
    s.discard.push(card);
    s.events.push({ type: "discard", seat, card });
    if (!s.hands[seat].length) return goOut(s, seat);
    if (s.played_now) s.laid[seat] = true;
    s.turn = next(s, seat);
    s.phase = "draw";
    s.taken = null;
    return s;
  }
  throw rule("Draw, meld, lay off or discard.");
};

/** Out of cards: rummy when nothing was melded or laid off before this turn. */
const goOut = (s, seat) => {
  const rummy = !s.laid[seat];
  s.events.push({ type: "out", seat, rummy });
  return endHand(s, seat, { rummy });
};

/** Where `cards` could be laid off (a meld index), or -1. */
const layoffSpot = (s, cards) => s.melds.findIndex((m) => M.extend(m.cards, cards, ACE_HIGH));

/** The server's move: take a discard that makes a meld, meld and lay off what it can, shed the costliest deadwood. */
const autoAction = (s, seat) => {
  if (s.phase === "between") return { type: "next" };
  const hand = s.hands[seat];
  if (s.phase === "draw") {
    const top = s.discard.at(-1);
    if (top) {
      const before = M.bestArrangement(hand, ACE_HIGH).points;
      const after = M.bestArrangement([...hand, top], ACE_HIGH);
      const usable = after.melds.some((m) => m.includes(top)) && after.points < before + M.valueOf(top);
      if (usable) return { type: "draw", from: "discard" };
    }
    return { type: "draw", from: "stock" };
  }
  const best = M.bestArrangement(hand, ACE_HIGH);
  for (const meld of best.melds) {
    const left = M.take(hand, meld);
    if (left && !strandsTaken(s, left)) return { type: "meld", cards: meld };
  }
  for (const c of hand) {
    const spot = layoffSpot(s, [c]);
    const left = M.take(hand, [c]);
    if (spot >= 0 && !strandsTaken(s, left)) return { type: "layoff", meld: spot, cards: [c] };
  }
  const options = hand.filter((c) => c !== s.taken || hand.length === 1);
  const dead = best.deadwood.filter((c) => options.includes(c));
  const pool = dead.length ? dead : options;
  return { type: "discard", card: [...pool].sort((a, b) => M.valueOf(b) - M.valueOf(a))[0] };
};

const parse = (body) => {
  const type = String(body.type ?? "");
  const cards = Array.isArray(body.cards) ? body.cards.map(String).filter(M.isCard).slice(0, 13) : [];
  if (type === "draw") return { type, from: body.from === "discard" ? "discard" : "stock" };
  if (type === "meld") return { type, cards };
  if (type === "layoff") return { type, meld: Number(body.meld), cards };
  if (type === "discard") return { type, card: String(body.card ?? "") };
  throw rule("Draw, meld, lay off or discard.");
};

const publicOf = (s) =>
  s && {
    hand_no: s.hand_no,
    dealer: s.dealer,
    phase: s.phase,
    turn: s.turn,
    target: s.target,
    counts: s.hands.map((h) => h.length),
    stock: s.stock.length,
    discard_top: s.discard.at(-1) ?? null,
    discard_size: s.discard.length,
    melds: s.melds,
    totals: s.totals,
    history: s.history,
    taken: s.taken,
    turned: s.turned,
    reveal: s.phase === "between" || s.phase === "done" ? s.reveal : undefined,
  };

const seatView = (s, seat, { out } = {}) => {
  const mine = s.turn === seat && !out && s.phase !== "between" && s.phase !== "done";
  return { hand: s.hands[seat] ?? [], can_draw: mine && s.phase === "draw", can_play: mine && s.phase === "play" };
};

const scores = (s) => s.totals;

module.exports = { VARIANTS, handSize, newGame, deal, act, autoAction, parse, publicOf, seatView, scores, endHand };
