const random = require("../../../core/random");

// Three classic family games on the card engine (cardgame.engine.js): Crazy
// Eights, Go Fish and Old Maid. One 52-card deck; a card is rank + suit
// ("TD" the ten of diamonds).
const RANKS = "A23456789TJQK";
const SUITS = "SHDC";
const rankOf = (c) => RANKS.indexOf(c[0]) + 1;
const rule = (message) => Object.assign(new Error(message), { rule: true });
const deck52 = () => [...SUITS].flatMap((s) => [...RANKS].map((r) => r + s));
const shuffle = (cards) => {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const ORDER = "SHCD";
const sortHand = (hand) => [...hand].sort((a, b) => ORDER.indexOf(a[1]) - ORDER.indexOf(b[1]) || rankOf(a) - rankOf(b));
const byRank = (hand) => [...hand].sort((a, b) => rankOf(a) - rankOf(b) || ORDER.indexOf(a[1]) - ORDER.indexOf(b[1]));

// ---- Crazy Eights ----
// 2 to 4 players: 7 cards each with two, 5 with more; one card up starts the
// pile (an 8 turned up goes back into the stock). On your turn play a card
// of the suit or rank on top, or any 8 (then name the suit to follow). If you
// can't play you draw one card: if it can be played you must play it; if
// not, your turn ends. An empty stock is made again from the pile (all but
// its top card), shuffled. The first to empty their hand ends the round; the
// others score the cards they hold: 8s 50, court cards 10, aces 1, the rest
// their number. When anyone reaches 100 (50 on quick tables) the lowest
// total wins; ties share.
const eights = (() => {
  const VARIANTS = { standard: { name: "To 100", target: 100 }, quick: { name: "To 50", target: 50 } };
  const penalty = (c) => (c[0] === "8" ? 50 : "TJQK".includes(c[0]) ? 10 : rankOf(c));
  const deal = (s, dealer) => {
    let deck = shuffle(deck52());
    const n = s.seats === 2 ? 7 : 5;
    const hands = Array.from({ length: s.seats }, () => []);
    for (let k = 0; k < n * s.seats; k += 1) hands[(dealer + 1 + k) % s.seats].push(deck.pop());
    // An 8 turned up is buried in the stock and another card turned.
    let up = deck.pop();
    while (up[0] === "8") {
      deck.splice(random.integer(0, deck.length), 0, up);
      up = deck.pop();
    }
    deck = deck.filter(Boolean);
    return { ...s, hand_no: (s.hand_no ?? 0) + 1, dealer, hands: hands.map(sortHand), stock: deck, pile: [up], suit: up[1], phase: "play", drawn: null, turn: (dealer + 1) % s.seats, events: [...(s.events ?? []), { type: "deal", hand: (s.hand_no ?? 0) + 1, dealer }] };
  };
  const newGame = ({ seats = 4, dealer = 0, variant = "standard" } = {}) => {
    if (seats < 2 || seats > 4) throw rule("Crazy Eights is for 2 to 4 players.");
    const v = VARIANTS[variant] ? variant : "standard";
    return deal({ seats, variant: v, target: VARIANTS[v].target, totals: Array(seats).fill(0), history: [], events: [] }, dealer);
  };
  const fits = (s, c) => c[0] === "8" || c[1] === s.suit || c[0] === s.pile.at(-1)[0];
  const legal = (s, seat) => (s.phase === "drawn" ? (fits(s, s.drawn) ? [s.drawn] : []) : s.hands[seat].filter((c) => fits(s, c)));
  const next = (s, seat) => (seat + 1) % s.seats;
  const refill = (s) => {
    if (s.stock.length || s.pile.length < 2) return;
    const top = s.pile.pop();
    s.stock = shuffle(s.pile);
    s.pile = [top];
    s.events.push({ type: "reshuffle" });
  };
  const endRound = (s, winner) => {
    const scores = s.hands.map((h) => h.reduce((t, c) => t + penalty(c), 0));
    s.totals = s.totals.map((t, i) => t + scores[i]);
    s.history = [...s.history, { hand: s.hand_no, winner, scores }];
    s.events.push({ type: "hand", winner, scores, totals: s.totals });
    s.reveal = s.hands.map((h) => [...h]);
    s.phase = s.totals.some((t) => t >= s.target) ? "done" : "between";
    s.turn = -1;
    return s;
  };
  const act = (state, seat, action) => {
    const s = structuredClone(state);
    s.events = [];
    if (action.type === "next") {
      if (s.phase !== "between") throw rule("The round isn't over.");
      const { reveal, ...rest } = s;
      void reveal;
      return deal(rest, next(s, s.dealer));
    }
    if (s.phase !== "play" && s.phase !== "drawn") throw rule("The round is over.");
    if (s.turn !== seat) throw rule("It isn't your turn.");
    if (action.type === "draw") {
      if (s.phase === "drawn") throw rule("Play the card you drew, or pass.");
      if (legal(s, seat).length) throw rule("You have a card you can play.");
      refill(s);
      if (!s.stock.length) {
        // Nothing to draw: the turn passes.
        s.events.push({ type: "pass", seat });
        s.turn = next(s, seat);
        return s;
      }
      const c = s.stock.pop();
      s.hands[seat] = sortHand([...s.hands[seat], c]);
      s.events.push({ type: "draw", seat });
      if (fits(s, c)) {
        s.phase = "drawn";
        s.drawn = c;
      } else s.turn = next(s, seat);
      return s;
    }
    if (action.type === "pass") {
      if (s.phase !== "drawn") throw rule("Play a card, or draw if you can't.");
      throw rule("The card you drew can be played: you must play it.");
    }
    if (action.type !== "play") throw rule("Play a card or draw.");
    const c = action.card;
    if (!s.hands[seat].includes(c)) throw rule("That card isn't in your hand.");
    if (s.phase === "drawn" && c !== s.drawn) throw rule("You must play the card you drew.");
    if (!fits(s, c)) throw rule("Match the suit or the rank on top, or play an 8.");
    if (c[0] === "8" && !SUITS.includes(action.suit)) throw rule("Name the suit to follow.");
    s.hands[seat] = s.hands[seat].filter((x) => x !== c);
    s.pile.push(c);
    s.suit = c[0] === "8" ? action.suit : c[1];
    s.phase = "play";
    s.drawn = null;
    s.events.push({ type: "play", seat, card: c, suit: s.suit });
    if (!s.hands[seat].length) return endRound(s, seat);
    s.turn = next(s, seat);
    return s;
  };
  const autoAction = (s, seat) => {
    if (s.phase === "between") return { type: "next" };
    const options = legal(s, seat);
    if (!options.length) return { type: "draw" };
    // Keep the 8s; shed the costliest card that fits.
    const plain = options.filter((c) => c[0] !== "8").sort((a, b) => penalty(b) - penalty(a));
    const card = plain[0] ?? options[0];
    if (card[0] !== "8") return { type: "play", card };
    const counts = Object.fromEntries([...SUITS].map((x) => [x, s.hands[seat].filter((c) => c[1] === x && c !== card).length]));
    return { type: "play", card, suit: [...SUITS].sort((a, b) => counts[b] - counts[a])[0] };
  };
  const parse = (body) => {
    const type = String(body.type ?? "");
    if (type === "draw" || type === "pass") return { type };
    if (type === "play") return { type, card: String(body.card ?? ""), suit: body.suit ? String(body.suit) : undefined };
    throw rule("Play a card or draw.");
  };
  const publicOf = (s) =>
    s && { hand_no: s.hand_no, dealer: s.dealer, phase: s.phase, turn: s.turn, target: s.target, counts: s.hands.map((h) => h.length), stock: s.stock.length, discard_top: s.pile.at(-1), discard_size: s.pile.length, suit: s.suit, totals: s.totals, history: s.history, reveal: s.phase === "between" || s.phase === "done" ? s.reveal : undefined };
  const seatView = (s, seat, { out } = {}) => {
    const mine = s.turn === seat && !out && (s.phase === "play" || s.phase === "drawn");
    const playable = mine ? legal(s, seat) : [];
    return { hand: s.hands[seat] ?? [], playable, can_draw: mine && s.phase === "play" && !playable.length, drawn: mine ? s.drawn : null };
  };
  // Lowest total wins: the score to rank by is its negative.
  const scores = (s) => s.totals.map((t) => -t);
  return { VARIANTS, newGame, act, autoAction, parse, publicOf, seatView, scores, penalty, legal, endsTurn: (a) => a.type !== "draw" };
})();

// ---- Go Fish ----
// 2 to 4 players: 7 cards each with two or three, 5 with four; the rest is
// the pond. On your turn ask another player for a rank you hold: they hand
// over every card of it and you ask again; if they have none, "go fish":
// draw from the pond, and if it's the rank you asked for, ask again; else the
// turn passes. Four of a rank make a book, laid down at once (1 point). The
// game ends as soon as anyone's hand is empty (or no cards are left in
// play); most books wins, ties share.
const gofish = (() => {
  const VARIANTS = { standard: { name: "Classic" } };
  const books = (s, seat) => {
    const counts = {};
    for (const c of s.hands[seat]) counts[c[0]] = (counts[c[0]] ?? 0) + 1;
    for (const [r, n] of Object.entries(counts)) {
      if (n < 4) continue;
      s.hands[seat] = s.hands[seat].filter((c) => c[0] !== r);
      s.books[seat].push(r);
      s.events.push({ type: "book", seat, rank: r });
    }
  };
  const over = (s) => s.hands.some((h) => !h.length);
  const finish = (s) => {
    s.phase = "done";
    s.turn = -1;
    s.events.push({ type: "end", books: s.books.map((b) => b.length) });
    return s;
  };
  const newGame = ({ seats = 4, dealer = 0 } = {}) => {
    if (seats < 2 || seats > 4) throw rule("Go Fish is for 2 to 4 players.");
    const deck = shuffle(deck52());
    const n = seats <= 3 ? 7 : 5;
    const hands = Array.from({ length: seats }, () => []);
    for (let k = 0; k < n * seats; k += 1) hands[(dealer + 1 + k) % seats].push(deck.pop());
    const s = { seats, variant: "standard", dealer, hands: hands.map(byRank), pond: deck, books: hands.map(() => []), phase: "ask", turn: random.integer(0, seats - 1), last_ask: null, events: [{ type: "deal", dealer }] };
    for (let i = 0; i < seats; i += 1) books(s, i);
    if (over(s)) return finish(s);
    return s;
  };
  const act = (state, seat, action) => {
    const s = structuredClone(state);
    s.events = [];
    if (s.phase !== "ask") throw rule("The game is over.");
    if (s.turn !== seat) throw rule("It isn't your turn.");
    if (action.type !== "ask") throw rule("Ask a player for a rank.");
    const from = Number(action.from);
    const rank = String(action.rank ?? "");
    if (!Number.isInteger(from) || from === seat || from < 0 || from >= s.seats) throw rule("Ask another player.");
    if (!s.hands[from].length) throw rule("That player has no cards.");
    if (!s.hands[seat].some((c) => c[0] === rank)) throw rule("Ask only for a rank you hold.");
    const got = s.hands[from].filter((c) => c[0] === rank);
    s.last_ask = { seat, from, rank, got: got.length };
    s.asks = [...(s.asks ?? []), s.last_ask].slice(-40);
    if (got.length) {
      s.hands[from] = s.hands[from].filter((c) => c[0] !== rank);
      s.hands[seat] = byRank([...s.hands[seat], ...got]);
      s.events.push({ type: "ask", seat, from, rank, got: got.length });
      books(s, seat);
      if (over(s)) return finish(s);
      return s;
    }
    s.events.push({ type: "ask", seat, from, rank, got: 0 });
    if (!s.pond.length) {
      s.turn = (seat + 1) % s.seats;
      return s;
    }
    const c = s.pond.pop();
    s.hands[seat] = byRank([...s.hands[seat], c]);
    const lucky = c[0] === rank;
    s.events.push({ type: "fish", seat, lucky, card: lucky ? c : undefined });
    books(s, seat);
    if (over(s)) return finish(s);
    if (!lucky) s.turn = (seat + 1) % s.seats;
    return s;
  };
  const autoAction = (s, seat) => {
    // Public information only: the rank held most; asked of whoever last asked
    // for it (they hold it), else the next player in turn after the last one
    // this seat asked, so every player gets asked in time.
    const counts = {};
    for (const c of s.hands[seat]) counts[c[0]] = (counts[c[0]] ?? 0) + 1;
    const rank = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    const withCards = (i) => i !== seat && s.hands[i].length > 0;
    const known = [...(s.asks ?? [])].reverse().find((a) => a.rank === rank && a.seat !== seat && withCards(a.seat));
    if (known) return { type: "ask", from: known.seat, rank };
    const lastFrom = [...(s.asks ?? [])].reverse().find((a) => a.seat === seat)?.from ?? seat;
    for (let k = 1; k <= s.seats; k += 1) {
      const from = (lastFrom + k) % s.seats;
      if (withCards(from)) return { type: "ask", from, rank };
    }
    return { type: "ask", from: (seat + 1) % s.seats, rank };
  };
  const parse = (body) => {
    if (String(body.type) !== "ask") throw rule("Ask a player for a rank.");
    return { type: "ask", from: Number(body.from), rank: String(body.rank ?? "") };
  };
  const publicOf = (s) => s && { phase: s.phase, turn: s.turn, dealer: s.dealer, counts: s.hands.map((h) => h.length), pond: s.pond.length, books: s.books, totals: s.books.map((b) => b.length), last_ask: s.last_ask, history: [] };
  const seatView = (s, seat, { out } = {}) => ({ hand: s.hands[seat] ?? [], can_ask: s.turn === seat && !out && s.phase === "ask" });
  const scores = (s) => s.books.map((b) => b.length);
  return { VARIANTS, newGame, act, autoAction, parse, publicOf, seatView, scores, endsTurn: () => true };
})();

// ---- Old Maid ----
// 2 to 4 players, 51 cards (the queen of clubs taken out, so one queen can't
// pair: the Old Maid). All the cards are dealt; everyone lays down their
// pairs. The player after the dealer starts by drawing a card, unseen, from
// the dealer's hand; then each player in turn draws from the player before
// them (players without cards are passed over) and lays down any pair it
// makes. When every pair is down, whoever holds the Old Maid loses; everyone
// else wins (they share the pool).
const oldmaid = (() => {
  const VARIANTS = { standard: { name: "Classic" } };
  const pairOff = (hand) => {
    const left = [];
    for (const c of hand) {
      const i = left.findIndex((x) => x[0] === c[0]);
      if (i >= 0) left.splice(i, 1);
      else left.push(c);
    }
    return left;
  };
  const prevWith = (s, seat) => {
    for (let k = 1; k < s.seats; k += 1) {
      const p = (seat - k + s.seats) % s.seats;
      if (s.hands[p].length) return p;
    }
    return -1;
  };
  const nextWith = (s, seat) => {
    for (let k = 1; k <= s.seats; k += 1) {
      const p = (seat + k) % s.seats;
      if (s.hands[p].length) return p;
    }
    return -1;
  };
  const done = (s) => s.hands.reduce((n, h) => n + h.length, 0) <= 1;
  const finish = (s) => {
    s.loser = s.hands.findIndex((h) => h.length);
    s.phase = "done";
    s.turn = -1;
    s.events.push({ type: "end", loser: s.loser });
    return s;
  };
  const newGame = ({ seats = 4, dealer = 0 } = {}) => {
    if (seats < 2 || seats > 4) throw rule("Old Maid is for 2 to 4 players.");
    const deck = shuffle(deck52().filter((c) => c !== "QC"));
    const hands = Array.from({ length: seats }, () => []);
    deck.forEach((c, k) => hands[(dealer + 1 + k) % seats].push(c));
    const s = { seats, variant: "standard", dealer, hands: hands.map((h) => shuffle(pairOff(h))), phase: "draw", turn: -1, loser: null, events: [{ type: "deal", dealer }] };
    if (done(s)) return finish(s);
    // The player after the dealer draws first, from the dealer (or the nearest player before them with cards).
    s.turn = nextWith(s, dealer);
    return s;
  };
  const act = (state, seat, action) => {
    const s = structuredClone(state);
    s.events = [];
    if (s.phase !== "draw") throw rule("The game is over.");
    if (s.turn !== seat) throw rule("It isn't your turn.");
    if (action.type !== "draw") throw rule("Draw a card.");
    const from = prevWith(s, seat);
    const index = Number(action.index);
    if (!Number.isInteger(index) || index < 0 || index >= s.hands[from].length) throw rule("Pick one of their cards.");
    const [c] = s.hands[from].splice(index, 1);
    const had = s.hands[seat].some((x) => x[0] === c[0]);
    s.hands[seat] = had ? s.hands[seat].filter((x, i, a) => !(x[0] === c[0] && a.findIndex((y) => y[0] === c[0]) === i)) : [...s.hands[seat], c];
    // The hand it came from is shuffled again, so positions mean nothing.
    s.hands[from] = shuffle(s.hands[from]);
    s.events.push({ type: "draw", seat, from, paired: had, rank: had ? c[0] : undefined });
    if (done(s)) return finish(s);
    s.turn = nextWith(s, seat);
    // A player left with no cards is passed over; the next draws from the nearest with cards.
    if (prevWith(s, s.turn) === s.turn) return finish(s);
    return s;
  };
  const autoAction = (s, seat) => ({ type: "draw", index: random.integer(0, s.hands[prevWith(s, seat)].length - 1) });
  const parse = (body) => {
    if (String(body.type) !== "draw") throw rule("Draw a card.");
    return { type: "draw", index: Number(body.index) };
  };
  const publicOf = (s) => s && { phase: s.phase, turn: s.turn, dealer: s.dealer, counts: s.hands.map((h) => h.length), from: s.turn >= 0 ? prevWith(s, s.turn) : null, loser: s.loser, totals: s.hands.map((_, i) => (s.loser === i ? -1 : 0)), history: [] };
  const seatView = (s, seat, { out } = {}) => ({ hand: byRank(s.hands[seat] ?? []), can_draw: s.turn === seat && !out && s.phase === "draw" });
  const scores = (s) => s.hands.map((_, i) => (s.phase === "done" ? (i === s.loser ? -1 : 0) : 0));
  return { VARIANTS, newGame, act, autoAction, parse, publicOf, seatView, scores, pairOff, endsTurn: () => true };
})();

module.exports = { eights, gofish, oldmaid, shuffle, rankOf };
