const { trickWinner, following, rankOf, shuffle, playCard, basePublic, teamOf } = require("./tricks.rules");

// More trick-taking games on the card engine: Pinochle (single and double
// deck), Bridge (rubber), Sheepshead and Twenty-Nine. A card is rank + suit
// ("TD"); two-deck games hold duplicates, which are interchangeable.
const SUITS = "SHDC";
const rule = (message) => Object.assign(new Error(message), { rule: true });
const SHOW = "SHCD";
const bySuitThen = (value) => (hand) => [...hand].sort((a, b) => SHOW.indexOf(a[1]) - SHOW.indexOf(b[1]) || value(b) - value(a));
const take = (hand, cards) => {
  const left = [...hand];
  for (const c of cards) {
    const i = left.indexOf(c);
    if (i < 0) return null;
    left.splice(i, 1);
  }
  return left;
};

// =====================================================================
// Pinochle (shared by the single- and double-deck games)
// =====================================================================
const PIN_ORDER = "9JQKTA";
const pinValue = (c) => PIN_ORDER.indexOf(c[0]);
const pinSort = bySuitThen(pinValue);
/** Counter points: aces, 10s and kings 1 each. */
const counters = (cards) => cards.filter((c) => "ATK".includes(c[0])).length;

/**
 * A hand's meld with `trump` (null: only the melds that don't need trumps).
 * A card may count once in each meld type (runs and marriages; pinochles;
 * arounds). `double`: the 80-card game's tables (up to four of a meld).
 */
const meldOf = (hand, trump, { double = false } = {}) => {
  const n = (r, s) => hand.filter((c) => c === r + s).length;
  const parts = [];
  if (trump) {
    const runs = Math.min(...[..."ATKQJ"].map((r) => n(r, trump)));
    const extraK = n("K", trump) - runs;
    const extraQ = n("Q", trump) - runs;
    if (double) {
      if (runs) parts.push({ name: runs === 1 ? "run" : `${runs} runs`, points: [0, 15, 150, 225, 300][runs] });
      const royal = Math.min(extraK, extraQ);
      if (royal) parts.push({ name: royal === 1 ? "royal marriage" : `${royal} royal marriages`, points: royal * 4 });
    } else if (runs === 2) parts.push({ name: "double run", points: 150 });
    else if (runs === 1) {
      if (extraK >= 1 && extraQ >= 1) parts.push({ name: "run with an extra marriage", points: 23 });
      else if (extraK >= 1 || extraQ >= 1) parts.push({ name: `run with an extra ${extraK ? "king" : "queen"}`, points: 19 });
      else parts.push({ name: "run", points: 15 });
    } else {
      const royal = Math.min(n("K", trump), n("Q", trump));
      if (royal) parts.push({ name: royal === 1 ? "royal marriage" : "2 royal marriages", points: royal * 4 });
    }
    if (!double) {
      const deece = n("9", trump);
      if (deece) parts.push({ name: deece === 1 ? "deece" : "2 deeces", points: deece, deece: true });
    }
  }
  for (const s of SUITS) {
    if (s === trump) continue;
    const m = Math.min(n("K", s), n("Q", s));
    if (m) parts.push({ name: `${m > 1 ? `${m} marriages` : "marriage"} in ${s}`, points: m * 2 });
  }
  const pin = Math.min(n("J", "D"), n("Q", "S"));
  if (pin) parts.push({ name: pin === 1 ? "pinochle" : `${pin} pinochles`, points: [0, 4, 30, 60, 90][pin] });
  for (const [r, name, table] of [
    ["A", "aces", [0, 10, 100, 150, 200]],
    ["K", "kings", [0, 8, 80, 120, 160]],
    ["Q", "queens", [0, 6, 60, 90, 120]],
    ["J", "jacks", [0, 4, 40, 60, 80]],
  ]) {
    const m = Math.min(...[...SUITS].map((s) => n(r, s)));
    if (m) parts.push({ name: `${name} around${m > 1 ? ` x${m}` : ""}`, points: table[m] });
  }
  return { points: parts.reduce((t, p) => t + p.points, 0), parts };
};

/** Pinochle's play: follow suit and beat the highest card if you can; void, trump (over a trump if you can); else anything. */
const pinLegal = (s, seat) => {
  const hand = s.hands[seat];
  if (!s.trick.length) return [...hand];
  const led = s.trick[0].card[1];
  const best = trickWinner(s.trick, s.trump, undefined, pinValue).card;
  const trumped = best[1] === s.trump && led !== s.trump;
  const same = hand.filter((c) => c[1] === led);
  if (same.length) {
    if (trumped) return same;
    const higher = same.filter((c) => pinValue(c) > pinValue(best));
    return higher.length ? higher : same;
  }
  const trumps = hand.filter((c) => c[1] === s.trump);
  if (trumps.length) {
    if (best[1] !== s.trump) return trumps;
    const over = trumps.filter((c) => pinValue(c) > pinValue(best));
    return over.length ? over : trumps;
  }
  return [...hand];
};

/**
 * A pinochle game. `cfg`: the deck, cards each, the bid ladder, whether trumps
 * need a marriage, the 4-card pass, the rule of 20, the last trick's bonus,
 * the target and the losing floor.
 */
const makePinochle = (cfg) => {
  const VARIANTS = cfg.variants;
  const deal = (s, dealer) => {
    const d = shuffle(cfg.deck());
    const hands = [[], [], [], []];
    d.forEach((c, i) => hands[(dealer + 1 + i) % 4].push(c));
    const hand_no = (s.hand_no ?? 0) + 1;
    return { ...s, hand_no, dealer, hands: hands.map(pinSort), phase: "bid", turn: (dealer + 1) % 4, bid: null, bidder: null, passed: [false, false, false, false], trump: null, passes_given: null, meld: null, trick: [], last_trick: null, tricks: [0, 0, 0, 0], won_cards: [[], [], [], []], trick_no: 0, events: [...(s.events ?? []), { type: "deal", hand: hand_no, dealer }] };
  };
  const newGame = ({ seats = 4, dealer = 0, variant = Object.keys(VARIANTS)[0] } = {}) => {
    if (seats !== 4) throw rule("This game is for four players.");
    const v = VARIANTS[variant] ? variant : Object.keys(VARIANTS)[0];
    return deal({ seats: 4, variant: v, target: VARIANTS[v].target, totals: [0, 0], history: [], winner_team: null, events: [] }, dealer);
  };
  const nextBid = (bid) => (bid == null ? cfg.minBid : cfg.step(bid));
  const nextBidder = (s, seat) => {
    for (let k = 1; k <= 4; k += 1) {
      const p = (seat + k) % 4;
      if (!s.passed[p]) return p;
    }
    return seat;
  };
  const marriageSuits = (hand) => [...SUITS].filter((x) => hand.includes(`K${x}`) && hand.includes(`Q${x}`));
  const winner = (s) => trickWinner(s.trick, s.trump, undefined, pinValue);
  const finishHand = (s, { add, detail }) => {
    s.totals = s.totals.map((t, i) => t + add[i]);
    s.history = [...s.history, { hand: s.hand_no, bidder: s.bidder, bid: s.bid, trump: s.trump, scores: add, detail }];
    s.events.push({ type: "hand", scores: add, totals: s.totals });
    const bidTeam = s.bidder == null ? null : teamOf(s.bidder);
    const reached = s.totals.map((t) => t >= s.target);
    const floor = s.totals.map((t) => t <= cfg.floor);
    if (floor.some(Boolean) || reached.some(Boolean)) {
      if (floor[0] !== floor[1]) s.winner_team = floor[0] ? 1 : 0;
      else if (reached[0] && reached[1]) s.winner_team = bidTeam ?? (s.totals[0] >= s.totals[1] ? 0 : 1);
      else if (reached[0] || reached[1]) s.winner_team = reached[0] ? 0 : 1;
      else s.winner_team = s.totals[0] >= s.totals[1] ? 0 : 1;
      s.phase = "done";
    } else s.phase = "between";
    s.turn = -1;
    return s;
  };
  /** The meld shown once trumps are named (and any pass is done); a hand out of reach isn't played. */
  const showMeld = (s) => {
    const per = s.hands.map((h) => meldOf(h, s.trump, { double: cfg.double }));
    const team = [per[0].points + per[2].points, per[1].points + per[3].points];
    const counts = team.map((t) => (cfg.ruleOf20 && t < 20 ? 0 : t));
    s.meld = { per, team, counts };
    s.events.push({ type: "meld", team });
    const bt = teamOf(s.bidder);
    if (cfg.ruleOf20 && team[bt] < 20) {
      s.events.push({ type: "short_meld" });
      const add = [0, 0];
      add[bt] = -s.bid;
      add[1 - bt] = counts[1 - bt];
      return finishHand(s, { add, detail: { reason: "bidders under 20 meld" } });
    }
    if (counts[bt] + cfg.trickTotal < s.bid) {
      s.events.push({ type: "out_of_reach" });
      const add = [0, 0];
      add[bt] = -s.bid;
      add[1 - bt] = counts[1 - bt];
      return finishHand(s, { add, detail: { reason: "bid out of reach" } });
    }
    s.phase = "play";
    s.turn = s.bidder;
    return s;
  };
  const endPlay = (s) => {
    const points = [0, 1].map((t) => counters([...s.won_cards[t], ...s.won_cards[t + 2]]));
    const lastTeam = teamOf(s.last_trick.winner);
    points[lastTeam] += cfg.lastTrick;
    const bt = teamOf(s.bidder);
    const add = [0, 0];
    for (const t of [0, 1]) {
      const meld = s.meld.counts[t];
      let earned;
      if (cfg.ruleOf20) earned = points[t] >= 20 ? meld + points[t] : 0;
      else {
        const onlyDeece = s.meld.per.filter((_, p) => teamOf(p) === t).every((m) => m.parts.every((x) => x.deece));
        earned = points[t] >= 1 || onlyDeece ? meld + points[t] : 0;
      }
      if (t === bt) add[t] = (cfg.ruleOf20 ? points[t] >= 20 : true) && meld + points[t] >= s.bid && earned >= s.bid ? earned : -s.bid;
      else add[t] = earned;
    }
    return finishHand(s, { add, detail: { tricks: points, meld: s.meld.team } });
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
      if (action.type === "pass") {
        s.passed[seat] = true;
        s.events.push({ type: "pass", seat });
        const left = [0, 1, 2, 3].filter((p) => !s.passed[p]);
        if (left.length === 1 && (s.bid != null || left[0] === s.dealer)) {
          if (s.bid == null) {
            // Everyone else passed: the dealer takes the minimum.
            s.bid = cfg.minBid;
            s.bidder = s.dealer;
            s.events.push({ type: "forced", seat: s.dealer, bid: s.bid });
          }
          s.phase = "trump";
          s.turn = s.bidder;
          return s;
        }
        s.turn = nextBidder(s, seat);
        return s;
      }
      if (action.type !== "bid") throw rule("Bid or pass.");
      const bid = Number(action.bid);
      if (!cfg.ladder.includes(bid) || bid < nextBid(s.bid)) throw rule(`Bid at least ${nextBid(s.bid)} (in steps the table allows), or pass.`);
      s.bid = bid;
      s.bidder = seat;
      s.events.push({ type: "bid", seat, bid });
      if (bid === cfg.ladder.at(-1)) {
        s.phase = "trump";
        s.turn = seat;
        return s;
      }
      s.turn = nextBidder(s, seat);
      if (s.turn === seat) {
        s.phase = "trump";
      }
      return s;
    }
    if (s.phase === "trump") {
      if (action.type !== "trump" || !SUITS.includes(action.suit)) throw rule("Name trumps.");
      if (cfg.needMarriage) {
        const ok = marriageSuits(s.hands[seat]);
        if (!ok.length) {
          // No marriage at all: the hand is forfeit.
          s.trump = action.suit;
          s.events.push({ type: "forfeit", seat });
          const add = [0, 0];
          add[teamOf(seat)] = -s.bid;
          return finishHand(s, { add, detail: { reason: "no marriage" } });
        }
        if (!ok.includes(action.suit)) throw rule("Trumps must be a suit you hold a marriage in.");
      }
      s.trump = action.suit;
      s.events.push({ type: "trump", seat, suit: s.trump });
      s.hands = s.hands.map(pinSort);
      if (cfg.pass) {
        s.phase = "pass_partner";
        s.turn = (seat + 2) % 4;
        return s;
      }
      return showMeld(s);
    }
    if (s.phase === "pass_partner" || s.phase === "pass_back") {
      const cards = action.cards ?? [];
      const to = s.phase === "pass_partner" ? s.bidder : (s.bidder + 2) % 4;
      const left = take(s.hands[seat], cards);
      if (action.type !== "pass_cards" || cards.length !== 4 || !left) throw rule("Pass four cards.");
      s.hands[seat] = left;
      s.hands[to] = pinSort([...s.hands[to], ...cards]);
      s.events.push({ type: "passed", seat });
      if (s.phase === "pass_partner") {
        s.phase = "pass_back";
        s.turn = s.bidder;
        return s;
      }
      return showMeld(s);
    }
    if (s.phase !== "play" || action.type !== "play") throw rule("Play a card.");
    return playCard(s, seat, action.card, { legal: pinLegal, winner, done: endPlay });
  };
  // ---- The server's play ----
  const handPower = (hand) => {
    let best = { suit: SUITS[0], points: -1 };
    for (const x of SUITS) {
      if (cfg.needMarriage && !marriageSuits(hand).includes(x)) continue;
      const m = meldOf(hand, x, { double: cfg.double }).points;
      const trumps = hand.filter((c) => c[1] === x).length;
      const est = m + trumps * (cfg.double ? 3 : 2) + counters(hand) * 0.6;
      if (est > best.points) best = { suit: x, points: est };
    }
    return best;
  };
  const autoAction = (s, seat) => {
    if (s.phase === "between") return { type: "next" };
    const hand = s.hands[seat];
    if (s.phase === "bid") {
      const want = Math.floor(handPower(hand).points + (cfg.double ? 10 : 6));
      const next = nextBid(s.bid);
      const bid = cfg.ladder.find((b) => b >= next);
      if (bid != null && bid <= want && (s.bidder == null || teamOf(s.bidder) !== teamOf(seat))) return { type: "bid", bid };
      return { type: "pass" };
    }
    if (s.phase === "trump") return { type: "trump", suit: handPower(hand).suit };
    if (s.phase === "pass_partner") {
      // Send the bidder trumps and aces.
      const sorted = [...hand].sort((a, b) => (b[1] === s.trump) - (a[1] === s.trump) || pinValue(b) - pinValue(a));
      return { type: "pass_cards", cards: sorted.slice(0, 4) };
    }
    if (s.phase === "pass_back") {
      // Send back what isn't in the meld and isn't trumps, lowest first.
      const meldNow = meldOf(hand, s.trump).points;
      const sorted = [...hand].filter((c) => c[1] !== s.trump).sort((a, b) => pinValue(a) - pinValue(b));
      const keep = sorted.filter((c) => meldOf(take(hand, [c]), s.trump).points === meldNow);
      const pool = [...keep, ...sorted.filter((c) => !keep.includes(c)), ...hand.filter((c) => c[1] === s.trump).sort((a, b) => pinValue(a) - pinValue(b))];
      return { type: "pass_cards", cards: pool.slice(0, 4) };
    }
    const options = pinLegal(s, seat);
    const val = (c) => pinValue(c) + (c[1] === s.trump ? 10 : 0);
    if (s.trick.length) {
      const best = winner(s);
      if (teamOf(best.seat) === teamOf(seat)) return { type: "play", card: [...options].sort((a, b) => counters([b]) - counters([a]) || val(a) - val(b))[0] };
      const winners = options.filter((c) => trickWinner([...s.trick, { seat, card: c }], s.trump, undefined, pinValue).seat === seat);
      if (winners.length) return { type: "play", card: winners.sort((a, b) => val(a) - val(b))[0] };
      return { type: "play", card: [...options].sort((a, b) => val(a) - val(b))[0] };
    }
    return { type: "play", card: [...options].sort((a, b) => val(b) - val(a))[0] };
  };
  const parse = (body) => {
    const type = String(body.type ?? "");
    if (type === "pass") return { type };
    if (type === "bid") return { type, bid: Number(body.bid) };
    if (type === "trump") return { type, suit: String(body.suit ?? "") };
    if (type === "pass_cards") return { type, cards: Array.isArray(body.cards) ? body.cards.map(String).slice(0, 4) : [] };
    if (type === "play") return { type, card: String(body.card ?? "") };
    throw rule("Bid, pass, name trumps, pass cards or play.");
  };
  const publicOf = (s) => s && { ...basePublic(s), bid: s.bid, bidder: s.bidder, passed: s.passed, min_bid: s.phase === "bid" ? nextBid(s.bid) : null, ladder: cfg.ladder, meld: s.meld, winner_team: s.winner_team };
  const seatView = (s, seat, { out } = {}) => {
    const mine = s.turn === seat && !out;
    const hand = s.hands[seat] ?? [];
    return {
      hand,
      can_bid: mine && s.phase === "bid",
      can_trump: mine && s.phase === "trump",
      trump_options: mine && s.phase === "trump" ? (cfg.needMarriage ? marriageSuits(hand) : [...SUITS]) : undefined,
      can_pass_cards: mine && (s.phase === "pass_partner" || s.phase === "pass_back"),
      playable: mine && s.phase === "play" ? pinLegal(s, seat) : [],
      my_meld: meldOf(hand, null, { double: cfg.double }),
    };
  };
  // The winner when someone reaches the target (bidder out) ranks first, whatever the totals.
  const scores = (s) => [0, 1, 2, 3].map((p) => s.totals[teamOf(p)] + (s.winner_team === teamOf(p) ? 100000 : 0));
  return { VARIANTS, newGame, act, autoAction, parse, publicOf, seatView, scores, legal: pinLegal, meldOf, endsTurn: () => true };
};

const singleLadder = Array.from({ length: 76 }, (_, i) => 25 + i);
const pinochle = makePinochle({
  variants: { standard: { name: "To 150", target: 150 }, quick: { name: "To 100", target: 100 } },
  deck: () => [..."SHDC"].flatMap((s) => [..."AKQJT9"].flatMap((r) => [r + s, r + s])),
  minBid: 25,
  ladder: singleLadder,
  step: (b) => b + 1,
  needMarriage: false,
  pass: true,
  ruleOf20: false,
  lastTrick: 1,
  trickTotal: 25,
  double: false,
  floor: -300,
});
const doubleLadder = [...Array.from({ length: 11 }, (_, i) => 50 + i), ...Array.from({ length: 38 }, (_, i) => 65 + i * 5)];
const ddpinochle = makePinochle({
  variants: { standard: { name: "To 500", target: 500 }, quick: { name: "To 250", target: 250 } },
  deck: () => [..."SHDC"].flatMap((s) => [..."AKQJT"].flatMap((r) => [r + s, r + s, r + s, r + s])),
  minBid: 50,
  ladder: doubleLadder,
  step: (b) => doubleLadder.find((x) => x > b) ?? b + 1,
  needMarriage: true,
  pass: false,
  ruleOf20: true,
  lastTrick: 2,
  trickTotal: 50,
  double: true,
  floor: -1000,
});

// =====================================================================
// Bridge (rubber bridge). Seats 0 and 2 (North-South) against 1 and 3.
// The auction: from the dealer, each calls pass, a bid (1-7 in clubs,
// diamonds, hearts, spades or no trumps, each higher than the last), double
// (an opponent's bid) or redouble (your side's doubled bid); three passes
// after a bid end it, four passes at the start throw the hand in. The
// declarer is the first of the side to name the final denomination; the
// player on their left leads, then the dummy's hand goes face up and the
// declarer plays it. Scoring as rubber bridge: trick points below the line
// (20 minors, 30 majors, 40 + 30 no trumps; x2 doubled, x4 redoubled), 100
// makes a game; overtricks, the insult, slams, honours and undertricks above;
// vulnerability after one game; the rubber ends at two games (bonus 700 for
// 2-0, 500 for 2-1) and the higher total wins.
// =====================================================================
const bridge = (() => {
  const VARIANTS = { rubber: { name: "Rubber" } };
  const DENOMS = "CDHSN";
  const B_ORDER = "23456789TJQKA";
  const bValue = (c) => B_ORDER.indexOf(c[0]);
  const bSort = bySuitThen(bValue);
  const deal = (s, dealer) => {
    const d = shuffle([..."SHDC"].flatMap((x) => [...B_ORDER].map((r) => r + x)));
    const hands = [[], [], [], []];
    d.forEach((c, i) => hands[(dealer + 1 + i) % 4].push(c));
    const hand_no = (s.hand_no ?? 0) + 1;
    return { ...s, hand_no, dealer, hands: hands.map(bSort), dealt: hands.map((h) => [...h]), phase: "auction", turn: dealer, calls: [], contract: null, declarer: null, dummy: null, exposed: false, trump: null, trick: [], last_trick: null, tricks: [0, 0, 0, 0], won_cards: [[], [], [], []], trick_no: 0, events: [...(s.events ?? []), { type: "deal", hand: hand_no, dealer }] };
  };
  const newGame = ({ seats = 4, dealer = 0 } = {}) => {
    if (seats !== 4) throw rule("Bridge is for four players.");
    return deal({ seats: 4, variant: "rubber", below: [0, 0], above: [0, 0], games: [0, 0], totals: [0, 0], history: [], rubber_over: false, events: [] }, dealer);
  };
  const lastBid = (s) => [...s.calls].reverse().find((c) => c.type === "bid");
  const bidRank = (b) => (b.level - 1) * 5 + DENOMS.indexOf(b.denom);
  const doubled = (s) => {
    // Since the last bid: "x" or "xx".
    let state = "";
    for (let i = s.calls.length - 1; i >= 0 && s.calls[i].type !== "bid"; i -= 1) if (!state && (s.calls[i].type === "double" || s.calls[i].type === "redouble")) state = s.calls[i].type === "double" ? "x" : "xx";
    return state;
  };
  const canDouble = (s, seat) => {
    const b = lastBid(s);
    return Boolean(b) && teamOf(b.seat) !== teamOf(seat) && doubled(s) === "";
  };
  const canRedouble = (s, seat) => {
    const b = lastBid(s);
    return Boolean(b) && teamOf(b.seat) === teamOf(seat) && doubled(s) === "x";
  };
  const actorOf = (s) => (s.phase === "play" && s.turn === s.dummy ? s.declarer : s.turn);
  const legal = (s, seatOfHand) => following(s.hands[seatOfHand], s.trick);
  const winner = (s) => trickWinner(s.trick, s.trump, undefined, bValue);
  const vulnerable = (s, team) => s.games[team] >= 1;
  const trickValue = (denom) => (denom === "C" || denom === "D" ? 20 : 30);

  const scoreHand = (s) => {
    const { level, denom, dbl } = s.contract;
    const team = teamOf(s.declarer);
    const taken = s.tricks[team] + s.tricks[team + 2];
    const need = level + 6;
    const vul = vulnerable(s, team);
    const mult = dbl === "xx" ? 4 : dbl === "x" ? 2 : 1;
    const above = [0, 0];
    const below = [0, 0];
    const parts = [];
    if (taken >= need) {
      const per = denom === "N" ? 40 + (level - 1) * 30 : level * trickValue(denom);
      below[team] += per * mult;
      parts.push({ side: team, name: "contract", points: per * mult });
      const over = taken - need;
      if (over) {
        const each = dbl === "" ? trickValue(denom) : (dbl === "x" ? 100 : 200) * (vul ? 2 : 1);
        above[team] += over * each;
        parts.push({ side: team, name: `${over} overtrick${over > 1 ? "s" : ""}`, points: over * each });
      }
      if (dbl) {
        above[team] += dbl === "xx" ? 100 : 50;
        parts.push({ side: team, name: "insult", points: dbl === "xx" ? 100 : 50 });
      }
      if (level === 6) {
        above[team] += vul ? 750 : 500;
        parts.push({ side: team, name: "small slam", points: vul ? 750 : 500 });
      }
      if (level === 7) {
        above[team] += vul ? 1500 : 1000;
        parts.push({ side: team, name: "grand slam", points: vul ? 1500 : 1000 });
      }
    } else {
      const down = need - taken;
      let pen = 0;
      for (let k = 1; k <= down; k += 1) {
        if (!dbl) pen += vul ? 100 : 50;
        else {
          const base = vul ? (k === 1 ? 200 : 300) : k === 1 ? 100 : k <= 3 ? 200 : 300;
          pen += base * (dbl === "xx" ? 2 : 1);
        }
      }
      above[1 - team] += pen;
      parts.push({ side: 1 - team, name: `${down} down`, points: pen });
    }
    // Honours, in whichever hand held them (as dealt).
    s.dealt.forEach((h, p) => {
      if (denom === "N") {
        if (h.filter((c) => c[0] === "A").length === 4) {
          above[teamOf(p)] += 150;
          parts.push({ side: teamOf(p), name: "four aces", points: 150 });
        }
      } else {
        const honours = h.filter((c) => c[1] === denom && "AKQJT".includes(c[0])).length;
        if (honours >= 4) {
          above[teamOf(p)] += honours === 5 ? 150 : 100;
          parts.push({ side: teamOf(p), name: `${honours} honours`, points: honours === 5 ? 150 : 100 });
        }
      }
    });
    s.below = s.below.map((v, i) => v + below[i]);
    s.above = s.above.map((v, i) => v + above[i]);
    // A game: 100 below the line; both sides start again towards the next.
    const gameWon = s.below.findIndex((v) => v >= 100);
    if (gameWon >= 0) {
      s.games[gameWon] += 1;
      s.history_below = [...(s.history_below ?? []), [...s.below]];
      s.below = [0, 0];
      parts.push({ side: gameWon, name: "game", points: 0 });
      if (s.games[gameWon] === 2) {
        const bonus = s.games[1 - gameWon] === 0 ? 700 : 500;
        s.above[gameWon] += bonus;
        parts.push({ side: gameWon, name: "rubber", points: bonus });
        s.rubber_over = true;
      }
    }
    const banked = (s.history_below ?? []).reduce((t, b) => [t[0] + b[0], t[1] + b[1]], [0, 0]);
    s.totals = [0, 1].map((t) => s.above[t] + s.below[t] + banked[t]);
    const hand = [0, 0];
    for (const p of parts) hand[p.side] += p.points;
    s.history = [...s.history, { hand: s.hand_no, contract: s.contract, declarer: s.declarer, taken, need, parts, scores: hand }];
    s.events.push({ type: "hand", made: taken >= need, taken, need, totals: s.totals, scores: hand });
    s.phase = s.rubber_over && s.totals[0] !== s.totals[1] ? "done" : s.rubber_over ? "done" : "between";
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
    if (actorOf(s) !== seat) throw rule("It isn't your turn.");
    if (s.phase === "auction") {
      const t = action.type;
      if (t === "bid") {
        const b = { level: Number(action.level), denom: String(action.denom) };
        if (!(b.level >= 1 && b.level <= 7) || !DENOMS.includes(b.denom)) throw rule("Bid 1 to 7 in a suit or no trumps.");
        const prev = lastBid(s);
        if (prev && bidRank(b) <= bidRank(prev)) throw rule("Bid higher than the last bid.");
        s.calls.push({ type: "bid", seat, ...b });
      } else if (t === "double") {
        if (!canDouble(s, seat)) throw rule("You can double only an opponent's bid, once.");
        s.calls.push({ type: "double", seat });
      } else if (t === "redouble") {
        if (!canRedouble(s, seat)) throw rule("You can redouble only your side's doubled bid.");
        s.calls.push({ type: "redouble", seat });
      } else if (t === "pass") s.calls.push({ type: "pass", seat });
      else throw rule("Bid, pass, double or redouble.");
      s.events.push({ type: "call", seat, call: s.calls.at(-1) });
      const b = lastBid(s);
      const tail = s.calls.slice(-3);
      if (!b && s.calls.length === 4 && s.calls.every((c) => c.type === "pass")) {
        s.events.push({ type: "passed_out" });
        s.history = [...s.history, { hand: s.hand_no, passed_out: true, scores: [0, 0] }];
        s.phase = "between";
        s.turn = -1;
        return s;
      }
      if (b && tail.length === 3 && tail.every((c) => c.type === "pass") && s.calls.length >= 4) {
        const team = teamOf(b.seat);
        const declarer = s.calls.find((c) => c.type === "bid" && c.denom === b.denom && teamOf(c.seat) === team).seat;
        s.contract = { level: b.level, denom: b.denom, dbl: doubled(s) };
        s.declarer = declarer;
        s.dummy = (declarer + 2) % 4;
        s.trump = b.denom === "N" ? null : b.denom;
        s.phase = "play";
        s.turn = (declarer + 1) % 4;
        s.events.push({ type: "contract", contract: s.contract, declarer });
        return s;
      }
      s.turn = (seat + 1) % 4;
      return s;
    }
    if (s.phase !== "play" || action.type !== "play") throw rule("Play a card.");
    const handSeat = s.turn;
    const done = playCard(s, handSeat, action.card, { legal, winner, done: scoreHand });
    // The dummy goes face up after the opening lead.
    if (!done.exposed && done.trick_no === 0 && done.trick.length >= 1) done.exposed = true;
    return done;
  };

  // ---- The server's play: a plain bidding system and careful card play ----
  const hcp = (hand) => hand.reduce((t, c) => t + ({ A: 4, K: 3, Q: 2, J: 1 }[c[0]] ?? 0), 0);
  const longest = (hand) => [..."SHDC"].map((x) => ({ x, n: hand.filter((c) => c[1] === x).length })).sort((a, b) => b.n - a.n || "SHDC".indexOf(a.x) - "SHDC".indexOf(b.x))[0];
  const autoAction = (s, seat) => {
    if (s.phase === "between") return { type: "next" };
    if (s.phase === "auction") {
      const hand = s.hands[seat];
      const pts = hcp(hand);
      const prev = lastBid(s);
      const partner = s.calls.find((c) => c.type === "bid" && c.seat === (seat + 2) % 4);
      const lens = [..."SHDC"].map((x) => hand.filter((c) => c[1] === x).length);
      const balanced = lens.every((n) => n >= 2) && lens.filter((n) => n === 2).length <= 1;
      let want = null;
      if (!prev) {
        if (pts >= 15 && pts <= 17 && balanced) want = { level: 1, denom: "N" };
        else if (pts >= 12) want = { level: 1, denom: longest(hand).x };
      } else if (partner && teamOf(prev.seat) === teamOf(seat)) {
        // Partner opened: raise with support, or go towards game with the points.
        const fit = partner.denom !== "N" && hand.filter((c) => c[1] === partner.denom).length >= 3;
        const total = pts + (partner.denom === "N" ? 16 : 13);
        const target = total >= 25 ? (partner.denom === "N" ? 3 : partner.denom === "H" || partner.denom === "S" ? 4 : 5) : total >= 22 ? prev.level + 1 : null;
        if (target && fit) want = { level: Math.max(target, prev.level + (DENOMS.indexOf(partner.denom) > DENOMS.indexOf(prev.denom) ? 0 : 1)), denom: partner.denom };
        else if (target && pts >= 10) want = { level: Math.min(3, prev.level + 1), denom: "N" };
      } else if (prev && pts >= 13 && prev.level <= 2) {
        const l = longest(hand);
        if (l.n >= 5) want = { level: DENOMS.indexOf(l.x) > DENOMS.indexOf(prev.denom) ? prev.level : prev.level + 1, denom: l.x };
      }
      if (want && (!prev || bidRank(want) > bidRank(prev)) && want.level <= 7) return { type: "bid", ...want };
      return { type: "pass" };
    }
    const handSeat = s.turn;
    const options = legal(s, handSeat);
    const val = (c) => bValue(c) + (c[1] === s.trump ? 13 : 0);
    if (s.trick.length) {
      const best = winner(s);
      if (teamOf(best.seat) === teamOf(handSeat)) return { type: "play", card: [...options].sort((a, b) => val(a) - val(b))[0] };
      const wins = options.filter((c) => trickWinner([...s.trick, { seat: handSeat, card: c }], s.trump, undefined, bValue).seat === handSeat);
      if (wins.length) return { type: "play", card: wins.sort((a, b) => val(a) - val(b))[0] };
      return { type: "play", card: [...options].sort((a, b) => val(a) - val(b))[0] };
    }
    return { type: "play", card: [...options].sort((a, b) => val(b) - val(a))[0] };
  };
  const parse = (body) => {
    const type = String(body.type ?? "");
    if (type === "pass" || type === "double" || type === "redouble") return { type };
    if (type === "bid") return { type, level: Number(body.level), denom: String(body.denom ?? "") };
    if (type === "play") return { type, card: String(body.card ?? "") };
    throw rule("Bid, pass, double, redouble or play.");
  };
  const publicOf = (s) =>
    s && {
      ...basePublic(s),
      calls: s.calls,
      contract: s.contract,
      declarer: s.declarer,
      dummy: s.dummy,
      dummy_hand: s.exposed && s.dummy != null ? s.hands[s.dummy] : null,
      games: s.games,
      below: s.below,
      above: s.above,
      vulnerable: [vulnerable(s, 0), vulnerable(s, 1)],
      // Whose move it is (the declarer for the dummy), and whose hand the card comes from.
      turn: actorOf(s),
      hand_turn: s.turn,
    };
  const seatView = (s, seat, { out } = {}) => {
    const mine = actorOf(s) === seat && !out;
    const prev = lastBid(s);
    return {
      hand: s.hands[seat] ?? [],
      can_call: mine && s.phase === "auction",
      min_bid: mine && s.phase === "auction" ? (prev ? bidRank(prev) + 1 : 0) : null,
      can_double: mine && s.phase === "auction" && canDouble(s, seat),
      can_redouble: mine && s.phase === "auction" && canRedouble(s, seat),
      playing_dummy: mine && s.phase === "play" && s.turn === s.dummy,
      playable: mine && s.phase === "play" ? legal(s, s.turn) : [],
    };
  };
  const scores = (s) => [0, 1, 2, 3].map((p) => s.totals[teamOf(p)]);
  return { VARIANTS, newGame, act, autoAction, parse, publicOf, seatView, scores, actorOf, legal, bidRank, endsTurn: () => true };
})();

// =====================================================================
// Sheepshead: four players, 32 cards (7 to ace). Trumps, high to low: the
// queens (clubs, spades, hearts, diamonds), the jacks (same order), then the
// diamonds A 10 K 9 8 7; the other suits ("fail") rank A 10 K 9 8 7. Card
// points: ace 11, 10 10, king 4, queen 3, jack 2 (120 in all). Seven cards
// each, four in the blind. From the dealer's left, each may pick (take the
// blind and bury four), go alone, or pass; if all pass the hand is thrown in.
// The picker calls a fail ace they don't hold (holding a card of its suit),
// or a 10 when they hold all three aces; its holder is the secret partner.
// Follow suit (trumps are one suit). Until the called suit is first led the
// picker must keep a card of it and the partner the called card; when it is
// led they must play them. The makers (picker and partner, buried cards
// counting) need 61: winning, each defender pays each maker 1 (2 if the
// defenders took under 30, 3 if no trick); losing, each maker pays each
// defender 2 (4 under 31, 6 with no trick). Four scored hands (two on quick
// tables); the highest total wins.
// =====================================================================
const sheepshead = (() => {
  const VARIANTS = { standard: { name: "4 hands", hands: 4 }, quick: { name: "2 hands", hands: 2 } };
  const TRUMP_ORDER = ["QC", "QS", "QH", "QD", "JC", "JS", "JH", "JD", "AD", "TD", "KD", "9D", "8D", "7D"];
  const isTrump = (c) => TRUMP_ORDER.includes(c);
  const suitOf = (c) => (isTrump(c) ? "T" : c[1]);
  const FAIL_ORDER = "789KTA";
  const value = (c) => (isTrump(c) ? 100 - TRUMP_ORDER.indexOf(c) : FAIL_ORDER.indexOf(c[0]));
  const POINTS = { A: 11, T: 10, K: 4, Q: 3, J: 2 };
  const points = (cards) => cards.reduce((t, c) => t + (POINTS[c[0]] ?? 0), 0);
  const sortS = (hand) => [...hand].sort((a, b) => (suitOf(a) === "T" ? -1 : 0) - (suitOf(b) === "T" ? -1 : 0) || "CSH".indexOf(a[1]) - "CSH".indexOf(b[1]) || value(b) - value(a));
  const deal = (s, dealer) => {
    const d = shuffle([..."SHDC"].flatMap((x) => [..."789TJQKA"].map((r) => r + x)));
    const hands = [[], [], [], []];
    for (let i = 0; i < 28; i += 1) hands[(dealer + 1 + i) % 4].push(d.pop());
    return { ...s, dealer, hands: hands.map(sortS), blind: d, buried: [], phase: "pick", turn: (dealer + 1) % 4, picks: 0, picker: null, alone: false, called: null, partner: null, revealed: false, called_led: false, trick: [], last_trick: null, tricks: [0, 0, 0, 0], won_cards: [[], [], [], []], trick_no: 0, events: [...(s.events ?? []), { type: "deal", hand: s.scored + 1, dealer }] };
  };
  const newGame = ({ seats = 4, dealer = 0, variant = "standard" } = {}) => {
    if (seats !== 4) throw rule("Sheepshead is for four players.");
    const v = VARIANTS[variant] ? variant : "standard";
    return deal({ seats: 4, variant: v, hands_total: VARIANTS[v].hands, scored: 0, hand_no: 1, totals: [0, 0, 0, 0], history: [], events: [] }, dealer);
  };
  /** The fail cards the picker could call: aces of a suit they hold (but not the ace), else 10s when holding all three aces. */
  const callable = (s) => {
    const mine = [...s.hands[s.picker], ...s.buried];
    const hand = s.hands[s.picker];
    const aces = "CSH".split("").filter((x) => !mine.includes(`A${x}`) && hand.some((c) => !isTrump(c) && c[1] === x)).map((x) => `A${x}`);
    if (aces.length) return aces;
    if ("CSH".split("").every((x) => mine.includes(`A${x}`))) return "CSH".split("").filter((x) => !mine.includes(`T${x}`) && hand.some((c) => !isTrump(c) && c[1] === x)).map((x) => `T${x}`);
    return [];
  };
  const legal = (s, seat) => {
    const hand = s.hands[seat];
    const calledSuit = s.called?.[1];
    const restrict = s.called && !s.called_led;
    const isPicker = seat === s.picker;
    const isPartner = hand.includes(s.called ?? "--");
    let options;
    if (!s.trick.length) {
      options = [...hand];
      if (restrict && isPartner) {
        // The partner leads the called suit only with the called card.
        options = options.filter((c) => !(suitOf(c) === calledSuit && c !== s.called));
      }
    } else {
      const led = suitOf(s.trick[0].card);
      const same = hand.filter((c) => suitOf(c) === led);
      if (same.length) {
        options = same;
        if (restrict && led === calledSuit) {
          if (isPartner) options = [s.called];
        }
      } else options = [...hand];
    }
    if (restrict && options.length > 1) {
      // The called card and the picker's last card of the called suit stay home while another suit is led.
      const led = s.trick.length ? suitOf(s.trick[0].card) : null;
      if (isPartner && led !== calledSuit) options = options.filter((c) => c !== s.called);
      const ofCalled = hand.filter((c) => suitOf(c) === calledSuit);
      if (isPicker && led !== calledSuit && ofCalled.length === 1) options = options.filter((c) => c !== ofCalled[0]);
      if (!options.length) options = [...hand];
    }
    return options;
  };
  const winner = (s) => trickWinner(s.trick, "T", suitOf, value);
  const endHand = (s) => {
    const makers = [s.picker, ...(s.partner != null ? [s.partner] : [])];
    const defenders = [0, 1, 2, 3].filter((p) => !makers.includes(p));
    const makerPts = points([...makers.flatMap((p) => s.won_cards[p]), ...s.buried]);
    const defPts = 120 - makerPts;
    const makerTricks = makers.reduce((t, p) => t + s.tricks[p], 0);
    const defTricks = defenders.reduce((t, p) => t + s.tricks[p], 0);
    let unit;
    if (makerPts >= 61) unit = defTricks === 0 ? 3 : defPts < 30 ? 2 : 1;
    else unit = -(makerTricks === 0 ? 6 : makerPts <= 30 ? 4 : 2);
    const add = [0, 0, 0, 0];
    for (const m of makers) for (const d of defenders) {
      add[m] += unit;
      add[d] -= unit;
    }
    s.totals = s.totals.map((t, i) => t + add[i]);
    s.scored += 1;
    s.history = [...s.history, { hand: s.scored, picker: s.picker, partner: s.partner, called: s.called, alone: s.alone, maker_points: makerPts, scores: add }];
    s.events.push({ type: "hand", scores: add, totals: s.totals, maker_points: makerPts, partner: s.partner });
    s.phase = s.scored >= s.hands_total ? "done" : "between";
    s.turn = -1;
    return s;
  };
  const act = (state, seat, action) => {
    const s = structuredClone(state);
    s.events = [];
    if (action.type === "next") {
      if (s.phase !== "between") throw rule("The hand isn't over.");
      return deal({ ...s, hand_no: s.scored + 1 }, (s.dealer + 1) % 4);
    }
    if (s.turn !== seat) throw rule("It isn't your turn.");
    if (s.phase === "pick") {
      if (action.type === "pass") {
        s.picks += 1;
        s.events.push({ type: "pass", seat });
        if (s.picks === 4) {
          // Everyone passed: thrown in, the deal moves on (not a scored hand).
          s.events.push({ type: "thrown_in" });
          s.phase = "between";
          s.turn = -1;
          return s;
        }
        s.turn = (seat + 1) % 4;
        return s;
      }
      if (action.type !== "pick" && action.type !== "alone") throw rule("Pick, go alone, or pass.");
      s.picker = seat;
      s.alone = action.type === "alone";
      s.hands[seat] = sortS([...s.hands[seat], ...s.blind]);
      s.blind = [];
      s.phase = "bury";
      s.events.push({ type: "pick", seat, alone: s.alone });
      return s;
    }
    if (s.phase === "bury") {
      const cards = action.cards ?? [];
      const left = take(s.hands[seat], cards);
      if (action.type !== "bury" || cards.length !== 4 || !left) throw rule("Bury four cards.");
      s.hands[seat] = left;
      s.buried = cards;
      if (s.alone || !callable(s).length) {
        s.alone = true;
        s.phase = "play";
        s.turn = (s.dealer + 1) % 4;
        return s;
      }
      s.phase = "call";
      return s;
    }
    if (s.phase === "call") {
      if (action.type !== "call" || !callable(s).includes(action.card)) throw rule(`Call one of: ${callable(s).join(", ")}.`);
      s.called = action.card;
      s.partner = s.hands.findIndex((h) => h.includes(action.card));
      s.events.push({ type: "call", seat, card: action.card });
      s.phase = "play";
      s.turn = (s.dealer + 1) % 4;
      return s;
    }
    if (s.phase !== "play" || action.type !== "play") throw rule("Play a card.");
    const card = action.card;
    const ledCalled = !s.trick.length && s.called && suitOf(card) === s.called[1];
    playCard(s, seat, card, { legal, winner, done: endHand });
    if (card === s.called) s.revealed = true;
    if (ledCalled) s.called_led = true;
    return s;
  };
  const autoAction = (s, seat) => {
    if (s.phase === "between") return { type: "next" };
    const hand = s.hands[seat];
    if (s.phase === "pick") {
      const strength = hand.filter(isTrump).reduce((t, c) => t + 1 + value(c) / 100, 0);
      return strength >= 4.3 || (seat === s.dealer && strength >= 3.5) ? { type: "pick" } : { type: "pass" };
    }
    if (s.phase === "bury") {
      // Bury points from the fail suits, keeping one card of a suit to call.
      const fail = [...hand].filter((c) => !isTrump(c)).sort((a, b) => (POINTS[b[0]] ?? 0) - (POINTS[a[0]] ?? 0));
      const rest = [...hand].filter(isTrump).sort((a, b) => value(a) - value(b));
      return { type: "bury", cards: [...fail, ...rest].slice(0, 4) };
    }
    if (s.phase === "call") return { type: "call", card: callable(s)[0] };
    const options = legal(s, seat);
    const val = (c) => value(c) + (isTrump(c) ? 50 : 0);
    if (s.trick.length) {
      const wins = options.filter((c) => trickWinner([...s.trick, { seat, card: c }], "T", suitOf, value).seat === seat);
      if (wins.length) return { type: "play", card: wins.sort((a, b) => val(a) - val(b))[0] };
      return { type: "play", card: [...options].sort((a, b) => (POINTS[a[0]] ?? 0) - (POINTS[b[0]] ?? 0) || val(a) - val(b))[0] };
    }
    return { type: "play", card: [...options].sort((a, b) => val(b) - val(a))[0] };
  };
  const parse = (body) => {
    const type = String(body.type ?? "");
    if (type === "pass" || type === "pick" || type === "alone") return { type };
    if (type === "bury") return { type, cards: Array.isArray(body.cards) ? body.cards.map(String).slice(0, 4) : [] };
    if (type === "call" || type === "play") return { type, card: String(body.card ?? "") };
    throw rule("Pick, pass, bury, call or play.");
  };
  const publicOf = (s) => s && { ...basePublic(s), hand_no: s.scored + 1, hands_total: s.hands_total, picker: s.picker, alone: s.alone, called: s.called, partner: s.revealed || s.phase === "between" || s.phase === "done" ? s.partner : null, points_taken: s.won_cards.map(points) };
  const seatView = (s, seat, { out } = {}) => {
    const mine = s.turn === seat && !out;
    return {
      hand: s.hands[seat] ?? [],
      can_pick: mine && s.phase === "pick",
      can_bury: mine && s.phase === "bury",
      can_call: mine && s.phase === "call",
      call_options: mine && s.phase === "call" ? callable(s) : undefined,
      i_am_partner: s.called != null && s.partner === seat,
      buried: seat === s.picker ? s.buried : undefined,
      playable: mine && s.phase === "play" ? legal(s, seat) : [],
    };
  };
  const scores = (s) => s.totals;
  return { VARIANTS, newGame, act, autoAction, parse, publicOf, seatView, scores, legal, points, isTrump, endsTurn: () => true };
})();

// =====================================================================
// Twenty-Nine: partnerships, 32 cards (7 to ace). Rank: J 9 A 10 K Q 8 7.
// Points: jack 3, nine 2, ace and 10 1 each, the last trick 1 (29 in all).
// Four cards each, then bids from the dealer's left, 15 to 28 (a pass is
// final; if all three before the dealer pass, the dealer bids 15). The
// bidder chooses trumps in secret; four more cards each. The dealer's left
// leads; follow suit if you can. The first player who can't follow has
// trumps revealed and may then play anything; from then on the highest trump
// wins a trick. After the reveal, the side holding the king and queen of
// trumps (the royal pair) in one hand announces it when that side wins a
// trick: the bidding side's target drops by 4 (to 15 at least), the other
// side's announcement raises it by 4 (to 28 at most). Reaching the bid: +1
// game point; short: -1. First side to 6 (4 on quick tables); -6 loses.
// =====================================================================
const twentynine = (() => {
  const VARIANTS = { standard: { name: "To 6", target: 6 }, quick: { name: "To 4", target: 4 } };
  const ORDER29 = "78QKTA9J";
  const value = (c) => ORDER29.indexOf(c[0]);
  const PTS = { J: 3, 9: 2, A: 1, T: 1 };
  const points = (cards) => cards.reduce((t, c) => t + (PTS[c[0]] ?? 0), 0);
  const sort29 = bySuitThen(value);
  const deal = (s, dealer) => {
    const d = shuffle([..."SHDC"].flatMap((x) => [..."789TJQKA"].map((r) => r + x)));
    const hands = [[], [], [], []];
    for (let i = 0; i < 16; i += 1) hands[(dealer + 1 + i) % 4].push(d.pop());
    const hand_no = (s.hand_no ?? 0) + 1;
    return { ...s, hand_no, dealer, hands: hands.map(sort29), rest: d, phase: "bid", turn: (dealer + 1) % 4, bid: null, bidder: null, passed: [false, false, false, false], trump: null, revealed: false, pair: null, target_bid: null, trick: [], last_trick: null, tricks: [0, 0, 0, 0], won_cards: [[], [], [], []], trick_no: 0, events: [...(s.events ?? []), { type: "deal", hand: hand_no, dealer }] };
  };
  const newGame = ({ seats = 4, dealer = 0, variant = "standard" } = {}) => {
    if (seats !== 4) throw rule("Twenty-Nine is for four players.");
    const v = VARIANTS[variant] ? variant : "standard";
    return deal({ seats: 4, variant: v, target: VARIANTS[v].target, totals: [0, 0], history: [], events: [] }, dealer);
  };
  const nextBidder = (s, seat) => {
    for (let k = 1; k <= 4; k += 1) {
      const p = (seat + k) % 4;
      if (!s.passed[p]) return p;
    }
    return seat;
  };
  const legal = (s, seat) => following(s.hands[seat], s.trick);
  const winner = (s) => trickWinner(s.trick, s.revealed ? s.trump : null, undefined, value);
  const endHand = (s) => {
    const team = teamOf(s.bidder);
    const pts = [0, 1].map((t) => points([...s.won_cards[t], ...s.won_cards[t + 2]]));
    pts[teamOf(s.last_trick.winner)] += 1;
    const made = pts[team] >= s.target_bid;
    const add = [0, 0];
    add[team] = made ? 1 : -1;
    s.totals = s.totals.map((t, i) => t + add[i]);
    s.history = [...s.history, { hand: s.hand_no, bidder: s.bidder, bid: s.bid, target: s.target_bid, trump: s.trump, points: pts, pair: s.pair, scores: add }];
    s.events.push({ type: "hand", made, points: pts, scores: add, totals: s.totals });
    s.phase = s.totals.some((t) => t >= s.target || t <= -6) ? "done" : "between";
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
      if (action.type === "pass") {
        s.passed[seat] = true;
        s.events.push({ type: "pass", seat });
        const left = [0, 1, 2, 3].filter((p) => !s.passed[p]);
        if (left.length === 1 && (s.bid != null || left[0] === s.dealer)) {
          if (s.bid == null) {
            s.bid = 15;
            s.bidder = s.dealer;
            s.events.push({ type: "forced", seat: s.dealer });
          }
          s.phase = "trump";
          s.turn = s.bidder;
          return s;
        }
        s.turn = nextBidder(s, seat);
        return s;
      }
      const bid = Number(action.bid);
      if (action.type !== "bid" || !Number.isInteger(bid) || bid < Math.max(15, (s.bid ?? 14) + 1) || bid > 28) throw rule(`Bid ${Math.max(15, (s.bid ?? 14) + 1)} to 28, or pass.`);
      s.bid = bid;
      s.bidder = seat;
      s.events.push({ type: "bid", seat, bid });
      if (bid === 28 || nextBidder(s, seat) === seat) {
        s.phase = "trump";
        s.turn = seat;
        return s;
      }
      s.turn = nextBidder(s, seat);
      return s;
    }
    if (s.phase === "trump") {
      if (action.type !== "trump" || !SUITS.includes(action.suit)) throw rule("Choose trumps (kept secret).");
      s.trump = action.suit;
      s.target_bid = s.bid;
      // Four more cards each.
      for (let i = 0; i < 16; i += 1) s.hands[(s.dealer + 1 + i) % 4].push(s.rest.pop());
      s.hands = s.hands.map(sort29);
      s.events.push({ type: "trump_chosen", seat });
      s.phase = "play";
      s.turn = (s.dealer + 1) % 4;
      return s;
    }
    if (s.phase !== "play" || action.type !== "play") throw rule("Play a card.");
    // Can't follow: trumps are revealed before the card goes down.
    if (s.trick.length && !s.revealed && !s.hands[seat].some((c) => c[1] === s.trick[0].card[1])) {
      s.revealed = true;
      s.events.push({ type: "reveal", seat, suit: s.trump });
    }
    const before = s.trick_no;
    playCard(s, seat, action.card, { legal, winner, done: endHand });
    // The royal pair: announced (automatically) when its holder's side wins a trick after the reveal.
    if (s.revealed && !s.pair && s.trick_no > before) {
      const holder = [0, 1, 2, 3].find((p) => s.hands[p].includes(`K${s.trump}`) && s.hands[p].includes(`Q${s.trump}`));
      const won = s.last_trick?.winner;
      if (holder != null && won != null && teamOf(holder) === teamOf(won) && s.phase === "play") {
        const ours = teamOf(holder) === teamOf(s.bidder);
        s.pair = { seat: holder, side: teamOf(holder) };
        s.target_bid = ours ? Math.max(15, s.target_bid - 4) : Math.min(28, s.target_bid + 4);
        s.events.push({ type: "pair", seat: holder, target: s.target_bid });
      }
    }
    return s;
  };
  const autoAction = (s, seat) => {
    if (s.phase === "between") return { type: "next" };
    const hand = s.hands[seat];
    if (s.phase === "bid") {
      const est = 13 + points(hand) * 1.5 + hand.filter((c) => c[0] === "J").length * 2;
      const min = Math.max(15, (s.bid ?? 14) + 1);
      if (min <= Math.min(28, Math.floor(est)) && (s.bidder == null || teamOf(s.bidder) !== teamOf(seat))) return { type: "bid", bid: min };
      return { type: "pass" };
    }
    if (s.phase === "trump") {
      const by = [...SUITS].map((x) => ({ x, v: hand.filter((c) => c[1] === x).reduce((t, c) => t + 1 + value(c) / 8, 0) }));
      return { type: "trump", suit: by.sort((a, b) => b.v - a.v)[0].x };
    }
    const options = legal(s, seat);
    const trumpOn = s.revealed || (seat === s.bidder);
    const val = (c) => value(c) + (trumpOn && c[1] === s.trump ? 10 : 0);
    if (s.trick.length) {
      const best = winner(s);
      if (teamOf(best.seat) === teamOf(seat)) return { type: "play", card: [...options].sort((a, b) => points([b]) - points([a]) || val(a) - val(b))[0] };
      const wins = options.filter((c) => trickWinner([...s.trick, { seat, card: c }], s.revealed || !hand.some((x) => x[1] === s.trick[0].card[1]) ? s.trump : null, undefined, value).seat === seat);
      if (wins.length) return { type: "play", card: wins.sort((a, b) => val(a) - val(b))[0] };
      return { type: "play", card: [...options].sort((a, b) => points([a]) - points([b]) || val(a) - val(b))[0] };
    }
    return { type: "play", card: [...options].sort((a, b) => val(b) - val(a))[0] };
  };
  const parse = (body) => {
    const type = String(body.type ?? "");
    if (type === "pass") return { type };
    if (type === "bid") return { type, bid: Number(body.bid) };
    if (type === "trump") return { type, suit: String(body.suit ?? "") };
    if (type === "play") return { type, card: String(body.card ?? "") };
    throw rule("Bid, pass, choose trumps or play.");
  };
  const publicOf = (s) => s && { ...basePublic(s), trump: s.revealed || s.phase === "between" || s.phase === "done" ? s.trump : null, revealed: s.revealed, bid: s.bid, bidder: s.bidder, target_bid: s.target_bid, passed: s.passed, pair: s.pair, points_taken: [0, 1].map((t) => points([...s.won_cards[t], ...s.won_cards[t + 2]])) };
  const seatView = (s, seat, { out } = {}) => {
    const mine = s.turn === seat && !out;
    return { hand: s.hands[seat] ?? [], can_bid: mine && s.phase === "bid", min_bid: mine && s.phase === "bid" ? Math.max(15, (s.bid ?? 14) + 1) : null, can_trump: mine && s.phase === "trump", my_trump: seat === s.bidder ? s.trump : undefined, playable: mine && s.phase === "play" ? legal(s, seat) : [] };
  };
  const scores = (s) => [0, 1, 2, 3].map((p) => s.totals[teamOf(p)]);
  return { VARIANTS, newGame, act, autoAction, parse, publicOf, seatView, scores, legal, points, endsTurn: () => true };
})();

module.exports = { pinochle, ddpinochle, bridge, sheepshead, twentynine, meldOf, pinLegal };
