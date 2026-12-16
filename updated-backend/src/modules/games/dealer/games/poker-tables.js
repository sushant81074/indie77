const { evaluate, compareScores } = require("../../board/poker.rules");
const { rankOf, threeCardOf, compare3 } = require("../cards");

// The casino poker tables played against the dealer. Each game is a set of
// pure functions the dealer-table engine drives (see dealer.engine.js):
//
// - spots: the bets a player places while betting is open; expand(bets)
//   gives every stake taken at the deal (e.g. the Blind matching the Ante).
// - deal(deck, entries) starts a round; `step` names the decision everyone
//   still in must make (all at once, against a clock), null when there is none.
// - choices(round, seat) lists a player's options and what each costs;
//   choose() records one; auto(round, seat) is the choice when time runs out.
// - advance(round) moves on once everyone has chosen (reveals, next step).
// - settle(round) gives each player's stakes back per spot ({ spot: back }).
// - publicOf(round, seat): the round as `seat` may see it (the dealer's
//   cards hidden until they are turned; other players' cards hidden until the end).
//
// Paytables are the common ones (pays "to 1", stake back on top).

const r2 = (v) => Math.round(v * 100) / 100;
const pays = (stake, odds) => r2(stake * (odds + 1));
const draw = (round, n) => round.deck.splice(0, n);
const others = (round) => Object.keys(round.players).map(Number);

// ---- Three Card Poker ----
// Ante (and optionally Pair Plus). Look at three cards: Play (another Ante)
// or fold. The dealer qualifies with Queen high or better: if not, the Ante
// pays 1:1 and the Play pushes. Otherwise the better hand wins both 1:1; a
// tie pushes. The Ante Bonus pays on a straight or better whatever the dealer
// has; Pair Plus pays on a pair or better whatever happens (lost on a fold).
const TCP_BONUS = { "Straight flush": 5, "Three of a kind": 4, Straight: 1 };
const TCP_PAIRPLUS = { "Straight flush": 40, "Three of a kind": 30, Straight: 6, Flush: 4, Pair: 1 };
const threecard = {
  key: "threecard",
  name: "Three Card Poker",
  decks: 1,
  spots: [
    { key: "ante", label: "Ante", main: true },
    { key: "pairplus", label: "Pair Plus", optional: true },
  ],
  expand: (b) => ({ ante: b.ante, ...(b.pairplus ? { pairplus: b.pairplus } : {}) }),
  check: (b) => (!(b.ante > 0) ? "Place an Ante." : null),
  deal: (deck, entries) => {
    const round = { deck, players: {}, dealer: { cards: [] }, step: "play", revealed: false };
    for (const e of entries) round.players[e.seat] = { cards: [], bets: { ...e.bets }, choice: null };
    for (let k = 0; k < 3; k += 1) {
      for (const e of entries) round.players[e.seat].cards.push(...draw(round, 1));
      round.dealer.cards.push(...draw(round, 1));
    }
    return round;
  },
  choices: (round, seat) => {
    const p = round.players[seat];
    if (round.step !== "play" || p.choice) return null;
    return [
      { key: "play", label: "Play", cost: { play: p.bets.ante } },
      { key: "fold", label: "Fold", cost: {} },
    ];
  },
  choose: (round, seat, key) => {
    const p = round.players[seat];
    p.choice = key;
    if (key === "play") p.bets.play = p.bets.ante;
  },
  auto: () => "fold",
  advance: (round) => ({ ...round, step: null, revealed: true }),
  settle: (round) => {
    const d = threeCardOf(round.dealer.cards);
    // Queen high or better.
    const qualifies = d.kind > 0 || d.ranks[0] >= 12;
    round.dealer.hand = d;
    round.dealer.qualifies = qualifies;
    for (const seat of others(round)) {
      const p = round.players[seat];
      const h = threeCardOf(p.cards);
      p.hand = h;
      const back = {};
      const b = p.bets;
      if (p.choice !== "play") {
        back.ante = 0;
        if (b.pairplus) back.pairplus = 0;
        p.outcome = "fold";
      } else {
        const c = compare3(h, d);
        if (!qualifies) [back.ante, back.play, p.outcome] = [pays(b.ante, 1), b.play, "dealer doesn't qualify"];
        else if (c > 0) [back.ante, back.play, p.outcome] = [pays(b.ante, 1), pays(b.play, 1), "win"];
        else if (c < 0) [back.ante, back.play, p.outcome] = [0, 0, "lose"];
        else [back.ante, back.play, p.outcome] = [b.ante, b.play, "push"];
        // Ante Bonus: on top, whatever the dealer has.
        const bonus = TCP_BONUS[h.name];
        if (bonus) back.ante = r2(back.ante + b.ante * bonus);
        if (b.pairplus) back.pairplus = TCP_PAIRPLUS[h.name] ? pays(b.pairplus, TCP_PAIRPLUS[h.name]) : 0;
      }
      p.back = back;
    }
    return round;
  },
};

// ---- Ultimate Texas Hold'em ----
// Ante and an equal Blind (and optionally Trips). Two cards each. Before the
// flop: bet 4x or 3x the Ante, or check; after the flop: 2x, or check; after
// the turn and river: 1x, or fold. One Play bet in all. The dealer qualifies
// with a pair: if not, the Ante pushes. The better hand wins the Play (1:1)
// and the Ante (if the dealer qualifies); the Blind pays by the table on a
// straight or better when the player wins, else pushes; a loss loses all
// three; a tie pushes. Trips pays on the player's final hand whatever happens.
const UTH_BLIND = { "Royal flush": 500, "Straight flush": 50, "Four of a kind": 10, "Full house": 3, Flush: 1.5, Straight: 1 };
const UTH_TRIPS = { "Royal flush": 50, "Straight flush": 40, "Four of a kind": 30, "Full house": 8, Flush: 7, Straight: 4, "Three of a kind": 3 };
const uth = {
  key: "uth",
  name: "Ultimate Texas Hold'em",
  decks: 1,
  spots: [
    { key: "ante", label: "Ante (+ equal Blind)", main: true },
    { key: "trips", label: "Trips", optional: true },
  ],
  expand: (b) => ({ ante: b.ante, blind: b.ante, ...(b.trips ? { trips: b.trips } : {}) }),
  check: (b) => (!(b.ante > 0) ? "Place an Ante." : null),
  deal: (deck, entries) => {
    const round = { deck, players: {}, dealer: { cards: [] }, board: [], step: "preflop", revealed: false };
    for (const e of entries) round.players[e.seat] = { cards: [], bets: { ...e.bets }, choice: null, played: null };
    for (let k = 0; k < 2; k += 1) for (const e of entries) round.players[e.seat].cards.push(...draw(round, 1));
    round.dealer.cards = draw(round, 2);
    round.board = draw(round, 5);
    return round;
  },
  choices: (round, seat) => {
    const p = round.players[seat];
    if (!round.step || p.played || p.choice) return null;
    const a = p.bets.ante;
    if (round.step === "preflop") return [{ key: "bet4", label: "Bet 4x", cost: { play: a * 4 } }, { key: "bet3", label: "Bet 3x", cost: { play: a * 3 } }, { key: "check", label: "Check", cost: {} }];
    if (round.step === "flop") return [{ key: "bet2", label: "Bet 2x", cost: { play: a * 2 } }, { key: "check", label: "Check", cost: {} }];
    return [{ key: "bet1", label: "Bet 1x", cost: { play: a } }, { key: "fold", label: "Fold", cost: {} }];
  },
  choose: (round, seat, key) => {
    const p = round.players[seat];
    p.choice = key;
    const x = { bet4: 4, bet3: 3, bet2: 2, bet1: 1 }[key];
    if (x) {
      p.played = round.step;
      p.bets.play = p.bets.ante * x;
    }
    if (key === "fold") p.folded = true;
  },
  auto: (round) => (round.step === "river" ? "fold" : "check"),
  advance: (round) => {
    const next = { preflop: "flop", flop: "river", river: null }[round.step];
    for (const seat of others(round)) round.players[seat].choice = null;
    // Everyone who has already bet waits; when nobody is left to decide, the board comes out.
    const anyone = others(round).some((s) => !round.players[s].played && !round.players[s].folded);
    return { ...round, step: next && anyone ? next : null, revealed: !next || !anyone };
  },
  shown: (round) => ({ preflop: 0, flop: 3, river: 5 })[round.step] ?? 5,
  settle: (round) => {
    const d = evaluate([...round.dealer.cards, ...round.board]);
    const qualifies = d.kind >= 1;
    round.dealer.hand = d;
    round.dealer.qualifies = qualifies;
    for (const seat of others(round)) {
      const p = round.players[seat];
      const h = evaluate([...p.cards, ...round.board]);
      p.hand = h;
      const b = p.bets;
      const back = {};
      // Trips pays on the final hand win or lose; a fold forfeits it.
      if (b.trips) back.trips = !p.folded && b.play && UTH_TRIPS[h.name] ? pays(b.trips, UTH_TRIPS[h.name]) : 0;
      if (p.folded || !b.play) {
        [back.ante, back.blind, p.outcome] = [0, 0, "fold"];
      } else {
        const c = compareScores(h.score, d.score);
        if (c > 0) {
          back.play = pays(b.play, 1);
          back.ante = qualifies ? pays(b.ante, 1) : b.ante;
          back.blind = UTH_BLIND[h.name] ? pays(b.blind, UTH_BLIND[h.name]) : b.blind;
          p.outcome = "win";
        } else if (c < 0) {
          [back.play, back.ante, back.blind, p.outcome] = [0, qualifies ? 0 : b.ante, 0, "lose"];
        } else [back.play, back.ante, back.blind, p.outcome] = [b.play, b.ante, b.blind, "push"];
      }
      p.back = back;
    }
    return round;
  },
};

// ---- Casino Hold'em ----
// Ante. Two cards each and the flop; Call (2x the Ante) or fold. Then the
// turn and river. The dealer qualifies with a pair of fours or better: if not,
// the Ante pays by the table and the Call pushes. Otherwise the better hand
// wins: the Ante by the table, the Call 1:1; a loss loses both; a tie pushes.
const CH_ANTE = { "Royal flush": 100, "Straight flush": 20, "Four of a kind": 10, "Full house": 3, Flush: 2 };
const casinoholdem = {
  key: "casinoholdem",
  name: "Casino Hold'em",
  decks: 1,
  spots: [{ key: "ante", label: "Ante", main: true }],
  expand: (b) => ({ ante: b.ante }),
  check: (b) => (!(b.ante > 0) ? "Place an Ante." : null),
  deal: (deck, entries) => {
    const round = { deck, players: {}, dealer: { cards: [] }, board: [], step: "call", revealed: false };
    for (const e of entries) round.players[e.seat] = { cards: [], bets: { ...e.bets }, choice: null };
    for (let k = 0; k < 2; k += 1) for (const e of entries) round.players[e.seat].cards.push(...draw(round, 1));
    round.dealer.cards = draw(round, 2);
    round.board = draw(round, 5);
    return round;
  },
  choices: (round, seat) => {
    const p = round.players[seat];
    if (round.step !== "call" || p.choice) return null;
    return [{ key: "call", label: "Call 2x", cost: { call: p.bets.ante * 2 } }, { key: "fold", label: "Fold", cost: {} }];
  },
  choose: (round, seat, key) => {
    const p = round.players[seat];
    p.choice = key;
    if (key === "call") p.bets.call = p.bets.ante * 2;
  },
  auto: () => "fold",
  advance: (round) => ({ ...round, step: null, revealed: true }),
  shown: (round) => (round.step ? 3 : 5),
  settle: (round) => {
    const d = evaluate([...round.dealer.cards, ...round.board]);
    // A pair of fours or better.
    const qualifies = d.kind >= 2 || (d.kind === 1 && d.score[1] >= 4);
    round.dealer.hand = d;
    round.dealer.qualifies = qualifies;
    for (const seat of others(round)) {
      const p = round.players[seat];
      const h = evaluate([...p.cards, ...round.board]);
      p.hand = h;
      const b = p.bets;
      const back = {};
      const anteOdds = CH_ANTE[h.name] ?? 1;
      if (p.choice !== "call") [back.ante, p.outcome] = [0, "fold"];
      else if (!qualifies) [back.ante, back.call, p.outcome] = [pays(b.ante, anteOdds), b.call, "dealer doesn't qualify"];
      else {
        const c = compareScores(h.score, d.score);
        if (c > 0) [back.ante, back.call, p.outcome] = [pays(b.ante, anteOdds), pays(b.call, 1), "win"];
        else if (c < 0) [back.ante, back.call, p.outcome] = [0, 0, "lose"];
        else [back.ante, back.call, p.outcome] = [b.ante, b.call, "push"];
      }
      p.back = back;
    }
    return round;
  },
};

// ---- Caribbean Stud Poker ----
// Ante. Five cards each; one of the dealer's is shown. Raise (2x the Ante) or
// fold. The dealer qualifies with Ace-King or better: if not, the Ante pays
// 1:1 and the Raise pushes. Otherwise the better hand wins: the Ante 1:1 and
// the Raise by the table; a loss loses both; a tie pushes.
const CS_RAISE = { "Royal flush": 100, "Straight flush": 50, "Four of a kind": 20, "Full house": 7, Flush: 5, Straight: 4, "Three of a kind": 3, "Two pair": 2, Pair: 1, "High card": 1 };
const caribbean = {
  key: "caribbean",
  name: "Caribbean Stud Poker",
  decks: 1,
  spots: [{ key: "ante", label: "Ante", main: true }],
  expand: (b) => ({ ante: b.ante }),
  check: (b) => (!(b.ante > 0) ? "Place an Ante." : null),
  deal: (deck, entries) => {
    const round = { deck, players: {}, dealer: { cards: [] }, step: "raise", revealed: false };
    for (const e of entries) round.players[e.seat] = { cards: draw(round, 5), bets: { ...e.bets }, choice: null };
    round.dealer.cards = draw(round, 5);
    return round;
  },
  choices: (round, seat) => {
    const p = round.players[seat];
    if (round.step !== "raise" || p.choice) return null;
    return [{ key: "raise", label: "Raise 2x", cost: { raise: p.bets.ante * 2 } }, { key: "fold", label: "Fold", cost: {} }];
  },
  choose: (round, seat, key) => {
    const p = round.players[seat];
    p.choice = key;
    if (key === "raise") p.bets.raise = p.bets.ante * 2;
  },
  auto: () => "fold",
  advance: (round) => ({ ...round, step: null, revealed: true }),
  settle: (round) => {
    const d = evaluate(round.dealer.cards);
    // Ace-King or better: any pair, or ace and king in a high-card hand.
    const qualifies = d.kind >= 1 || (d.score[1] === 14 && d.score[2] === 13);
    round.dealer.hand = d;
    round.dealer.qualifies = qualifies;
    for (const seat of others(round)) {
      const p = round.players[seat];
      const h = evaluate(p.cards);
      p.hand = h;
      const b = p.bets;
      const back = {};
      if (p.choice !== "raise") [back.ante, p.outcome] = [0, "fold"];
      else if (!qualifies) [back.ante, back.raise, p.outcome] = [pays(b.ante, 1), b.raise, "dealer doesn't qualify"];
      else {
        const c = compareScores(h.score, d.score);
        if (c > 0) [back.ante, back.raise, p.outcome] = [pays(b.ante, 1), pays(b.raise, CS_RAISE[h.name]), "win"];
        else if (c < 0) [back.ante, back.raise, p.outcome] = [0, 0, "lose"];
        else [back.ante, back.raise, p.outcome] = [b.ante, b.raise, "push"];
      }
      p.back = back;
    }
    return round;
  },
};

// ---- Let It Ride ----
// Three equal bets. Three cards each and two community cards face down. Pull
// back the first bet or let it ride; the first community card turns; pull
// back the second or let it ride; the second turns. The bets still up pay by
// the table on the five-card hand (tens or better); there is no dealer hand.
const LIR = { "Royal flush": 1000, "Straight flush": 200, "Four of a kind": 50, "Full house": 11, Flush: 8, Straight: 5, "Three of a kind": 3, "Two pair": 2 };
const letitride = {
  key: "letitride",
  name: "Let It Ride",
  decks: 1,
  spots: [{ key: "bet", label: "Bet (x3)", main: true }],
  expand: (b) => ({ bet1: b.bet, bet2: b.bet, bet3: b.bet }),
  check: (b) => (!(b.bet > 0) ? "Place your bet." : null),
  deal: (deck, entries) => {
    const round = { deck, players: {}, dealer: null, board: [], step: "first", revealed: false };
    for (const e of entries) round.players[e.seat] = { cards: draw(round, 3), bets: { ...e.bets }, choice: null, pulled: [] };
    round.board = draw(round, 2);
    return round;
  },
  choices: (round, seat) => {
    const p = round.players[seat];
    if (!round.step || p.choice) return null;
    const spot = round.step === "first" ? "bet1" : "bet2";
    return [{ key: "ride", label: "Let it ride", cost: {} }, { key: "pull", label: `Pull back bet ${spot === "bet1" ? 1 : 2}`, cost: {} }];
  },
  choose: (round, seat, key) => {
    const p = round.players[seat];
    p.choice = key;
    if (key === "pull") p.pulled.push(round.step === "first" ? "bet1" : "bet2");
  },
  auto: () => "pull",
  advance: (round) => {
    for (const seat of others(round)) round.players[seat].choice = null;
    return round.step === "first" ? { ...round, step: "second" } : { ...round, step: null, revealed: true };
  },
  shown: (round) => ({ first: 0, second: 1 })[round.step] ?? 2,
  settle: (round) => {
    for (const seat of others(round)) {
      const p = round.players[seat];
      const h = evaluate([...p.cards, ...round.board]);
      p.hand = h;
      // Tens or better: a pair of tens, jacks, queens, kings or aces.
      const odds = LIR[h.name] ?? (h.kind === 1 && h.score[1] >= 10 ? 1 : null);
      const back = {};
      for (const spot of ["bet1", "bet2", "bet3"]) back[spot] = p.pulled.includes(spot) ? p.bets[spot] : odds != null ? pays(p.bets[spot], odds) : 0;
      p.back = back;
      p.outcome = odds != null ? h.name : "no win";
    }
    return round;
  },
};

/** The round as `seat` sees it: the dealer's cards once revealed (Caribbean Stud shows one), others' cards at the end. */
const publicOf = (game, round, seat) => {
  if (!round) return null;
  const done = Boolean(round.settled);
  const board = round.board ? round.board.map((c, i) => (done || i < (game.shown?.(round) ?? 5) ? c : null)) : null;
  const dealerCards = round.dealer ? round.dealer.cards.map((c, i) => (done || round.revealed || (game.key === "caribbean" && i === 0) ? c : null)) : null;
  return {
    step: round.step,
    board,
    dealer: round.dealer && { cards: dealerCards, hand: done ? round.dealer.hand?.name : null, qualifies: done ? round.dealer.qualifies : null },
    players: Object.fromEntries(
      Object.entries(round.players).map(([s, p]) => [
        s,
        {
          cards: Number(s) === seat || done ? p.cards : p.cards.map(() => null),
          bets: p.bets,
          decided: Boolean(p.choice || p.played || p.folded),
          played: p.played ?? null,
          pulled: p.pulled ?? [],
          hand: done || Number(s) === seat ? p.hand?.name ?? null : null,
          outcome: done ? p.outcome ?? null : null,
          back: done ? p.back ?? null : null,
        },
      ])
    ),
    settled: done,
  };
};

module.exports = { threecard, uth, casinoholdem, caribbean, letitride, publicOf, pays, rankOf, compareScores, evaluate };
