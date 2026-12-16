const random = require("../../../core/random");

// No-limit Texas Hold'em: one hand as a plain state object changed by `act`,
// in whole chips (cash tables count in paise). Both the Sit & Go and the cash
// tables play their hands with it.
//
// - Blinds: the small blind is the seat after the button, the big blind the
//   next; heads-up the button posts the small blind and acts first before the
//   flop, last after it. A player short of a blind posts what they have, all
//   in; the bet to call is the biggest blind actually posted.
// - Betting: fold, check, call, or raise to a total (a bet when nothing is
//   bet yet). A raise must add at least the last full raise (the big blind at
//   first), unless it is all in. An all-in short of a full raise doesn't
//   reopen the betting for players who had already acted: they may only call
//   or fold. Before the flop the big blind gets the option when the others
//   only call.
// - The round ends when everyone still in has acted since the last full raise
//   and matched the bet (or is all in). One player left wins every pot
//   without showing. When at most one player can still bet, the rest of the
//   board is dealt out.
// - Showdown: side pots by what each player put in; each pot goes to the
//   best hand among those in it (ties split, odd chips to the first winner
//   after the button). An uncalled bet comes back as its own pot.
// - Rake (cash tables): a share of the pot, capped, only once a flop is dealt.
const RANKS = "23456789TJQKA";
const SUITS = "SHDC";
const STREETS = ["preflop", "flop", "turn", "river"];
const HANDS = ["High card", "Pair", "Two pair", "Three of a kind", "Straight", "Flush", "Full house", "Four of a kind", "Straight flush", "Royal flush"];

const rankOf = (card) => RANKS.indexOf(card[0]) + 2;
const isCard = (card) => typeof card === "string" && card.length === 2 && RANKS.includes(card[0]) && SUITS.includes(card[1]);
const shuffle = (cards) => {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const newDeck = () => shuffle([...SUITS].flatMap((s) => [...RANKS].map((r) => r + s)));

// ---- Hand strength ----
/** The top card of a straight in `ranks` (a set of values, ace also low), or 0. */
const straightTop = (values) => {
  const has = new Set(values);
  if (has.has(14)) has.add(1);
  for (let top = 14; top >= 5; top -= 1) {
    let ok = true;
    for (let k = 0; k < 5; k += 1) if (!has.has(top - k)) ok = false;
    if (ok) return top;
  }
  return 0;
};
/**
 * The best five-card hand in 5 to 7 cards: `score` compares hands
 * (bigger wins, equal is a tie), `kind` 0..9 and its name, and the five cards.
 */
const evaluate = (cards) => {
  const values = cards.map(rankOf);
  const bySuit = {};
  for (const c of cards) (bySuit[c[1]] ??= []).push(c);
  const flushCards = Object.values(bySuit).find((g) => g.length >= 5);
  if (flushCards) {
    const top = straightTop(flushCards.map(rankOf));
    if (top) {
      const want = new Set(Array.from({ length: 5 }, (_, k) => (top - k === 1 ? 14 : top - k)));
      const five = flushCards.filter((c) => want.has(rankOf(c))).sort((a, b) => rankOf(b) - rankOf(a)).slice(0, 5);
      return { kind: top === 14 ? 9 : 8, name: HANDS[top === 14 ? 9 : 8], score: [8, top], cards: five };
    }
  }
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  // Groups by size, then by value: quads, trips, pairs, singles.
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const pick = (vs) => vs.flatMap((v) => cards.filter((c) => rankOf(c) === v)).slice(0, 5);
  const kickers = (exclude, n) => [...new Set(values)].filter((v) => !exclude.includes(v)).sort((a, b) => b - a).slice(0, n);
  if (groups[0][1] === 4) {
    const q = groups[0][0];
    const k = kickers([q], 1);
    return { kind: 7, name: HANDS[7], score: [7, q, ...k], cards: [...cards.filter((c) => rankOf(c) === q), ...pick(k).slice(0, 1)] };
  }
  const trips = groups.filter((g) => g[1] === 3).map((g) => g[0]);
  const pairs = groups.filter((g) => g[1] === 2).map((g) => g[0]);
  if (trips.length && (trips.length > 1 || pairs.length)) {
    const t = trips[0];
    const p = Math.max(trips[1] ?? 0, pairs[0] ?? 0);
    return { kind: 6, name: HANDS[6], score: [6, t, p], cards: [...cards.filter((c) => rankOf(c) === t), ...cards.filter((c) => rankOf(c) === p).slice(0, 2)] };
  }
  if (flushCards) {
    const five = [...flushCards].sort((a, b) => rankOf(b) - rankOf(a)).slice(0, 5);
    return { kind: 5, name: HANDS[5], score: [5, ...five.map(rankOf)], cards: five };
  }
  const top = straightTop(values);
  if (top) {
    const want = Array.from({ length: 5 }, (_, k) => (top - k === 1 ? 14 : top - k));
    return { kind: 4, name: HANDS[4], score: [4, top], cards: want.map((v) => cards.find((c) => rankOf(c) === v)) };
  }
  if (trips.length) {
    const t = trips[0];
    const k = kickers([t], 2);
    return { kind: 3, name: HANDS[3], score: [3, t, ...k], cards: [...cards.filter((c) => rankOf(c) === t), ...pick(k)].slice(0, 5) };
  }
  if (pairs.length >= 2) {
    const [a, b] = pairs;
    const k = kickers([a, b], 1);
    return { kind: 2, name: HANDS[2], score: [2, a, b, ...k], cards: [...cards.filter((c) => rankOf(c) === a), ...cards.filter((c) => rankOf(c) === b), ...pick(k)].slice(0, 5) };
  }
  if (pairs.length) {
    const p = pairs[0];
    const k = kickers([p], 3);
    return { kind: 1, name: HANDS[1], score: [1, p, ...k], cards: [...cards.filter((c) => rankOf(c) === p), ...pick(k)].slice(0, 5) };
  }
  const k = kickers([], 5);
  return { kind: 0, name: HANDS[0], score: [0, ...k], cards: pick(k) };
};
const compareScores = (a, b) => {
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0);
  return 0;
};

// ---- Seats ----
const order = (s, from) => {
  const n = s.stacks.length;
  return Array.from({ length: n }, (_, k) => (from + 1 + k) % n);
};
/** The next seat after `from` dealt into the hand (and, `canAct`, not folded or all in). */
const nextSeat = (s, from, { canAct = false } = {}) => order(s, from).find((p) => s.dealt[p] && !s.folded[p] && (!canAct || !s.allin[p])) ?? -1;
const live = (s) => s.dealt.map((d, p) => d && !s.folded[p]);
const liveSeats = (s) => live(s).map((v, p) => (v ? p : -1)).filter((p) => p >= 0);
const actors = (s) => liveSeats(s).filter((p) => !s.allin[p]);

const err = (message) => {
  const e = new Error(message);
  e.rule = true;
  return e;
};

/** Puts `amount` of `seat`'s chips in front of them this round (all in if that's everything). */
const put = (s, seat, amount) => {
  const pay = Math.min(amount, s.stacks[seat]);
  s.stacks[seat] -= pay;
  s.bets[seat] += pay;
  s.committed[seat] += pay;
  if (s.stacks[seat] === 0) s.allin[seat] = true;
  return pay;
};

/**
 * A new hand. `stacks` (chips; 0 = not dealt in), `button`, `blinds` {
 * small, big, ante? }, optional `deck` (tests). Players with chips are dealt in.
 */
const newHand = ({ stacks, button, blinds, deck = null, rake = null, game = "holdem" }) => {
  const n = stacks.length;
  const dealt = stacks.map((c) => c > 0);
  if (dealt.filter(Boolean).length < 2) throw new Error("A hand needs two players with chips.");
  const s = {
    stacks: [...stacks],
    dealt,
    folded: Array(n).fill(false),
    allin: Array(n).fill(false),
    acted: Array(n).fill(false),
    canRaise: Array(n).fill(true),
    bets: Array(n).fill(0),
    committed: Array(n).fill(0),
    hole: Array.from({ length: n }, () => []),
    board: [],
    deck: deck ? [...deck] : newDeck(),
    blinds,
    rake,
    // "holdem" (two hole cards, no limit) or "omaha" (four, pot limit: use exactly two with three from the board).
    game,
    button,
    street: "preflop",
    toAct: -1,
    currentBet: 0,
    minRaise: blinds.big,
    done: false,
    result: null,
    events: [],
  };
  // The button must be a dealt seat.
  if (!dealt[button]) s.button = nextSeat(s, button);
  const heads = dealt.filter(Boolean).length === 2;
  s.sb = heads ? s.button : nextSeat(s, s.button);
  s.bb = nextSeat(s, s.sb);
  // Two cards each (Omaha four), one at a time from the seat after the button.
  for (let round = 0; round < (game === "omaha" ? 4 : 2); round += 1) for (const p of order(s, s.button)) if (dealt[p]) s.hole[p].push(s.deck.shift());
  if (blinds.ante) for (const p of order(s, s.button)) if (dealt[p]) put(s, p, blinds.ante);
  // Antes are dead money, not part of the round's bet.
  s.bets = Array(n).fill(0);
  put(s, s.sb, blinds.small);
  put(s, s.bb, blinds.big);
  s.currentBet = Math.max(...s.bets);
  s.events.push({ type: "blinds", sb: s.sb, bb: s.bb, small: s.bets[s.sb], big: s.bets[s.bb] });
  s.toAct = nextSeat(s, s.bb, { canAct: true });
  if (heads) s.toAct = s.allin[s.sb] ? nextSeat(s, s.sb, { canAct: true }) : s.sb;
  settleIfStuck(s);
  return s;
};

/** What `seat` may do now: check or call (and for how much), and the raise range. */
const options = (s, seat) => {
  const owe = s.currentBet - s.bets[seat];
  const call = Math.min(owe, s.stacks[seat]);
  const most = s.bets[seat] + s.stacks[seat];
  const least = Math.min(s.currentBet + s.minRaise, most);
  // Pot limit (Omaha): at most a raise the size of the pot after calling.
  const cap = s.game === "omaha" ? Math.min(most, s.currentBet + s.committed.reduce((a, c) => a + c, 0) + owe) : most;
  const canRaise = s.canRaise[seat] && most > s.currentBet && actors(s).filter((p) => p !== seat).length > 0;
  return { check: owe <= 0, call, raise: canRaise ? { min: Math.min(least, cap), max: cap } : null, bet: s.currentBet === 0, limit: s.game === "omaha" ? "pot" : "none" };
};

/** Deals the next street (or the rest of the board), resetting the round. */
const nextStreet = (s) => {
  s.bets = s.bets.map(() => 0);
  s.currentBet = 0;
  s.minRaise = s.blinds.big;
  s.acted = s.acted.map(() => false);
  s.canRaise = s.canRaise.map(() => true);
  const i = STREETS.indexOf(s.street);
  s.street = STREETS[i + 1];
  s.deck.shift(); // burn
  const n = s.street === "flop" ? 3 : 1;
  const cards = s.deck.splice(0, n);
  s.board.push(...cards);
  s.events.push({ type: "street", street: s.street, cards });
  // After the flop the first player still able to bet after the button leads (heads-up: the big blind).
  s.toAct = nextSeat(s, s.button, { canAct: true });
};
/** Deals the rest of the board. */
const runOut = (s) => {
  while (s.street !== "river") nextStreet(s);
};

/** Whether everyone who can still bet has acted and matched the bet. */
const roundOver = (s) => actors(s).every((p) => s.acted[p] && s.bets[p] === s.currentBet);

/** After the blinds: if nobody (or only one player, owing nothing) can bet, the board is dealt out. */
const settleIfStuck = (s) => {
  if (liveSeats(s).length === 1) return finish(s, false);
  const able = actors(s);
  if (able.length === 0 || (able.length === 1 && s.bets[able[0]] >= s.currentBet)) {
    runOut(s);
    return finish(s, true);
  }
  return undefined;
};

/**
 * The pots, from what everyone put in: each level of contribution makes a
 * pot shared by those who reached it and are still in.
 */
const potsOf = (s) => {
  const levels = [...new Set(s.committed.filter((c) => c > 0))].sort((a, b) => a - b);
  const pots = [];
  let below = 0;
  for (const level of levels) {
    const amount = s.committed.reduce((sum, c) => sum + Math.max(0, Math.min(c, level) - below), 0);
    const eligible = s.committed.map((c, p) => (c >= level && !s.folded[p] && s.dealt[p] ? p : -1)).filter((p) => p >= 0);
    if (amount > 0) {
      const last = pots[pots.length - 1];
      // Folded players' chips above everyone still in are dead money: they go to the pot below.
      // The same players in it as the last pot: one pot.
      if (last && (!eligible.length || last.eligible.join() === eligible.join())) last.amount += amount;
      else pots.push({ amount, eligible });
    }
    below = level;
  }
  return pots;
};

/** Omaha: the best hand from exactly two of the four hole cards and three of the board. */
const bestOmaha = (hole, board) => {
  let best = null;
  for (let i = 0; i < hole.length; i += 1)
    for (let j = i + 1; j < hole.length; j += 1)
      for (let a = 0; a < board.length; a += 1)
        for (let b = a + 1; b < board.length; b += 1)
          for (let c = b + 1; c < board.length; c += 1) {
            const h = evaluate([hole[i], hole[j], board[a], board[b], board[c]]);
            if (!best || compareScores(h.score, best.score) > 0) best = h;
          }
  return best;
};
/** A player's hand at the showdown. */
const handOf = (s, p) => (s.game === "omaha" ? bestOmaha(s.hole[p], s.board) : evaluate([...s.hole[p], ...s.board]));

/** Pays every pot; `showdown` when hands are compared (else the one player left takes it all). */
const finish = (s, showdown) => {
  // The part of the biggest bet nobody matched goes straight back to whoever bet it.
  const top = s.committed.reduce((best, c, p) => (c > s.committed[best] ? p : best), 0);
  const second = Math.max(0, ...s.committed.filter((c, p) => p !== top));
  const uncalled = s.folded[top] ? 0 : s.committed[top] - second;
  if (uncalled > 0) {
    s.committed[top] -= uncalled;
    s.stacks[top] += uncalled;
  }
  const pots = potsOf(s).filter((p) => p.eligible.length);
  let rake = 0;
  // No flop, no rake; after one, every pot is raked (folded players' chips too), up to the cap.
  if (s.rake && s.board.length >= 3) {
    const total = pots.reduce((a, p) => a + p.amount, 0);
    rake = Math.min(s.rake.cap ?? Infinity, Math.floor((total * s.rake.pct) / 100), total);
    let left = rake;
    for (const pot of pots) {
      if (!left) continue;
      const take = Math.min(left, pot.amount);
      pot.amount -= take;
      left -= take;
    }
  }
  const hands = {};
  if (showdown) for (const p of liveSeats(s)) hands[p] = handOf(s, p);
  const results = [];
  for (const pot of pots) {
    let winners = pot.eligible;
    if (showdown && winners.length > 1) {
      let best = null;
      for (const p of pot.eligible) {
        const c = best ? compareScores(hands[p].score, best) : 1;
        if (c > 0) {
          best = hands[p].score;
          winners = [p];
        } else if (c === 0) winners = [...winners, p];
      }
    }
    // Split evenly; odd chips one at a time from the first winner after the button.
    const share = Math.floor(pot.amount / winners.length);
    let odd = pot.amount - share * winners.length;
    const seated = order(s, s.button).filter((p) => winners.includes(p));
    const won = {};
    for (const p of seated) {
      won[p] = share + (odd > 0 ? 1 : 0);
      if (odd > 0) odd -= 1;
      s.stacks[p] += won[p];
    }
    results.push({ amount: pot.amount, eligible: pot.eligible, winners: seated, won });
  }
  s.done = true;
  s.toAct = -1;
  s.result = {
    showdown,
    pots: results,
    rake,
    returned: uncalled > 0 ? { seat: top, amount: uncalled } : null,
    hands: showdown ? Object.fromEntries(Object.entries(hands).map(([p, h]) => [p, { name: h.name, cards: h.cards }])) : {},
    shown: showdown ? Object.fromEntries(liveSeats(s).map((p) => [p, s.hole[p]])) : {},
  };
  s.events.push({ type: "end", showdown, pots: results.map((r) => ({ amount: r.amount, winners: r.winners })) });
  return s;
};

/** After an action: on to the next player, the next street, or the end. */
const proceed = (s, seat) => {
  if (liveSeats(s).length === 1) return finish(s, false);
  if (roundOver(s)) {
    if (s.street === "river") return finish(s, true);
    // Nobody (or only one) left to bet: deal the board out.
    if (actors(s).length <= 1) {
      runOut(s);
      return finish(s, true);
    }
    nextStreet(s);
    return undefined;
  }
  s.toAct = nextSeat(s, seat, { canAct: true });
  return undefined;
};

/**
 * One action by `seat`: { type: "fold" | "check" | "call" } or { type:
 * "raise", to } (a bet when nothing is bet; `to` is the total for the round)
 * or { type: "allin" }. Throws (`rule: true`) when it isn't allowed.
 */
const act = (state, seat, action) => {
  const s = structuredClone(state);
  s.events = [];
  if (s.done) throw err("This hand is over.");
  if (s.toAct !== seat) throw err("It isn't your turn.");
  const opt = options(s, seat);
  let type = action.type;
  let to = Math.floor(Number(action.to));
  if (type === "allin") {
    // The most allowed: every chip (no limit), or a pot-size raise (pot limit).
    type = s.bets[seat] + s.stacks[seat] > s.currentBet && opt.raise ? "raise" : "call";
    to = opt.raise ? opt.raise.max : s.bets[seat] + s.stacks[seat];
  }
  const previousBet = s.currentBet;
  switch (type) {
    case "fold":
      s.folded[seat] = true;
      break;
    case "check":
      if (!opt.check) throw err("There's a bet to call.");
      break;
    case "call":
      if (opt.check) throw err("Nothing to call: check.");
      put(s, seat, opt.call);
      break;
    case "raise": {
      if (!opt.raise) throw err(opt.check || opt.call ? "You can't raise now: call or fold." : "You can't raise.");
      if (!(to > previousBet)) throw err("Raise above the bet.");
      if (to > opt.raise.max) throw err(s.game === "omaha" && to <= s.bets[seat] + s.stacks[seat] ? `Pot limit: the most is ${opt.raise.max}.` : "You don't have that many chips.");
      const allIn = to === opt.raise.max;
      if (to < opt.raise.min && !allIn) throw err(`The smallest ${opt.bet ? "bet" : "raise"} is to ${opt.raise.min}.`);
      put(s, seat, to - s.bets[seat]);
      const raisedBy = to - previousBet;
      s.currentBet = to;
      if (raisedBy >= s.minRaise) {
        // A full raise: everyone must act again and may raise.
        s.minRaise = raisedBy;
        s.acted = s.acted.map(() => false);
        s.canRaise = s.canRaise.map(() => true);
      } else {
        // An all-in short of a full raise: those who already acted may only call or fold.
        s.canRaise = s.canRaise.map((ok, p) => ok && !s.acted[p]);
        s.acted = s.acted.map(() => false);
      }
      break;
    }
    default:
      throw err("Unknown action.");
  }
  s.acted[seat] = true;
  s.events.push({ type, seat, to: s.bets[seat], allin: s.allin[seat] });
  proceed(s, seat);
  return s;
};

/**
 * Folds `seat` whatever the turn (they left the table). On their turn it is
 * an ordinary fold; otherwise the hand goes on without them, or ends if they
 * were the last one against a single player.
 */
const forceFold = (state, seat) => {
  if (state.done || !state.dealt[seat] || state.folded[seat]) return state;
  if (state.toAct === seat) return act(state, seat, { type: "fold" });
  const s = structuredClone(state);
  s.events = [{ type: "fold", seat, left: true }];
  s.folded[seat] = true;
  if (liveSeats(s).length === 1) return finish(s, false);
  // The player to act may now be the last who can bet with nothing to answer.
  if (actors(s).length <= 1 && roundOver(s)) {
    runOut(s);
    return finish(s, true);
  }
  return s;
};

/** The server's move for a player out of time: check if possible, else fold. */
const autoAction = (s, seat) => (options(s, seat).check ? { type: "check" } : { type: "fold" });

/** What everyone may see of the hand (no hole cards; the board, bets and pots). */
const publicOf = (s) =>
  s && {
    street: s.street,
    board: s.board,
    button: s.button,
    sb: s.sb,
    bb: s.bb,
    to_act: s.toAct,
    bets: s.bets,
    committed: s.committed,
    stacks: s.stacks,
    folded: s.folded,
    allin: s.allin,
    dealt: s.dealt,
    current_bet: s.currentBet,
    min_raise: s.minRaise,
    pot: s.committed.reduce((a, c) => a + c, 0),
    done: s.done,
    result: s.result,
    blinds: s.blinds,
  };

module.exports = { RANKS, SUITS, HANDS, STREETS, isCard, newDeck, evaluate, bestOmaha, compareScores, potsOf, newHand, options, act, forceFold, autoAction, publicOf, liveSeats, actors };
