const M = require("./cards/melds");

// Gin Rummy, two players, one 52-card deck, aces low (A-2-3 is a run,
// Q-K-A is not).
//
// - Deal: 10 cards each, one card face up (the up-card). The non-dealer may
//   take it or pass; then the dealer may; if both pass, the non-dealer draws
//   from the stock. After that each turn is: draw (stock or the top discard),
//   then discard. A card taken from the discard pile can't be discarded the
//   same turn.
// - Knock: discard with 10 or fewer points of deadwood (cards outside your
//   best melds) to end the hand. The opponent then lays off deadwood onto the
//   knocker's melds (not after gin), both arranged to leave the least.
//   Knocker lower: they score the difference. Otherwise they are undercut:
//   the opponent scores the difference plus 10. Gin (no deadwood): the
//   knocker scores all the opponent's deadwood plus 20.
// - A discard that leaves two cards or fewer in the stock without a knock
//   ends the hand as a draw: nobody scores, the same dealer deals again.
// - The loser of a hand deals the next. The game ends when someone reaches
//   the target (100); then the winner adds a game bonus (100, or 200 if the
//   other won no hand) and each player 20 a hand won (the line bonus). The
//   higher final score wins; equal final scores share.
const BONUS = { gin: 20, undercut: 10, game: 100, shutout: 200, line: 20 };
const MAX_KNOCK = 10;
const VARIANTS = { standard: { name: "To 100", target: 100 }, quick: { name: "To 50", target: 50 } };
const rule = M.rule;
const other = (seat) => 1 - seat;

const deal = (s, dealer) => {
  const deck = M.newDeck();
  const hands = [[], []];
  for (let k = 0; k < 20; k += 1) hands[(dealer + 1 + k) % 2].push(deck.pop());
  return {
    ...s,
    hand_no: (s.hand_no ?? 0) + 1,
    dealer,
    hands: hands.map(M.sortHand),
    stock: deck,
    discard: [deck.pop()],
    // The up-card: offered to the non-dealer, then the dealer.
    phase: "upcard",
    passes: 0,
    turn: other(dealer),
    taken: null,
    stock_only: false,
    result: null,
    events: [...(s.events ?? []), { type: "deal", hand: (s.hand_no ?? 0) + 1, dealer }],
  };
};

const newGame = ({ seats = 2, dealer = 0, variant = "standard" } = {}) => {
  if (seats !== 2) throw rule("Gin Rummy is for two players.");
  const v = VARIANTS[variant] ? variant : "standard";
  return deal({ seats: 2, variant: v, target: VARIANTS[v].target, points: [0, 0], won: [0, 0], final: null, history: [], events: [] }, dealer);
};

/** A hand's deadwood once the knocker shows (no lay-offs) and the opponent lays off (none after gin). */
const showdown = (knockerHand, opponentHand) => {
  const k = M.bestArrangement(knockerHand);
  const gin = k.points === 0;
  const extra = gin ? [] : k.melds.flatMap((meld) => M.layoffGroups(meld, opponentHand));
  const o = M.bestArrangement(opponentHand, { extra });
  return { knocker: k, opponent: o, gin };
};

const endGame = (s) => {
  const winner = s.points[0] >= s.target ? 0 : 1;
  const bonus = [0, 0];
  bonus[winner] += s.won[other(winner)] === 0 ? BONUS.shutout : BONUS.game;
  s.final = s.points.map((p, seat) => p + bonus[seat] + s.won[seat] * BONUS.line);
  s.bonus = { game: bonus, line: s.won.map((w) => w * BONUS.line) };
  s.phase = "done";
  s.events.push({ type: "game", final: s.final, bonus: s.bonus });
  return s;
};

const knock = (s, seat) => {
  const { knocker, opponent, gin } = showdown(s.hands[seat], s.hands[other(seat)]);
  let scorer;
  let won;
  let kind;
  if (gin) [scorer, won, kind] = [seat, opponent.points + BONUS.gin, "gin"];
  else if (knocker.points < opponent.points) [scorer, won, kind] = [seat, opponent.points - knocker.points, "knock"];
  else [scorer, won, kind] = [other(seat), knocker.points - opponent.points + BONUS.undercut, "undercut"];
  s.points[scorer] += won;
  s.won[scorer] += 1;
  s.result = {
    knocker: seat,
    kind,
    scorer,
    won,
    shown: {
      [seat]: { melds: knocker.melds, deadwood: knocker.deadwood, points: knocker.points },
      [other(seat)]: { melds: opponent.melds, layoffs: opponent.layoffs.map((g) => ({ cards: g.cards, onto: g.layoff })), deadwood: opponent.deadwood, points: opponent.points },
    },
  };
  s.history = [...s.history, { hand: s.hand_no, knocker: seat, kind, scorer, won, deadwood: [seat === 0 ? knocker.points : opponent.points, seat === 1 ? knocker.points : opponent.points] }];
  s.events.push({ type: "knock", seat, kind, scorer, won });
  s.turn = -1;
  // The loser of the hand deals the next.
  s.next_dealer = other(scorer);
  if (s.points[scorer] >= s.target) return endGame(s);
  s.phase = "between";
  return s;
};

const act = (state, seat, action) => {
  const s = structuredClone(state);
  s.events = [];
  if (action.type === "next") {
    if (s.phase !== "between") throw rule("The hand isn't over.");
    return deal(s, s.next_dealer ?? s.dealer);
  }
  if (s.phase === "between" || s.phase === "done") throw rule("The hand is over.");
  if (s.turn !== seat) throw rule("It isn't your turn.");
  const hand = s.hands[seat];

  if (s.phase === "upcard") {
    if (action.type === "pass") {
      s.events.push({ type: "pass", seat });
      s.passes += 1;
      if (s.passes >= 2) {
        // Both passed: the non-dealer draws from the stock.
        s.phase = "draw";
        s.stock_only = true;
      }
      s.turn = other(seat);
      return s;
    }
    if (action.type !== "draw" || action.from !== "discard") throw rule("Take the up-card or pass.");
  } else if (action.type === "pass") throw rule("Draw a card.");

  if (action.type === "draw") {
    if (s.phase !== "draw" && s.phase !== "upcard") throw rule("You have already drawn.");
    if (action.from === "discard") {
      if (s.stock_only) throw rule("Both passed the up-card: draw from the stock.");
      const card = s.discard.pop();
      s.hands[seat] = M.sortHand([...hand, card]);
      s.taken = card;
      s.events.push({ type: "draw", seat, from: "discard", card });
    } else {
      if (!s.stock.length) throw rule("The stock is empty.");
      s.hands[seat] = M.sortHand([...hand, s.stock.pop()]);
      s.taken = null;
      s.events.push({ type: "draw", seat, from: "stock" });
    }
    s.phase = "discard";
    s.stock_only = false;
    return s;
  }
  if (action.type !== "discard") throw rule("Draw, then discard (or knock).");
  if (s.phase !== "discard") throw rule("Draw a card first.");
  const card = action.card;
  if (!hand.includes(card)) throw rule("That card isn't in your hand.");
  if (card === s.taken) throw rule("You can't discard the card you just took from the discard pile.");
  const left = M.take(hand, [card]);
  if (action.knock && M.bestArrangement(left).points > MAX_KNOCK) throw rule(`You can knock with ${MAX_KNOCK} points of deadwood or less.`);
  s.hands[seat] = left;
  s.discard.push(card);
  s.taken = null;
  s.events.push({ type: "discard", seat, card, knock: Boolean(action.knock) });
  if (action.knock) return knock(s, seat);
  if (s.stock.length <= 2) {
    // Too few cards left: a dead hand, the same dealer deals again.
    s.history = [...s.history, { hand: s.hand_no, kind: "draw", scorer: null, won: 0 }];
    s.result = { kind: "draw" };
    s.events.push({ type: "dead_hand" });
    s.next_dealer = s.dealer;
    s.phase = "between";
    s.turn = -1;
    return s;
  }
  s.phase = "draw";
  s.turn = other(seat);
  return s;
};

/** The server's move: up-card or discard only when it helps, knock when it can (gin when it can), shed the costliest deadwood. */
const autoAction = (s, seat) => {
  if (s.phase === "between") return { type: "next" };
  const hand = s.hands[seat];
  const top = s.discard.at(-1);
  const helps = () => {
    if (!top) return false;
    const before = M.bestArrangement(hand).points;
    // Taking it and then shedding the worst card leaves less deadwood.
    const withTop = [...hand, top];
    const after = Math.min(...withTop.filter((c) => c !== top).map((c) => M.bestArrangement(M.take(withTop, [c])).points));
    return after < before;
  };
  if (s.phase === "upcard") return helps() ? { type: "draw", from: "discard" } : { type: "pass" };
  if (s.phase === "draw") return !s.stock_only && helps() ? { type: "draw", from: "discard" } : { type: "draw", from: "stock" };
  let best = null;
  for (const c of hand) {
    if (c === s.taken) continue;
    const points = M.bestArrangement(M.take(hand, [c])).points;
    if (!best || points < best.points || (points === best.points && M.valueOf(c) > M.valueOf(best.card))) best = { card: c, points };
  }
  return { type: "discard", card: best.card, knock: best.points <= MAX_KNOCK };
};

const parse = (body) => {
  const type = String(body.type ?? "");
  if (type === "draw") return { type, from: body.from === "discard" ? "discard" : "stock" };
  if (type === "pass") return { type };
  if (type === "discard") return { type, card: String(body.card ?? ""), knock: body.knock === true };
  throw rule("Draw, pass, discard or knock.");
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
    stock_only: s.stock_only,
    points: s.points,
    won: s.won,
    totals: s.final ?? s.points,
    final: s.final,
    bonus: s.bonus,
    history: s.history,
    result: s.phase === "between" || s.phase === "done" ? s.result : null,
  };

const seatView = (s, seat, { out } = {}) => {
  const mine = s.turn === seat && !out;
  const hand = s.hands[seat] ?? [];
  const view = { hand, can_upcard: mine && s.phase === "upcard", can_draw: mine && s.phase === "draw", can_discard: mine && s.phase === "discard" };
  if (hand.length) {
    const a = M.bestArrangement(hand);
    view.melds = a.melds;
    view.deadwood = a.points;
  }
  // With 11 cards: which discards would let them knock.
  if (view.can_discard) view.knock_with = hand.filter((c) => c !== s.taken && M.bestArrangement(M.take(hand, [c])).points <= MAX_KNOCK);
  return view;
};

const scores = (s) => s.final ?? s.points;

module.exports = { BONUS, MAX_KNOCK, VARIANTS, newGame, deal, showdown, act, autoAction, parse, publicOf, seatView, scores };
