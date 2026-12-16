const { evaluate, compareScores } = require("../../board/poker.rules");
const { RANKS, SUITS, rankOf } = require("../cards");

// Casino War and Pai Gow Poker, for the dealer-table engine (same shape as
// poker-tables.js).
const r2 = (v) => Math.round(v * 100) / 100;
const pays = (stake, odds) => r2(stake * (odds + 1));
const draw = (round, n) => round.deck.splice(0, n);
const seatsOf = (round) => Object.keys(round.players).map(Number);
const warRank = (c) => rankOf(c);

// ---- Casino War ----
// One card each against the dealer's; aces high, suits don't count. Higher
// wins 1:1. On a tie: go to war (a second bet equal to the first; three
// cards are burned and one more card each; if the player's is at least as
// high, the war bet wins 1:1 and the first bet pushes; otherwise both are
// lost) or surrender (half the first bet back). The Tie bet pays 10:1 when
// the first cards tie.
const war = {
  key: "war",
  name: "Casino War",
  decks: 6,
  spots: [
    { key: "bet", label: "Bet", main: true },
    { key: "tie", label: "Tie (10:1)", optional: true },
  ],
  expand: (b) => ({ bet: b.bet, ...(b.tie ? { tie: b.tie } : {}) }),
  check: (b) => (!(b.bet > 0) ? "Place a bet." : null),
  deal: (deck, entries) => {
    const round = { deck, players: {}, dealer: { cards: [] }, step: null, revealed: true };
    for (const e of entries) round.players[e.seat] = { cards: draw(round, 1), bets: { ...e.bets }, choice: null };
    round.dealer.cards = draw(round, 1);
    const tied = seatsOf(round).filter((s) => warRank(round.players[s].cards[0]) === warRank(round.dealer.cards[0]));
    for (const s of tied) round.players[s].tied = true;
    if (tied.length) round.step = "war";
    return round;
  },
  choices: (round, seat) => {
    const p = round.players[seat];
    if (round.step !== "war" || !p.tied || p.choice) return null;
    return [
      { key: "war", label: "Go to war", cost: { war: p.bets.bet } },
      { key: "surrender", label: "Surrender (half back)", cost: {} },
    ];
  },
  choose: (round, seat, key) => {
    const p = round.players[seat];
    p.choice = key;
    if (key === "war") p.bets.war = p.bets.bet;
  },
  auto: () => "surrender",
  advance: (round) => {
    // Three burned, then a card to each player at war and one to the dealer.
    const warring = seatsOf(round).filter((s) => round.players[s].choice === "war");
    if (warring.length) {
      draw(round, 3);
      for (const s of warring) round.players[s].cards.push(...draw(round, 1));
      round.dealer.cards.push(...draw(round, 1));
    }
    return { ...round, step: null };
  },
  settle: (round) => {
    const d0 = warRank(round.dealer.cards[0]);
    const dWar = round.dealer.cards[1] ? warRank(round.dealer.cards[1]) : null;
    for (const s of seatsOf(round)) {
      const p = round.players[s];
      const b = p.bets;
      const back = {};
      const first = warRank(p.cards[0]);
      if (b.tie) back.tie = first === d0 ? pays(b.tie, 10) : 0;
      if (first > d0) [back.bet, p.outcome] = [pays(b.bet, 1), "win"];
      else if (first < d0) [back.bet, p.outcome] = [0, "lose"];
      else if (p.choice === "war") {
        const mine = warRank(p.cards[1]);
        if (mine >= dWar) [back.bet, back.war, p.outcome] = [b.bet, pays(b.war, 1), "won the war"];
        else [back.bet, back.war, p.outcome] = [0, 0, "lost the war"];
      } else [back.bet, p.outcome] = [r2(b.bet / 2), "surrendered"];
      p.back = back;
    }
    return round;
  },
};

// ---- Pai Gow Poker ----
// 53 cards (one joker). Seven cards each; the player sets them into a
// five-card hand and a two-card hand, the five-card hand ranking higher. The
// joker is an ace, or completes a straight, a flush or a straight flush.
// Each hand is compared with the dealer's (set by the house way): win both,
// 1:1 less 5% commission; win one, push; lose both, lose. Copies (equal hands)
// go to the dealer.
const JOKER = "JK";
const FULL = [...SUITS].flatMap((s) => [...RANKS].map((r) => r + s));
/** The best five-card hand, the joker as an ace or completing a straight/flush. */
const best5 = (cards) => {
  if (!cards.includes(JOKER)) return evaluate(cards);
  const rest = cards.filter((c) => c !== JOKER);
  let best = null;
  for (const sub of FULL) {
    if (rest.includes(sub)) continue;
    const h = evaluate([...rest, sub]);
    if (sub[0] !== "A" && ![4, 5, 8, 9].includes(h.kind)) continue;
    if (!best || compareScores(h.score, best.score) > 0) best = h;
  }
  // Five aces (four and the joker): above everything but a royal flush... counted as four aces here.
  return best ?? evaluate([...rest, "AS"]);
};
/** A two-card hand: a pair or two high cards (the joker as an ace). */
const value2 = (cards) => {
  const v = cards.map((c) => (c === JOKER ? 14 : rankOf(c))).sort((a, b) => b - a);
  return v[0] === v[1] ? { kind: 1, score: [1, v[0]], name: "Pair" } : { kind: 0, score: [0, v[0], v[1]], name: "High card" };
};
/** Whether the five-card hand outranks the two-card one. */
const validSet = (high, low) => {
  const h = best5(high);
  const l = value2(low);
  return compareScores(h.score, l.score) > 0;
};

/** The house way: how the dealer (and a player out of time) sets seven cards. */
const houseWay = (seven) => {
  const asAce = (c) => (c === JOKER ? 14 : rankOf(c));
  const byRank = new Map();
  for (const c of seven) byRank.set(asAce(c), [...(byRank.get(asAce(c)) ?? []), c]);
  const groups = [...byRank.entries()].sort((a, b) => b[1].length - a[1].length || b[0] - a[0]);
  const singles = groups.filter(([, cs]) => cs.length === 1).map(([, cs]) => cs[0]).sort((a, b) => asAce(b) - asAce(a));
  const pairs = groups.filter(([, cs]) => cs.length === 2);
  const trips = groups.filter(([, cs]) => cs.length === 3);
  const quads = groups.filter(([, cs]) => cs.length >= 4);
  const pick = (low) => {
    // Two copies of a card can't happen in one deck; remove `low` from the seven.
    const high = [...seven];
    for (const c of low) high.splice(high.indexOf(c), 1);
    return { high, low };
  };
  // A straight or flush to play in the five-card hand, leaving the best two-card hand.
  const straightOrFlush = () => {
    let best = null;
    for (let i = 0; i < 7; i += 1)
      for (let j = i + 1; j < 7; j += 1) {
        const low = [seven[i], seven[j]];
        const s = pick(low);
        const h = best5(s.high);
        if (h.kind < 4) continue;
        if (!best || compareScores(value2(low).score, value2(best.low).score) > 0) best = s;
      }
    return best;
  };
  let set;
  if (quads.length) {
    const [q, cs] = quads[0];
    set = q >= 7 ? pick([cs[0], cs[1]]) : pick(singles.slice(0, 2));
  } else if (trips.length && (pairs.length || trips.length > 1)) {
    // Full house: the pair (or a pair from the lower trips) in the two-card hand.
    const pairCards = pairs.length ? pairs[0][1] : trips[1][1].slice(0, 2);
    set = pick(pairCards);
  } else if (straightOrFlush()) set = straightOrFlush();
  else if (trips.length) {
    const [t, cs] = trips[0];
    set = t === 14 ? pick([cs[0], singles[0]]) : pick(singles.slice(0, 2));
  } else if (pairs.length >= 3) set = pick(pairs[0][1]);
  else if (pairs.length === 2) {
    const [[a], [, lowPair]] = pairs;
    const ace = singles.find((c) => asAce(c) === 14);
    set = a <= 10 && ace ? pick([ace, singles.find((c) => c !== ace)]) : pick(lowPair);
  } else if (pairs.length === 1) set = pick(singles.slice(0, 2));
  else set = pick([singles[1], singles[2]]);
  if (validSet(set.high, set.low)) return set;
  // A fallback that is always valid: the best legal two-card hand.
  let best = null;
  for (let i = 0; i < 7; i += 1)
    for (let j = i + 1; j < 7; j += 1) {
      const s = pick([seven[i], seven[j]]);
      if (validSet(s.high, s.low) && (!best || compareScores(value2(s.low).score, value2(best.low).score) > 0)) best = s;
    }
  return best;
};

const paigow = {
  key: "paigow",
  name: "Pai Gow Poker",
  decks: 1,
  jokers: 1,
  spots: [{ key: "bet", label: "Bet", main: true }],
  expand: (b) => ({ bet: b.bet }),
  check: (b) => (!(b.bet > 0) ? "Place a bet." : null),
  deal: (deck, entries) => {
    const round = { deck, players: {}, dealer: { cards: [] }, step: "set", revealed: false };
    for (const e of entries) round.players[e.seat] = { cards: draw(round, 7), bets: { ...e.bets }, choice: null };
    round.dealer.cards = draw(round, 7);
    return round;
  },
  choices: (round, seat) => {
    const p = round.players[seat];
    if (round.step !== "set" || p.choice) return null;
    return [
      { key: "house", label: "House way", cost: {} },
      { key: "set", label: "Set my hands", cost: {}, pick: 2 },
    ];
  },
  // "house", or "set:AS,KD" (the two cards for the two-card hand).
  choose: (round, seat, key) => {
    const p = round.players[seat];
    let s;
    if (key === "house") s = houseWay(p.cards);
    else {
      const low = String(key).replace(/^set:/, "").split(",");
      if (low.length !== 2 || low[0] === low[1] || !low.every((c) => p.cards.includes(c))) throw Object.assign(new Error("Pick two of your cards for the two-card hand."), { rule: true });
      const high = p.cards.filter((c) => !low.includes(c));
      if (!validSet(high, low)) throw Object.assign(new Error("The five-card hand must rank higher than the two-card hand."), { rule: true });
      s = { high, low };
    }
    p.choice = key === "house" ? "house" : "set";
    p.set = s;
  },
  auto: () => "house",
  advance: (round) => {
    round.dealer.set = houseWay(round.dealer.cards);
    return { ...round, step: null, revealed: true };
  },
  settle: (round) => {
    const d = round.dealer.set ?? houseWay(round.dealer.cards);
    round.dealer.set = d;
    const dh = best5(d.high);
    const dl = value2(d.low);
    round.dealer.hand = `${dh.name} / ${dl.name}`;
    for (const s of seatsOf(round)) {
      const p = round.players[s];
      const set = p.set ?? houseWay(p.cards);
      p.set = set;
      const ph = best5(set.high);
      const pl = value2(set.low);
      p.hand = { name: `${ph.name} / ${pl.name}` };
      // Copies go to the dealer.
      const hi = compareScores(ph.score, dh.score) > 0;
      const lo = compareScores(pl.score, dl.score) > 0;
      const b = p.bets.bet;
      if (hi && lo) [p.back, p.outcome] = [{ bet: r2(b + b * 0.95) }, "won both"];
      else if (hi || lo) [p.back, p.outcome] = [{ bet: b }, "push"];
      else [p.back, p.outcome] = [{ bet: 0 }, "lost both"];
    }
    return round;
  },
};

module.exports = { war, paigow, houseWay, best5, value2, validSet };
