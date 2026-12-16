const random = require("../../../core/random");

// Trick-taking games on the card engine (cardgame.engine.js): Hearts,
// Spades, Euchre, Whist and Sergeant Major. A card is rank + suit ("TD"); in
// every game here the ace is high. Each game is a rules module with the
// engine's contract; the trick play itself (following suit, who wins, who
// leads next) is shared.
const ORDER = "23456789TJQKA";
const SUITS = "SHDC";
const rule = (message) => Object.assign(new Error(message), { rule: true });
const shuffle = (cards) => {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const deck = (ranks = ORDER) => [...SUITS].flatMap((s) => [...ranks].map((r) => r + s));
const rankOf = (c) => ORDER.indexOf(c[0]);
const SHOW = "SHCD";
const sortBy = (suitOf, value) => (hand) => [...hand].sort((a, b) => SHOW.indexOf(suitOf(a)) - SHOW.indexOf(suitOf(b)) || value(b) - value(a));
const sortHand = sortBy((c) => c[1], rankOf);
const teamOf = (seat) => seat % 2;

/**
 * The trick winner: the highest trump if any was played, else the highest
 * card of the suit led. `suitOf` and `value` let a game move cards between
 * suits (Euchre's left bower) and rank them its own way.
 */
const trickWinner = (cards, trump, suitOf = (c) => c[1], value = rankOf) => {
  const led = suitOf(cards[0].card);
  let best = cards[0];
  for (const x of cards.slice(1)) {
    const xs = suitOf(x.card);
    const bs = suitOf(best.card);
    if (xs === trump && bs !== trump) best = x;
    else if (xs === bs && value(x.card) > value(best.card)) best = x;
  }
  void led;
  return best;
};

/** Cards of the suit led if there are any, else every card. */
const following = (hand, trick, suitOf = (c) => c[1]) => {
  if (!trick.length) return [...hand];
  const led = suitOf(trick[0].card);
  const same = hand.filter((c) => suitOf(c) === led);
  return same.length ? same : [...hand];
};

/** The shared play of one card: checks it, adds it, settles the trick; `done(s)` when the hand's cards are all played. */
const playCard = (s, seat, card, { legal, winner, active = (x) => Array.from({ length: x.seats }, (_, i) => i), done }) => {
  if (!s.hands[seat].includes(card)) throw rule("That card isn't in your hand.");
  if (!legal(s, seat).includes(card)) throw rule(s.trick.length ? "Follow the suit led if you can." : "You can't lead that card now.");
  // One copy (two-deck games hold duplicates).
  s.hands[seat].splice(s.hands[seat].indexOf(card), 1);
  s.trick.push({ seat, card });
  s.events.push({ type: "play", seat, card });
  const players = active(s);
  if (s.trick.length < players.length) {
    // The next player still in this hand.
    let n = seat;
    do n = (n + 1) % s.seats;
    while (!players.includes(n));
    s.turn = n;
    return s;
  }
  const win = winner(s).seat;
  s.tricks[win] += 1;
  s.won_cards[win].push(...s.trick.map((x) => x.card));
  s.last_trick = { cards: s.trick, winner: win };
  s.events.push({ type: "trick", seat: win, cards: s.trick });
  s.trick = [];
  s.turn = win;
  s.trick_no = (s.trick_no ?? 0) + 1;
  if (players.every((p) => !s.hands[p].length)) return done(s);
  return s;
};

/** Plays the cheapest winning card when it can win, else its lowest card. */
const simplePlay = (options, s, seat, win) => {
  const value = (c) => rankOf(c);
  if (s.trick.length) {
    const winners = options.filter((c) => win([...s.trick, { seat, card: c }]).seat === seat);
    if (winners.length) return winners.sort((a, b) => value(a) - value(b))[0];
  }
  return [...options].sort((a, b) => value(a) - value(b))[0];
};

const basePublic = (s) => ({
  hand_no: s.hand_no,
  dealer: s.dealer,
  phase: s.phase,
  turn: s.turn,
  counts: s.hands.map((h) => h.length),
  trick: s.trick,
  last_trick: s.last_trick,
  tricks: s.tricks,
  trump: s.trump ?? null,
  totals: s.totals,
  target: s.target,
  history: s.history,
});

// =====================================================================
// Hearts: four players, no partners, lowest score wins.
// Pass three cards (left, right, across, then none, in turn); the 2 of clubs
// leads the first trick, where hearts and the queen of spades can't be played
// (a heart can when the hand is all point cards). Hearts can't be led until
// one (or the queen) has been played, unless the leader holds only hearts
// (holding only hearts and the queen, the queen must be led). Each heart 1,
// the queen of spades 13. Taking all 26 points shoots the moon: 26 to each
// opponent, or 26 off your own score if adding to theirs wouldn't leave you
// lowest; taking every trick shoots the sun (39). At 100 (50 on quick
// tables) the lowest score wins; ties share.
// =====================================================================
const hearts = (() => {
  const VARIANTS = { standard: { name: "To 100", target: 100 }, quick: { name: "To 50", target: 50 } };
  const PASS = ["left", "right", "across", "none"];
  const points = (c) => (c[1] === "H" ? 1 : c === "QS" ? 13 : 0);
  const deal = (s, dealer) => {
    const d = shuffle(deck());
    const hands = [[], [], [], []];
    d.forEach((c, i) => hands[(dealer + 1 + i) % 4].push(c));
    const hand_no = (s.hand_no ?? 0) + 1;
    const pass = PASS[(hand_no - 1) % 4];
    const next = { ...s, hand_no, dealer, hands: hands.map(sortHand), pass, passed: [null, null, null, null], trick: [], last_trick: null, tricks: [0, 0, 0, 0], won_cards: [[], [], [], []], broken: false, trick_no: 0, events: [...(s.events ?? []), { type: "deal", hand: hand_no, dealer, pass }] };
    if (pass === "none") return lead(next);
    return { ...next, phase: "pass", turn: (dealer + 1) % 4 };
  };
  const lead = (s) => ({ ...s, phase: "play", turn: s.hands.findIndex((h) => h.includes("2C")) });
  const newGame = ({ seats = 4, dealer = 0, variant = "standard" } = {}) => {
    if (seats !== 4) throw rule("Hearts is for four players.");
    const v = VARIANTS[variant] ? variant : "standard";
    return deal({ seats: 4, variant: v, target: VARIANTS[v].target, totals: [0, 0, 0, 0], history: [], events: [] }, dealer);
  };
  const legal = (s, seat) => {
    const hand = s.hands[seat];
    if (!s.trick.length) {
      if (s.trick_no === 0) return hand.includes("2C") ? ["2C"] : [];
      if (s.broken) return [...hand];
      const plain = hand.filter((c) => c[1] !== "H");
      if (plain.length && !(plain.length === 1 && plain[0] === "QS")) return plain;
      // Only hearts (and perhaps the queen): the queen if held, else any heart.
      return hand.includes("QS") ? ["QS"] : [...hand];
    }
    const options = following(hand, s.trick);
    if (s.trick_no !== 0 || options.some((c) => c[1] === s.trick[0].card[1])) return options;
    // First trick, void in clubs: no point cards, unless the hand is all point cards (and never the queen).
    const safe = options.filter((c) => !points(c));
    if (safe.length) return safe;
    const hearts_ = options.filter((c) => c !== "QS");
    return hearts_.length ? hearts_ : options;
  };
  const winner = (s) => trickWinner(s.trick, null);
  const endHand = (s) => {
    const taken = s.won_cards.map((cs) => cs.reduce((t, c) => t + points(c), 0));
    let add = [...taken];
    let shot = null;
    const sun = s.tricks.findIndex((t) => t === 13);
    const moon = taken.findIndex((t) => t === 26);
    if (sun >= 0 || moon >= 0) {
      const shooter = sun >= 0 ? sun : moon;
      const amount = sun >= 0 ? 39 : 26;
      shot = { seat: shooter, kind: sun >= 0 ? "sun" : "moon", amount };
      const theirs = s.totals.map((t, i) => (i === shooter ? t : t + amount));
      const lowest = Math.min(...theirs);
      add = theirs[shooter] <= lowest ? s.totals.map((_, i) => (i === shooter ? 0 : amount)) : s.totals.map((_, i) => (i === shooter ? -amount : 0));
    }
    s.totals = s.totals.map((t, i) => t + add[i]);
    s.history = [...s.history, { hand: s.hand_no, scores: add, taken, shot }];
    s.events.push({ type: "hand", scores: add, totals: s.totals, shot });
    s.phase = s.totals.some((t) => t >= s.target) ? "done" : "between";
    s.turn = -1;
    return s;
  };
  const act = (state, seat, action) => {
    const s = structuredClone(state);
    s.events = [];
    if (action.type === "next") {
      if (s.phase !== "between") throw rule("The hand isn't over.");
      return deal(s, (s.dealer + 1) % 4);
    }
    if (s.turn !== seat) throw rule("It isn't your turn.");
    if (s.phase === "pass") {
      if (action.type !== "pass") throw rule("Pick three cards to pass.");
      const cards = action.cards ?? [];
      if (cards.length !== 3 || new Set(cards).size !== 3 || !cards.every((c) => s.hands[seat].includes(c))) throw rule("Pick three of your cards.");
      s.passed[seat] = cards;
      s.hands[seat] = s.hands[seat].filter((c) => !cards.includes(c));
      s.events.push({ type: "passed", seat });
      if (s.passed.some((p) => !p)) {
        s.turn = (seat + 1) % 4;
        return s;
      }
      const shift = { left: 1, right: 3, across: 2 }[s.pass];
      s.passed.forEach((cards_, from) => s.hands[(from + shift) % 4].push(...cards_));
      s.hands = s.hands.map(sortHand);
      s.received = s.passed.map((_, to) => s.passed[(to - shift + 4) % 4]);
      s.events.push({ type: "exchanged", pass: s.pass });
      return lead(s);
    }
    if (s.phase !== "play" || action.type !== "play") throw rule("Play a card.");
    playCard(s, seat, action.card, { legal, winner, done: endHand });
    if (!s.broken && s.last_trick?.cards.some((x) => points(x.card))) s.broken = true;
    if (!s.broken && s.trick.some((x) => points(x.card))) s.broken = true;
    return s;
  };
  const autoAction = (s, seat) => {
    if (s.phase === "between") return { type: "next" };
    if (s.phase === "pass") {
      // Pass the queen, the high hearts and the highest cards.
      const danger = (c) => (c === "QS" ? 100 : c === "AS" || c === "KS" ? 60 : (c[1] === "H" ? 20 : 0) + rankOf(c));
      return { type: "pass", cards: [...s.hands[seat]].sort((a, b) => danger(b) - danger(a)).slice(0, 3) };
    }
    const options = legal(s, seat);
    if (s.trick.length) {
      // Duck under the winning card if possible; void: dump the queen, then the highest heart, then the highest card.
      const led = s.trick[0].card[1];
      const best = winner({ trick: s.trick });
      const follows = options.filter((c) => c[1] === led);
      if (follows.length) {
        const under = follows.filter((c) => rankOf(c) < rankOf(best.card)).sort((a, b) => rankOf(b) - rankOf(a));
        return { type: "play", card: under[0] ?? (s.trick.length === 3 && !s.trick.some((x) => points(x.card)) ? follows.sort((a, b) => rankOf(b) - rankOf(a))[0] : follows.sort((a, b) => rankOf(a) - rankOf(b))[0]) };
      }
      if (options.includes("QS")) return { type: "play", card: "QS" };
      const heart = options.filter((c) => c[1] === "H").sort((a, b) => rankOf(b) - rankOf(a))[0];
      return { type: "play", card: heart ?? [...options].sort((a, b) => rankOf(b) - rankOf(a))[0] };
    }
    return { type: "play", card: [...options].sort((a, b) => rankOf(a) - rankOf(b))[0] };
  };
  const parse = (body) => {
    const type = String(body.type ?? "");
    if (type === "pass") return { type, cards: Array.isArray(body.cards) ? body.cards.map(String).slice(0, 3) : [] };
    if (type === "play") return { type, card: String(body.card ?? "") };
    throw rule("Pass cards or play a card.");
  };
  const publicOf = (s) => s && { ...basePublic(s), pass: s.pass, passing: s.phase === "pass" ? s.passed.map(Boolean) : undefined, broken: s.broken, taken: s.won_cards.map((cs) => cs.reduce((t, c) => t + points(c), 0)) };
  const seatView = (s, seat, { out } = {}) => {
    const mine = s.turn === seat && !out;
    return { hand: s.hands[seat] ?? [], can_pass: mine && s.phase === "pass", playable: mine && s.phase === "play" ? legal(s, seat) : [], received: s.phase === "play" && s.trick_no === 0 && s.received ? s.received[seat] : undefined };
  };
  const scores = (s) => s.totals.map((t) => -t);
  return { VARIANTS, newGame, act, autoAction, parse, publicOf, seatView, scores, legal, points, endsTurn: () => true };
})();

// =====================================================================
// Spades: partnerships (seats 0 and 2 against 1 and 3); spades always trump.
// Everyone bids 0 (nil) to 13 tricks. The player after the dealer leads; no
// spade can be led until spades are broken (unless the leader holds only
// spades), and none played on the first trick while you can play another
// card. A side that takes at least its bid (the partners' bids added, a nil
// bidder's apart) scores 10 a trick bid plus 1 a trick over (a bag); short,
// it loses 10 a trick bid. Every 10 bags cost 100. Nil: +100 if the bidder
// takes no trick, -100 if they take any (their tricks count only as bags).
// The game ends when a side reaches 500 (250 on quick tables) or falls to
// -200: the higher score wins; level scores play another hand.
// =====================================================================
const spades = (() => {
  const VARIANTS = { standard: { name: "To 500", target: 500 }, quick: { name: "To 250", target: 250 } };
  const LOSE_AT = -200;
  const deal = (s, dealer) => {
    const d = shuffle(deck());
    const hands = [[], [], [], []];
    d.forEach((c, i) => hands[(dealer + 1 + i) % 4].push(c));
    const hand_no = (s.hand_no ?? 0) + 1;
    return { ...s, hand_no, dealer, hands: hands.map(sortHand), bids: [null, null, null, null], phase: "bid", turn: (dealer + 1) % 4, trick: [], last_trick: null, tricks: [0, 0, 0, 0], won_cards: [[], [], [], []], broken: false, trick_no: 0, trump: "S", events: [...(s.events ?? []), { type: "deal", hand: hand_no, dealer }] };
  };
  const newGame = ({ seats = 4, dealer = 0, variant = "standard" } = {}) => {
    if (seats !== 4) throw rule("Spades is for four players.");
    const v = VARIANTS[variant] ? variant : "standard";
    return deal({ seats: 4, variant: v, target: VARIANTS[v].target, totals: [0, 0], bags: [0, 0], history: [], events: [] }, dealer);
  };
  const legal = (s, seat) => {
    const hand = s.hands[seat];
    if (!s.trick.length) {
      const plain = hand.filter((c) => c[1] !== "S");
      return s.broken || !plain.length ? [...hand] : plain;
    }
    const options = following(hand, s.trick);
    if (s.trick_no === 0 && !options.some((c) => c[1] === s.trick[0].card[1])) {
      const plain = options.filter((c) => c[1] !== "S");
      if (plain.length) return plain;
    }
    return options;
  };
  const winner = (s) => trickWinner(s.trick, "S");
  const endHand = (s) => {
    const add = [0, 0];
    const detail = [0, 1].map((team) => {
      const seats = [team, team + 2];
      let score = 0;
      let bags = 0;
      const contract = seats.reduce((t, p) => t + (s.bids[p] || 0), 0);
      const counted = seats.reduce((t, p) => t + (s.bids[p] === 0 ? 0 : s.tricks[p]), 0);
      for (const p of seats) {
        if (s.bids[p] !== 0) continue;
        if (s.tricks[p] === 0) score += 100;
        else {
          score -= 100;
          bags += s.tricks[p];
          score += s.tricks[p];
        }
      }
      if (contract > 0) {
        if (counted >= contract) {
          score += contract * 10 + (counted - contract);
          bags += counted - contract;
        } else score -= contract * 10;
      } else if (counted > 0) {
        // Both bid nil: any tricks are bags.
        score += counted;
        bags += counted;
      }
      let total = s.bags[team] + bags;
      while (total >= 10) {
        score -= 100;
        total -= 10;
      }
      s.bags[team] = total;
      add[team] = score;
      return { contract, tricks: counted, score, bags };
    });
    s.totals = s.totals.map((t, i) => t + add[i]);
    s.history = [...s.history, { hand: s.hand_no, bids: s.bids, tricks: s.tricks, scores: add, detail }];
    s.events.push({ type: "hand", scores: add, totals: s.totals });
    const over = s.totals.some((t) => t >= s.target || t <= LOSE_AT) && s.totals[0] !== s.totals[1];
    s.phase = over ? "done" : "between";
    s.turn = -1;
    return s;
  };
  const act = (state, seat, action) => {
    const s = structuredClone(state);
    s.events = [];
    if (action.type === "next") {
      if (s.phase !== "between") throw rule("The hand isn't over.");
      return deal(s, (s.dealer + 1) % 4);
    }
    if (s.turn !== seat) throw rule("It isn't your turn.");
    if (s.phase === "bid") {
      const bid = Number(action.bid);
      if (action.type !== "bid" || !Number.isInteger(bid) || bid < 0 || bid > 13) throw rule("Bid 0 (nil) to 13 tricks.");
      s.bids[seat] = bid;
      s.events.push({ type: "bid", seat, bid });
      if (s.bids.every((b) => b != null)) {
        s.phase = "play";
        s.turn = (s.dealer + 1) % 4;
      } else s.turn = (seat + 1) % 4;
      return s;
    }
    if (s.phase !== "play" || action.type !== "play") throw rule("Play a card.");
    playCard(s, seat, action.card, { legal, winner, done: endHand });
    const lastCards = s.phase === "play" ? [...s.trick, ...(s.last_trick?.cards ?? [])] : [];
    if (lastCards.some((x) => x.card[1] === "S")) s.broken = true;
    return s;
  };
  const autoBid = (hand) => {
    let t = 0;
    for (const c of hand) {
      const len = hand.filter((x) => x[1] === c[1]).length;
      if (c[0] === "A") t += 1;
      else if (c[0] === "K" && len <= 5) t += 0.8;
      else if (c[0] === "Q" && len <= 4 && c[1] === "S") t += 0.5;
    }
    t += Math.max(0, hand.filter((c) => c[1] === "S").length - 3) * 0.8;
    return Math.max(1, Math.round(t));
  };
  const autoAction = (s, seat) => {
    if (s.phase === "between") return { type: "next" };
    if (s.phase === "bid") return { type: "bid", bid: autoBid(s.hands[seat]) };
    const options = legal(s, seat);
    // Don't overtake a partner already winning.
    if (s.trick.length >= 2 && teamOf(winner(s).seat) === teamOf(seat)) return { type: "play", card: [...options].sort((a, b) => rankOf(a) + (a[1] === "S" ? 13 : 0) - (rankOf(b) + (b[1] === "S" ? 13 : 0)))[0] };
    return { type: "play", card: simplePlay(options, s, seat, (cards) => trickWinner(cards, "S")) };
  };
  const parse = (body) => {
    const type = String(body.type ?? "");
    if (type === "bid") return { type, bid: Number(body.bid) };
    if (type === "play") return { type, card: String(body.card ?? "") };
    throw rule("Bid or play a card.");
  };
  const publicOf = (s) => s && { ...basePublic(s), bids: s.bids, bags: s.bags, broken: s.broken };
  const seatView = (s, seat, { out } = {}) => {
    const mine = s.turn === seat && !out;
    return { hand: s.hands[seat] ?? [], can_bid: mine && s.phase === "bid", playable: mine && s.phase === "play" ? legal(s, seat) : [] };
  };
  const scores = (s) => [0, 1, 2, 3].map((p) => s.totals[teamOf(p)]);
  return { VARIANTS, newGame, act, autoAction, parse, publicOf, seatView, scores, legal, autoBid, endsTurn: () => true };
})();

// =====================================================================
// Euchre: partnerships, 24 cards (9 to ace), five each. Trumps rank: the jack
// of trumps (right bower), the other jack of the same colour (left bower,
// a trump for the hand), then A K Q 10 9. One card is turned up: from the
// dealer's left each may order it up (it becomes trumps; the dealer takes it
// and discards) or pass; if all pass, each may name another suit, and the
// dealer must name one if it comes back to them. Whoever makes trumps may go
// alone (their partner sits out). The player after the dealer leads (the
// next one in if they sit out). Makers taking 3-4 tricks score 1, all 5 score
// 2 (4 alone); held to 2 or fewer (euchred), the defenders score 2. First
// side to 10 (5 on quick tables).
// =====================================================================
const euchre = (() => {
  const VARIANTS = { standard: { name: "To 10", target: 10 }, quick: { name: "To 5", target: 5 } };
  const SAME_COLOUR = { S: "C", C: "S", H: "D", D: "H" };
  const suitIn = (trump) => (c) => (trump && c[0] === "J" && c[1] === SAME_COLOUR[trump] ? trump : c[1]);
  const valueIn = (trump) => (c) => {
    if (trump && c[0] === "J" && c[1] === trump) return 100;
    if (trump && c[0] === "J" && c[1] === SAME_COLOUR[trump]) return 99;
    return rankOf(c);
  };
  const deal = (s, dealer) => {
    const d = shuffle(deck("9TJQKA"));
    const hands = [[], [], [], []];
    for (let i = 0; i < 20; i += 1) hands[(dealer + 1 + i) % 4].push(d.pop());
    const hand_no = (s.hand_no ?? 0) + 1;
    return { ...s, hand_no, dealer, hands: hands.map(sortHand), up: d.pop(), kitty: d, phase: "order", turn: (dealer + 1) % 4, passes: 0, trump: null, maker: null, alone: null, out: null, trick: [], last_trick: null, tricks: [0, 0, 0, 0], won_cards: [[], [], [], []], trick_no: 0, events: [...(s.events ?? []), { type: "deal", hand: hand_no, dealer }] };
  };
  const newGame = ({ seats = 4, dealer = 0, variant = "standard" } = {}) => {
    if (seats !== 4) throw rule("Euchre is for four players.");
    const v = VARIANTS[variant] ? variant : "standard";
    return deal({ seats: 4, variant: v, target: VARIANTS[v].target, totals: [0, 0], history: [], events: [] }, dealer);
  };
  const activeOf = (s) => [0, 1, 2, 3].filter((p) => p !== s.out);
  const legal = (s, seat) => following(s.hands[seat], s.trick, suitIn(s.trump));
  const winner = (s) => trickWinner(s.trick, s.trump, suitIn(s.trump), valueIn(s.trump));
  const sorted = (s, hand) => sortBy(suitIn(s.trump), valueIn(s.trump))(hand);
  const startPlay = (s) => {
    s.phase = "play";
    let lead = (s.dealer + 1) % 4;
    if (lead === s.out) lead = (lead + 1) % 4;
    s.turn = lead;
    s.hands = s.hands.map((h) => sorted(s, h));
    return s;
  };
  const endHand = (s) => {
    const makers = teamOf(s.maker);
    const taken = activeOf(s).filter((p) => teamOf(p) === makers).reduce((t, p) => t + s.tricks[p], 0);
    const add = [0, 0];
    let kind;
    if (taken >= 3) {
      kind = taken === 5 ? (s.alone != null ? "alone march" : "march") : "made";
      add[makers] = taken === 5 ? (s.alone != null ? 4 : 2) : 1;
    } else {
      kind = "euchred";
      add[1 - makers] = 2;
    }
    s.totals = s.totals.map((t, i) => t + add[i]);
    s.history = [...s.history, { hand: s.hand_no, maker: s.maker, trump: s.trump, alone: s.alone != null, taken, kind, scores: add }];
    s.events.push({ type: "hand", kind, scores: add, totals: s.totals });
    s.phase = s.totals.some((t) => t >= s.target) ? "done" : "between";
    s.turn = -1;
    return s;
  };
  const makeTrump = (s, seat, suit, alone) => {
    s.trump = suit;
    s.maker = seat;
    if (alone) {
      s.alone = seat;
      s.out = (seat + 2) % 4;
    }
    s.events.push({ type: "trump", seat, suit, alone: Boolean(alone) });
  };
  const act = (state, seat, action) => {
    const s = structuredClone(state);
    s.events = [];
    if (action.type === "next") {
      if (s.phase !== "between") throw rule("The hand isn't over.");
      return deal(s, (s.dealer + 1) % 4);
    }
    if (s.turn !== seat) throw rule("It isn't your turn.");
    if (s.phase === "order") {
      if (action.type === "pass") {
        s.events.push({ type: "pass", seat });
        s.passes += 1;
        if (s.passes === 4) {
          s.phase = "name";
          s.passes = 0;
        }
        s.turn = (seat + 1) % 4;
        return s;
      }
      if (action.type !== "order") throw rule("Order it up or pass.");
      makeTrump(s, seat, s.up[1], action.alone);
      // The dealer takes the up-card and discards (not when sitting out).
      if (s.out === s.dealer) return startPlay(s);
      s.hands[s.dealer].push(s.up);
      s.phase = "discard";
      s.turn = s.dealer;
      return s;
    }
    if (s.phase === "name") {
      if (action.type === "pass") {
        if (seat === s.dealer) throw rule("The dealer must name a suit.");
        s.events.push({ type: "pass", seat });
        s.turn = (seat + 1) % 4;
        return s;
      }
      if (action.type !== "name" || !SUITS.includes(action.suit) || action.suit === s.up[1]) throw rule("Name a suit other than the turned-down card's.");
      makeTrump(s, seat, action.suit, action.alone);
      return startPlay(s);
    }
    if (s.phase === "discard") {
      if (action.type !== "discard" || !s.hands[seat].includes(action.card)) throw rule("Discard a card.");
      s.hands[seat] = s.hands[seat].filter((c) => c !== action.card);
      s.events.push({ type: "discard", seat });
      return startPlay(s);
    }
    if (s.phase !== "play" || action.type !== "play") throw rule("Play a card.");
    return playCard(s, seat, action.card, { legal, winner, active: activeOf, done: endHand });
  };
  /** How strong a hand would be with `trump`: bowers, trumps and side aces. */
  const strength = (hand, trump) => hand.reduce((t, c) => t + (suitIn(trump)(c) === trump ? (valueIn(trump)(c) >= 99 ? 3 : 1.5 + rankOf(c) / 12) : c[0] === "A" ? 1 : 0), 0);
  const autoAction = (s, seat) => {
    if (s.phase === "between") return { type: "next" };
    const hand = s.hands[seat];
    if (s.phase === "order") {
      const withUp = seat === s.dealer ? [...hand, s.up] : hand;
      return strength(withUp, s.up[1]) >= 7 ? { type: "order" } : { type: "pass" };
    }
    if (s.phase === "name") {
      const best = [...SUITS].filter((x) => x !== s.up[1]).sort((a, b) => strength(hand, b) - strength(hand, a))[0];
      return strength(hand, best) >= 6.5 || seat === s.dealer ? { type: "name", suit: best } : { type: "pass" };
    }
    if (s.phase === "discard") return { type: "discard", card: [...hand].sort((a, b) => (suitIn(s.trump)(a) === s.trump) - (suitIn(s.trump)(b) === s.trump) || valueIn(s.trump)(a) - valueIn(s.trump)(b))[0] };
    const options = legal(s, seat);
    const v = valueIn(s.trump);
    const val = (c) => v(c) + (suitIn(s.trump)(c) === s.trump ? 50 : 0);
    const win = (cards) => trickWinner(cards, s.trump, suitIn(s.trump), v);
    if (s.trick.length && teamOf(winner(s).seat) === teamOf(seat)) return { type: "play", card: [...options].sort((a, b) => val(a) - val(b))[0] };
    if (s.trick.length) {
      const winners = options.filter((c) => win([...s.trick, { seat, card: c }]).seat === seat);
      if (winners.length) return { type: "play", card: winners.sort((a, b) => val(a) - val(b))[0] };
      return { type: "play", card: [...options].sort((a, b) => val(a) - val(b))[0] };
    }
    return { type: "play", card: [...options].sort((a, b) => val(b) - val(a))[0] };
  };
  const parse = (body) => {
    const type = String(body.type ?? "");
    if (type === "pass") return { type };
    if (type === "order") return { type, alone: body.alone === true };
    if (type === "name") return { type, suit: String(body.suit ?? ""), alone: body.alone === true };
    if (type === "discard" || type === "play") return { type, card: String(body.card ?? "") };
    throw rule("Order up, name a suit, pass, discard or play.");
  };
  const publicOf = (s) => s && { ...basePublic(s), up: s.phase === "order" || s.phase === "name" || (s.phase === "discard" && s.up) ? s.up : null, turned_down: s.phase === "name" ? s.up : null, maker: s.maker, alone: s.alone, out: s.out };
  const seatView = (s, seat, { out } = {}) => {
    const mine = s.turn === seat && !out;
    return { hand: s.hands[seat] ?? [], can_order: mine && s.phase === "order", can_name: mine && s.phase === "name", must_name: mine && s.phase === "name" && seat === s.dealer, can_discard: mine && s.phase === "discard", playable: mine && s.phase === "play" ? legal(s, seat) : [] };
  };
  const scores = (s) => [0, 1, 2, 3].map((p) => s.totals[teamOf(p)]);
  return { VARIANTS, newGame, act, autoAction, parse, publicOf, seatView, scores, legal, suitIn, valueIn, endsTurn: () => true };
})();

// =====================================================================
// Whist: partnerships, 13 cards each; the dealer's last card is turned up
// and its suit is trumps (the dealer takes it into hand at their first
// play). The player after the dealer leads; follow suit if you can, else
// play anything; trumps can be led at any time. Each trick a side takes over
// six scores 1. First side to 7 (5 on quick tables).
// =====================================================================
const whist = (() => {
  const VARIANTS = { standard: { name: "To 7", target: 7 }, quick: { name: "To 5", target: 5 } };
  const deal = (s, dealer) => {
    const d = shuffle(deck());
    const hands = [[], [], [], []];
    d.forEach((c, i) => hands[(dealer + 1 + i) % 4].push(c));
    const hand_no = (s.hand_no ?? 0) + 1;
    // The last card dealt (the dealer's) is turned up for trumps.
    const up = d.at(-1);
    return { ...s, hand_no, dealer, hands: hands.map(sortHand), up, trump: up[1], phase: "play", turn: (dealer + 1) % 4, trick: [], last_trick: null, tricks: [0, 0, 0, 0], won_cards: [[], [], [], []], trick_no: 0, events: [...(s.events ?? []), { type: "deal", hand: hand_no, dealer, up }] };
  };
  const newGame = ({ seats = 4, dealer = 0, variant = "standard" } = {}) => {
    if (seats !== 4) throw rule("Whist is for four players.");
    const v = VARIANTS[variant] ? variant : "standard";
    return deal({ seats: 4, variant: v, target: VARIANTS[v].target, totals: [0, 0], history: [], events: [] }, dealer);
  };
  const legal = (s, seat) => following(s.hands[seat], s.trick);
  const winner = (s) => trickWinner(s.trick, s.trump);
  const endHand = (s) => {
    const sides = [s.tricks[0] + s.tricks[2], s.tricks[1] + s.tricks[3]];
    const add = sides.map((t) => Math.max(0, t - 6));
    s.totals = s.totals.map((t, i) => t + add[i]);
    s.history = [...s.history, { hand: s.hand_no, trump: s.trump, tricks: sides, scores: add }];
    s.events.push({ type: "hand", scores: add, totals: s.totals });
    s.phase = s.totals.some((t) => t >= s.target) ? "done" : "between";
    s.turn = -1;
    return s;
  };
  const act = (state, seat, action) => {
    const s = structuredClone(state);
    s.events = [];
    if (action.type === "next") {
      if (s.phase !== "between") throw rule("The hand isn't over.");
      return deal(s, (s.dealer + 1) % 4);
    }
    if (s.turn !== seat) throw rule("It isn't your turn.");
    if (s.phase !== "play" || action.type !== "play") throw rule("Play a card.");
    if (seat === s.dealer) s.up = null;
    return playCard(s, seat, action.card, { legal, winner, done: endHand });
  };
  const autoAction = (s, seat) => {
    if (s.phase === "between") return { type: "next" };
    const options = legal(s, seat);
    if (s.trick.length >= 2 && teamOf(winner(s).seat) === teamOf(seat)) return { type: "play", card: [...options].sort((a, b) => rankOf(a) + (a[1] === s.trump ? 13 : 0) - (rankOf(b) + (b[1] === s.trump ? 13 : 0)))[0] };
    return { type: "play", card: simplePlay(options, s, seat, (cards) => trickWinner(cards, s.trump)) };
  };
  const parse = (body) => {
    if (String(body.type) !== "play") throw rule("Play a card.");
    return { type: "play", card: String(body.card ?? "") };
  };
  const publicOf = (s) => s && { ...basePublic(s), up: s.up };
  const seatView = (s, seat, { out } = {}) => ({ hand: s.hands[seat] ?? [], playable: s.turn === seat && !out && s.phase === "play" ? legal(s, seat) : [] });
  const scores = (s) => [0, 1, 2, 3].map((p) => s.totals[teamOf(p)]);
  return { VARIANTS, newGame, act, autoAction, parse, publicOf, seatView, scores, legal, endsTurn: () => true };
})();

// =====================================================================
// Sergeant Major (9-5-3, here 8-5-3): three players, 16 cards each and a
// 4-card kitty. Targets: the dealer 8 tricks, the player on their left 5, on
// their right 3. From the second hand, players over their last target
// exchange with those under it: an over-tricker gives a card for each trick
// the under-tricker was short (two over-trickers: each gives as many as they
// were over), and for every card given the under-tricker must hand back the
// highest card they hold of that suit. Then the dealer names trumps,
// discards four and takes the kitty; the player on the dealer's left leads.
// The first player to take 12 tricks in a hand wins at once. (Time up: the
// best running total of tricks over target wins.)
// =====================================================================
const sergeant = (() => {
  const VARIANTS = { standard: { name: "First to 12 tricks" } };
  const targetsFor = (dealer) => {
    const t = [0, 0, 0];
    t[dealer] = 8;
    t[(dealer + 1) % 3] = 5;
    t[(dealer + 2) % 3] = 3;
    return t;
  };
  const deal = (s, dealer) => {
    const d = shuffle(deck());
    const hands = [[], [], []];
    for (let i = 0; i < 48; i += 1) hands[(dealer + 1 + i) % 3].push(d.pop());
    const hand_no = (s.hand_no ?? 0) + 1;
    const next = { ...s, hand_no, dealer, targets: targetsFor(dealer), hands: hands.map(sortHand), kitty: d, trump: null, trick: [], last_trick: null, tricks: [0, 0, 0], won_cards: [[], [], []], trick_no: 0, exchanges: [], events: [...(s.events ?? []), { type: "deal", hand: hand_no, dealer }] };
    // Exchanges owed from the last hand.
    const diff = s.last_diff;
    if (diff) {
      const over = [0, 1, 2].filter((p) => diff[p] > 0);
      const under = [0, 1, 2].filter((p) => diff[p] < 0);
      if (over.length === 1) for (const u of under) next.exchanges.push({ from: over[0], to: u, count: -diff[u], given: 0 });
      else if (over.length === 2 && under.length === 1) {
        // The one with the higher target this hand goes first.
        const ordered = [...over].sort((a, b) => next.targets[b] - next.targets[a]);
        for (const o of ordered) next.exchanges.push({ from: o, to: under[0], count: diff[o], given: 0 });
      }
      next.exchanges = next.exchanges.filter((x) => x.count > 0);
    }
    if (next.exchanges.length) return { ...next, phase: "exchange", turn: next.exchanges[0].from };
    return { ...next, phase: "trump", turn: dealer };
  };
  const newGame = ({ seats = 3, dealer = 0 } = {}) => {
    if (seats !== 3) throw rule("Sergeant Major is for three players.");
    return deal({ seats: 3, variant: "standard", target: 12, totals: [0, 0, 0], history: [], winner: null, last_diff: null, events: [] }, dealer);
  };
  const legal = (s, seat) => following(s.hands[seat], s.trick);
  const winner = (s) => trickWinner(s.trick, s.trump);
  const endHand = (s) => {
    const diff = s.tricks.map((t, i) => t - s.targets[i]);
    s.totals = s.totals.map((t, i) => t + diff[i]);
    s.last_diff = diff;
    s.history = [...s.history, { hand: s.hand_no, targets: s.targets, tricks: s.tricks, scores: diff }];
    s.events.push({ type: "hand", scores: diff, totals: s.totals });
    s.phase = "between";
    s.turn = -1;
    return s;
  };
  const act = (state, seat, action) => {
    const s = structuredClone(state);
    s.events = [];
    if (action.type === "next") {
      if (s.phase !== "between") throw rule("The hand isn't over.");
      return deal(s, (s.dealer + 1) % 3);
    }
    if (s.turn !== seat) throw rule("It isn't your turn.");
    if (s.phase === "exchange") {
      const x = s.exchanges[0];
      if (action.type !== "give" || !s.hands[seat].includes(action.card)) throw rule("Give the player a card.");
      const card = action.card;
      s.hands[seat] = s.hands[seat].filter((c) => c !== card);
      s.hands[x.to].push(card);
      // The under-tricker returns their highest card of that suit (it may be the one just given).
      const back = s.hands[x.to].filter((c) => c[1] === card[1]).sort((a, b) => rankOf(b) - rankOf(a))[0];
      s.hands[x.to] = s.hands[x.to].filter((c) => c !== back);
      s.hands[seat].push(back);
      s.hands = s.hands.map(sortHand);
      s.events.push({ type: "exchange", from: seat, to: x.to });
      x.given += 1;
      if (x.given >= x.count) s.exchanges.shift();
      if (s.exchanges.length) s.turn = s.exchanges[0].from;
      else {
        s.phase = "trump";
        s.turn = s.dealer;
      }
      return s;
    }
    if (s.phase === "trump") {
      if (action.type !== "trump" || !SUITS.includes(action.suit)) throw rule("Name trumps.");
      s.trump = action.suit;
      s.phase = "discard";
      s.events.push({ type: "trump", seat, suit: s.trump });
      return s;
    }
    if (s.phase === "discard") {
      const cards = action.cards ?? [];
      if (action.type !== "discard" || cards.length !== 4 || new Set(cards).size !== 4 || !cards.every((c) => s.hands[seat].includes(c))) throw rule("Discard four cards (then you take the kitty).");
      s.hands[seat] = sortHand([...s.hands[seat].filter((c) => !cards.includes(c)), ...s.kitty]);
      s.kitty = cards;
      s.phase = "play";
      s.turn = (s.dealer + 1) % 3;
      s.events.push({ type: "kitty", seat });
      return s;
    }
    if (s.phase !== "play" || action.type !== "play") throw rule("Play a card.");
    playCard(s, seat, action.card, { legal, winner, done: endHand });
    // Twelve tricks wins at once.
    const twelve = s.tricks.findIndex((t) => t >= 12);
    if (twelve >= 0 && s.phase !== "done") {
      s.winner = twelve;
      s.totals = s.totals.map((t, i) => (i === twelve ? t + 1000 : t));
      s.phase = "done";
      s.turn = -1;
      s.events.push({ type: "game", winner: twelve });
    }
    return s;
  };
  const autoAction = (s, seat) => {
    if (s.phase === "between") return { type: "next" };
    const hand = s.hands[seat];
    if (s.phase === "exchange") return { type: "give", card: [...hand].sort((a, b) => rankOf(a) - rankOf(b))[0] };
    if (s.phase === "trump") {
      const by = [...SUITS].map((x) => ({ x, n: hand.filter((c) => c[1] === x).reduce((t, c) => t + 1 + rankOf(c) / 12, 0) }));
      return { type: "trump", suit: by.sort((a, b) => b.n - a.n)[0].x };
    }
    if (s.phase === "discard") return { type: "discard", cards: [...hand].filter((c) => c[1] !== s.trump).sort((a, b) => rankOf(a) - rankOf(b)).concat(hand.filter((c) => c[1] === s.trump)).slice(0, 4) };
    return { type: "play", card: simplePlay(legal(s, seat), s, seat, (cards) => trickWinner(cards, s.trump)) };
  };
  const parse = (body) => {
    const type = String(body.type ?? "");
    if (type === "give" || type === "play") return { type, card: String(body.card ?? "") };
    if (type === "trump") return { type, suit: String(body.suit ?? "") };
    if (type === "discard") return { type, cards: Array.isArray(body.cards) ? body.cards.map(String).slice(0, 4) : [] };
    throw rule("Give, name trumps, discard or play.");
  };
  const publicOf = (s) => s && { ...basePublic(s), targets: s.targets, exchanges: s.exchanges, winner: s.winner, kitty_size: s.kitty?.length ?? 0 };
  const seatView = (s, seat, { out } = {}) => {
    const mine = s.turn === seat && !out;
    return { hand: s.hands[seat] ?? [], can_give: mine && s.phase === "exchange", can_trump: mine && s.phase === "trump", can_discard: mine && s.phase === "discard", playable: mine && s.phase === "play" ? legal(s, seat) : [] };
  };
  const scores = (s) => s.totals;
  return { VARIANTS, newGame, act, autoAction, parse, publicOf, seatView, scores, legal, targetsFor, endsTurn: () => true };
})();

module.exports = { hearts, spades, euchre, whist, sergeant, trickWinner, following, rankOf, shuffle, deck, sortHand, playCard, basePublic, simplePlay, teamOf };
