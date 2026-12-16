const random = require("../../../core/random");

// Hand & Foot, four players in two partnerships (seats 0 and 2 against 1 and
// 3), five 52-card decks and ten jokers (270 cards), over four rounds.
//
// Cards: jokers (50) and 2s (20) are wild; aces 20, kings to 8s 10, 7s to 4s
// 5, black 3s 5. Red 3s are laid out at once and replaced: +100 each for a
// side that has melded by the end of the round, -100 for one that hasn't.
// Black 3s never meld; they are discarded to block the pile.
//
// - Deal: 11 cards to each player's hand and 13 to their foot, set aside
//   unseen. One card turned up starts the discard pile (a red 3 or a wild
//   card goes back into the stock, shuffled, and another is turned).
// - A turn: draw two cards from the stock, or take the top seven cards of the
//   discard pile; then meld; then discard one card (unless going out).
// - Melds: 3 to 7 cards of one rank with at least twice as many natural
//   cards as wild ones (one wild card in 3 to 5, two in 6 or 7), or 3 to 7
//   wild cards only. A side may not have two unfinished melds of one rank.
//   Seven cards make a book, closed to more cards: clean (no wild cards) 500,
//   dirty 300, wild (all wild) 1500.
// - First meld each round: the cards melded that turn count at least 50, 90,
//   120, 150 in rounds 1 to 4 (150 in a tie-break round).
// - Taking the pile: meld its top card at once with two natural cards of its
//   rank from the hand; a wild card on top needs two of the same (two 2s, or
//   two jokers) and the three are melded together. A black 3 on top blocks.
//   For a first meld only the top card and cards from the hand count.
// - The foot: meld the last card of your hand and you pick up your foot at
//   once and play on; discard it and you pick up your foot at the start of
//   your next turn.
// - Going out: the side needs at least 2 clean, 2 dirty and 1 wild book, and
//   both partners must be playing from their foot. Meld every card, or all
//   but one and discard it (+100). In the foot, until the side can go out,
//   keep at least two cards after melding.
// - Stock empty: play goes on while each player takes the pile; when a
//   player can't or won't, the round ends.
// - Scoring each round: books, red 3s and going out, plus every melded card's
//   value, less the cards left in hand and foot. After four rounds the higher
//   total wins; level totals play another round.
const RANKS = "A23456789TJQK";
const JOKER = "JK";
const WILD = "W";
const HAND = 11;
const FOOT = 13;
const BOOK = 7;
const PILE_TAKE = 7;
const BONUS = { clean: 500, dirty: 300, wild: 1500, red3: 100, out: 100 };
const NEED = { clean: 2, dirty: 2, wild: 1 };
const MINIMUMS = [50, 90, 120, 150];
const VARIANTS = { standard: { name: "4 rounds", rounds: 4 }, quick: { name: "2 rounds", rounds: 2 } };

const rule = (message) => Object.assign(new Error(message), { rule: true });
const isWild = (c) => c === JOKER || c[0] === "2";
const isRed3 = (c) => c === "3H" || c === "3D";
const isBlack3 = (c) => c === "3S" || c === "3C";
const isCard = (c) => c === JOKER || (typeof c === "string" && c.length === 2 && RANKS.includes(c[0]) && "SHDC".includes(c[1]));
const valueOf = (c) => {
  if (c === JOKER) return 50;
  if (c[0] === "2" || c[0] === "A") return 20;
  if ("89TJQK".includes(c[0])) return 10;
  return 5;
};
const sum = (cards) => cards.reduce((s, c) => s + valueOf(c), 0);
const teamOf = (seat) => seat % 2;
const partnerOf = (seat) => (seat + 2) % 4;
const ORDER = "JK2AKQJT9876543";
const sortHand = (hand) => [...hand].sort((a, b) => ORDER.indexOf(a === JOKER ? "JK" : a[0]) - ORDER.indexOf(b === JOKER ? "JK" : b[0]) || (a === JOKER ? 0 : "SHCD".indexOf(a[1])) - (b === JOKER ? 0 : "SHCD".indexOf(b[1])));
const shuffle = (cards) => {
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const k = random.integer(0, i);
    [cards[i], cards[k]] = [cards[k], cards[i]];
  }
  return cards;
};
const newDeck = () => {
  const cards = [];
  for (let d = 0; d < 5; d += 1) {
    for (const s of "SHDC") for (const r of RANKS) cards.push(r + s);
    cards.push(JOKER, JOKER);
  }
  return shuffle(cards);
};
const take = (hand, cards) => {
  const left = [...hand];
  for (const c of cards) {
    const i = left.indexOf(c);
    if (i < 0) return null;
    left.splice(i, 1);
  }
  return left;
};

/** A meld's kind and whether it is valid: { rank, book, kind } or { error }. */
const meldInfo = (rank, cards) => {
  if (cards.length > BOOK) return { error: "A meld holds seven cards at most." };
  if (rank === WILD) {
    if (!cards.every(isWild)) return { error: "A wild meld holds only wild cards." };
  } else {
    const naturals = cards.filter((c) => !isWild(c));
    if (naturals.some((c) => c[0] !== rank)) return { error: "A meld is one rank (with wild cards)." };
    if (rank === "3") return { error: "3s can't be melded." };
    const wilds = cards.length - naturals.length;
    if (naturals.length < 2 * wilds) return { error: "A meld needs at least twice as many natural cards as wild ones." };
  }
  const book = cards.length === BOOK;
  const kind = rank === WILD ? "wild" : cards.some(isWild) ? "dirty" : "clean";
  return { rank, book, kind };
};

const booksOf = (s, team) => {
  const count = { clean: 0, dirty: 0, wild: 0 };
  for (const m of s.melds[team]) if (m.cards.length === BOOK) count[meldInfo(m.rank, m.cards).kind] += 1;
  return count;
};
const booksDone = (s, team) => {
  const b = booksOf(s, team);
  return b.clean >= NEED.clean && b.dirty >= NEED.dirty && b.wild >= NEED.wild;
};
/** Whether the side may go out now: the books, and both partners in their foot. */
const canGoOut = (s, team, melds = s.melds[team]) => {
  const t = { ...s, melds: team === 0 ? [melds, s.melds[1]] : [s.melds[0], melds] };
  return booksDone(t, team) && s.feet[team] === null && s.feet[team + 2] === null;
};

const drawCard = (s, seat) => {
  for (;;) {
    if (!s.stock.length) return null;
    const c = s.stock.pop();
    if (!isRed3(c)) return c;
    s.red3[teamOf(seat)].push(c);
    s.events.push({ type: "red3", seat });
  }
};

const minimumOf = (s) => MINIMUMS[Math.min(s.round, 4) - 1];

const deal = (s, dealer) => {
  const deck = newDeck();
  const hands = [[], [], [], []];
  const feet = [[], [], [], []];
  for (let k = 0; k < HAND * 4; k += 1) hands[(dealer + 1 + k) % 4].push(deck.pop());
  for (let k = 0; k < FOOT * 4; k += 1) feet[(dealer + 1 + k) % 4].push(deck.pop());
  const next = {
    ...s,
    round: (s.round ?? 0) + 1,
    dealer,
    stock: deck,
    hands,
    feet,
    foot_due: [false, false, false, false],
    discard: [],
    melds: [[], []],
    red3: [[], []],
    opened: [false, false],
    phase: "draw",
    turn: (dealer + 1) % 4,
    events: [...(s.events ?? []), { type: "deal", round: (s.round ?? 0) + 1, dealer }],
  };
  // Red 3s dealt (in hand or foot) are laid out and replaced.
  for (let seat = 0; seat < 4; seat += 1) {
    for (const key of ["hands", "feet"]) {
      for (;;) {
        const red = next[key][seat].filter(isRed3);
        if (!red.length) break;
        next[key][seat] = next[key][seat].filter((c) => !isRed3(c));
        next.red3[teamOf(seat)].push(...red);
        for (let i = 0; i < red.length; i += 1) next[key][seat].push(next.stock.pop());
      }
    }
    next.hands[seat] = sortHand(next.hands[seat]);
  }
  // The up-card: a red 3 or a wild card goes back into the stock.
  for (;;) {
    const c = next.stock.pop();
    if (!isRed3(c) && !isWild(c)) {
      next.discard.push(c);
      break;
    }
    next.stock.unshift(c);
    shuffle(next.stock);
  }
  return next;
};

const newGame = ({ seats = 4, dealer = 0, variant = "standard" } = {}) => {
  if (seats !== 4) throw rule("Hand & Foot is for four players.");
  const v = VARIANTS[variant] ? variant : "standard";
  return deal({ seats: 4, variant: v, rounds: VARIANTS[v].rounds, totals: [0, 0], history: [], events: [] }, dealer);
};

/**
 * Applies meld groups for `seat` to a copy of their side's melds: { cards }
 * (onto the side's unfinished meld of the cards' rank, else a new one; all
 * wild cards make a wild meld) or { rank, cards } (onto that rank's
 * unfinished meld: "W" for the wild one). Returns { melds, value }.
 */
const applyGroups = (s, seat, groups) => {
  const melds = structuredClone(s.melds[teamOf(seat)]);
  let value = 0;
  for (const g of groups) {
    const cards = g.cards ?? [];
    if (!cards.length) throw rule("Choose cards to meld.");
    const naturals = cards.filter((c) => !isWild(c));
    const rank = g.rank ?? (naturals.length ? naturals[0][0] : WILD);
    if (rank !== WILD && !RANKS.includes(rank)) throw rule("Choose a meld.");
    const open = melds.find((m) => m.rank === rank && m.cards.length < BOOK);
    const all = [...(open?.cards ?? []), ...cards];
    if (!open && all.length < 3) throw rule(rank === WILD && g.rank ? "Your side has no unfinished wild meld." : "A new meld needs at least three cards.");
    const info = meldInfo(rank, all);
    if (info.error) throw rule(info.error);
    if (open) open.cards = all;
    else melds.push({ rank, cards: all });
    value += sum(cards);
  }
  return { melds, value };
};
const applyGroupsSafe = (s, seat, groups) => {
  try {
    return applyGroups(s, seat, groups);
  } catch {
    return null;
  }
};

const endRound = (s, outSeat) => {
  const scores = [0, 1].map((team) => {
    const b = booksOf(s, team);
    const melded = sum(s.melds[team].flatMap((m) => m.cards));
    const red = s.red3[team].length * BONUS.red3 * (s.melds[team].length ? 1 : -1);
    const left = sum([...s.hands[team], ...s.hands[team + 2], ...(s.feet[team] ?? []), ...(s.feet[team + 2] ?? [])]);
    const out = outSeat != null && teamOf(outSeat) === team ? BONUS.out : 0;
    return b.clean * BONUS.clean + b.dirty * BONUS.dirty + b.wild * BONUS.wild + red + out + melded - left;
  });
  s.totals = s.totals.map((t, team) => t + scores[team]);
  s.history = [...s.history, { round: s.round, out: outSeat, scores, books: [booksOf(s, 0), booksOf(s, 1)] }];
  s.events.push({ type: "hand", out: outSeat, scores, totals: s.totals });
  s.reveal = s.hands.map((h, seat) => [...h, ...(s.feet[seat] ?? [])]);
  s.phase = s.round >= s.rounds && s.totals[0] !== s.totals[1] ? "done" : "between";
  s.turn = -1;
  return s;
};

/** Whether `seat` could take the pile now: the cards that would go with the top card, or null. */
const pickupBase = (s, seat) => {
  const top = s.discard.at(-1);
  if (!top || isBlack3(top) || isRed3(top)) return null;
  const hand = s.hands[seat];
  if (isWild(top)) {
    const same = hand.filter((c) => (top === JOKER ? c === JOKER : c[0] === "2" && c !== JOKER));
    return same.length >= 2 ? { cards: same.slice(0, 2), rank: WILD } : null;
  }
  const naturals = hand.filter((c) => !isWild(c) && c[0] === top[0]);
  return naturals.length >= 2 ? { cards: naturals.slice(0, 2), rank: top[0] } : null;
};

/** The foot: picked up into the hand (now, or as the next turn starts). */
const takeFoot = (s, seat) => {
  s.hands[seat] = sortHand(s.feet[seat]);
  s.feet[seat] = null;
  s.foot_due[seat] = false;
  s.events.push({ type: "foot", seat });
};

const act = (state, seat, action) => {
  const s = structuredClone(state);
  s.events = [];
  if (action.type === "next") {
    if (s.phase !== "between") throw rule("The round isn't over.");
    const { reveal, ...rest } = s;
    void reveal;
    return deal(rest, (s.dealer + 1) % 4);
  }
  if (s.phase === "between" || s.phase === "done") throw rule("The round is over.");
  if (s.turn !== seat) throw rule("It isn't your turn.");
  const team = teamOf(seat);
  // A foot waiting since the last turn's discard is picked up first.
  if (s.phase === "draw" && s.foot_due[seat]) takeFoot(s, seat);

  if (action.type === "draw") {
    if (s.phase !== "draw") throw rule("You have already drawn.");
    if (!s.stock.length) throw rule("The stock is empty: take the discard pile or end the round.");
    const got = [];
    for (let i = 0; i < 2; i += 1) {
      const c = drawCard(s, seat);
      if (c != null) got.push(c);
    }
    if (!got.length) return endRound(s, null);
    s.hands[seat] = sortHand([...s.hands[seat], ...got]);
    s.phase = "play";
    s.turn_opened = state.opened[team];
    s.events.push({ type: "draw", seat, count: got.length });
    return s;
  }
  if (action.type === "end") {
    if (s.phase !== "draw" || s.stock.length) throw rule("Draw two cards.");
    s.events.push({ type: "stock_out" });
    return endRound(s, null);
  }
  if (action.type === "pickup") {
    if (s.phase !== "draw") throw rule("You have already drawn.");
    const top = s.discard.at(-1);
    if (!top) throw rule("The discard pile is empty.");
    if (isBlack3(top)) throw rule("A black 3 on top blocks the pile.");
    const groups = action.groups ?? [];
    const firstCards = groups[0]?.cards ?? [];
    const handLeft = take(s.hands[seat], groups.flatMap((g) => g.cards ?? []));
    if (!handLeft) throw rule("Those cards aren't all in your hand.");
    let rank;
    if (isWild(top)) {
      const same = firstCards.filter((c) => (top === JOKER ? c === JOKER : c[0] === "2" && c !== JOKER));
      if (same.length < 2 || firstCards.length !== same.length) throw rule(top === JOKER ? "A joker on top takes two jokers from your hand." : "A 2 on top takes two 2s from your hand.");
      rank = WILD;
    } else {
      rank = top[0];
      if (firstCards.filter((c) => !isWild(c) && c[0] === rank).length < 2) throw rule("Take the pile with two natural cards of its top card's rank.");
    }
    const all = [{ rank, cards: [top, ...firstCards] }, ...groups.slice(1)];
    const { melds, value } = applyGroups(s, seat, all);
    if (!s.opened[team] && value < minimumOf(s)) throw rule(`Your side's first meld this round must count ${minimumOf(s)} or more (the top card and cards from your hand).`);
    const taken = s.discard.splice(Math.max(0, s.discard.length - PILE_TAKE), PILE_TAKE);
    const rest = taken.slice(0, -1);
    const out = canGoOut(s, team, melds);
    const inFoot = s.feet[seat] === null;
    const left = [...handLeft, ...rest];
    if (inFoot && !out && left.length < 2) throw rule("In your foot, keep at least two cards until your side can go out.");
    s.melds[team] = melds;
    s.opened[team] = true;
    s.turn_opened = state.opened[team];
    s.hands[seat] = sortHand(left);
    s.phase = "play";
    s.events.push({ type: "pickup", seat, top, size: taken.length });
    if (!s.hands[seat].length && !inFoot) takeFoot(s, seat);
    return s;
  }
  if (action.type === "meld" || action.type === "discard") {
    if (s.phase !== "play") throw rule("Draw or take the pile first.");
    const groups = action.type === "meld" ? action.groups ?? [] : [];
    if (action.type === "meld" && !groups.length) throw rule("Choose cards to meld.");
    const discard = action.type === "discard" ? action.card : action.discard ?? null;
    const used = [...groups.flatMap((g) => g.cards ?? []), ...(discard ? [discard] : [])];
    const left = take(s.hands[seat], used);
    if (!left) throw rule("Those cards aren't all in your hand.");
    const { melds, value } = groups.length ? applyGroups(s, seat, groups) : { melds: s.melds[team], value: 0 };
    if (!s.opened[team] && groups.length && value < minimumOf(s)) throw rule(`Your side's first meld this round must count ${minimumOf(s)} or more.`);
    const inFoot = s.feet[seat] === null;
    const out = canGoOut(s, team, melds);
    if (inFoot && !out) {
      if (discard ? left.length < 1 : left.length < 2) throw rule("In your foot, keep at least two cards until your side can go out.");
    }
    if (inFoot && left.length === 0 && !out) throw rule("Your side can't go out yet.");
    s.melds[team] = melds;
    if (groups.length) {
      s.opened[team] = true;
      s.events.push({ type: "meld", seat, groups: groups.map((g) => g.cards) });
    }
    s.hands[seat] = left;
    if (discard) {
      s.discard.push(discard);
      s.events.push({ type: "discard", seat, card: discard });
    }
    if (left.length === 0) {
      if (inFoot) {
        s.events.push({ type: "out", seat });
        return endRound(s, seat);
      }
      // The hand is done: the foot now (melded away) or at the next turn (discarded away).
      if (discard) s.foot_due[seat] = true;
      else takeFoot(s, seat);
    }
    if (!discard) return s;
    s.turn = (seat + 1) % 4;
    s.phase = "draw";
    return s;
  }
  throw rule("Draw, take the pile, meld or discard.");
};

// ---- The server's play ----
const autoGroups = (s, seat, hand) => {
  const team = teamOf(seat);
  const groups = [];
  const used = [];
  const avail = () => take(hand, used);
  // Naturals onto the side's unfinished melds (up to a book).
  for (const m of s.melds[team]) {
    if (m.cards.length >= BOOK || m.rank === WILD) continue;
    const room = BOOK - m.cards.length;
    const same = avail().filter((c) => !isWild(c) && c[0] === m.rank).slice(0, room);
    if (same.length) {
      groups.push({ cards: same, rank: m.rank });
      used.push(...same);
    }
  }
  // New melds of 3 to 7 naturals.
  const byRank = new Map();
  for (const c of avail()) if (!isWild(c) && !isBlack3(c)) byRank.set(c[0], [...(byRank.get(c[0]) ?? []), c]);
  for (const [rank, cs] of byRank) {
    if (cs.length < 3 || s.melds[team].some((m) => m.rank === rank && m.cards.length < BOOK) || groups.some((g) => g.rank === rank)) continue;
    const cards = cs.slice(0, BOOK);
    groups.push({ cards, rank });
    used.push(...cards);
  }
  // Dirty books still wanted: wild cards finish natural melds of five or six (one wild is kept back per wild card the wild book still needs).
  const books = booksOf(s, team);
  if (books.dirty < NEED.dirty && books.wild >= NEED.wild) {
    for (const m of s.melds[team]) {
      if (m.rank === WILD || m.cards.length >= BOOK) continue;
      const g = groups.find((x) => x.rank === m.rank);
      const size = m.cards.length + (g?.cards.length ?? 0);
      const naturals = m.cards.filter((c) => !isWild(c)).length + (g?.cards.length ?? 0);
      const need = BOOK - size;
      const wildsNow = size - naturals;
      if (need < 1 || need > 2 || naturals < 2 * (wildsNow + need)) continue;
      const spare = avail().filter(isWild).slice(0, need);
      if (spare.length < need) continue;
      if (g) g.cards.push(...spare);
      else groups.push({ cards: spare, rank: m.rank });
      used.push(...spare);
    }
  }
  // Wild cards: onto the wild meld, or a new one of three or more.
  const wilds = avail().filter(isWild);
  const wildMeld = s.melds[team].find((m) => m.rank === WILD && m.cards.length < BOOK);
  if (wildMeld && wilds.length) {
    const cards = wilds.slice(0, BOOK - wildMeld.cards.length);
    groups.push({ cards, rank: WILD });
    used.push(...cards);
  } else if (!wildMeld && wilds.length >= 3 && booksOf(s, team).wild < NEED.wild) {
    const cards = wilds.slice(0, BOOK);
    groups.push({ cards, rank: WILD });
    used.push(...cards);
  }
  return groups;
};

const autoAction = (s, seat) => {
  if (s.phase === "between") return { type: "next" };
  const team = teamOf(seat);
  if (s.phase === "draw") {
    const t = s.foot_due[seat] ? { ...s, hands: s.hands.map((h, i) => (i === seat ? s.feet[seat] : h)), feet: s.feet.map((f, i) => (i === seat ? null : f)) } : s;
    const base = pickupBase(t, seat);
    if (base && t.discard.length) {
      const first = { cards: base.cards };
      const after = applyGroupsSafe(t, seat, [{ rank: base.rank, cards: [t.discard.at(-1), ...base.cards] }]);
      const value = sum([t.discard.at(-1), ...base.cards]);
      const inFoot = t.feet[seat] === null;
      const left = take(t.hands[seat], base.cards).length + Math.min(PILE_TAKE, t.discard.length) - 1;
      if (after && (t.opened[team] || value >= minimumOf(t)) && (!inFoot || left >= 2 || canGoOut(t, team, after.melds))) return { type: "pickup", groups: [first] };
    }
    return s.stock.length ? { type: "draw" } : { type: "end" };
  }
  const hand = s.hands[seat];
  const inFoot = s.feet[seat] === null;
  let groups = autoGroups(s, seat, hand);
  const ok = (gs) => {
    if (!gs.length) return true;
    const r = applyGroupsSafe(s, seat, gs);
    if (!r) return false;
    if (!s.opened[team] && r.value < minimumOf(s)) return false;
    const left = take(hand, gs.flatMap((g) => g.cards));
    if (inFoot && !canGoOut(s, team, r.melds) && left.length < 2) return false;
    return true;
  };
  while (groups.length && !ok(groups)) groups.pop();
  const left = take(hand, groups.flatMap((g) => g.cards));
  const melds = groups.length ? applyGroups(s, seat, groups).melds : s.melds[team];
  if (left.length === 0) return { type: "meld", groups };
  // Discard: a black 3, else the cheapest natural not matching the other side's unfinished melds.
  const theirs = new Set(s.melds[1 - team].filter((m) => m.cards.length < BOOK).map((m) => m.rank));
  const pick =
    left.find(isBlack3) ??
    [...left].filter((c) => !isWild(c)).sort((a, b) => (theirs.has(a[0]) ? 1 : 0) - (theirs.has(b[0]) ? 1 : 0) || valueOf(a) - valueOf(b))[0] ??
    left[0];
  // In the foot without the books, a discard must leave a card.
  if (inFoot && !canGoOut(s, team, melds) && left.length < 2) return { type: "discard", card: hand.find((c) => !isWild(c)) ?? hand[0] };
  return groups.length ? { type: "meld", groups, discard: pick } : { type: "discard", card: pick };
};

const parseCards = (xs) => (Array.isArray(xs) ? xs.map(String).filter(isCard).slice(0, 40) : []);
const parseGroups = (xs) => (Array.isArray(xs) ? xs.slice(0, 13).map((g) => ({ cards: parseCards(g?.cards), ...(g?.rank && (RANKS.includes(String(g.rank)) || g.rank === WILD) ? { rank: String(g.rank) } : {}) })) : []);
const parse = (body) => {
  const type = String(body.type ?? "");
  if (type === "draw" || type === "end") return { type };
  if (type === "pickup") return { type, groups: parseGroups(body.groups) };
  if (type === "meld") return { type, groups: parseGroups(body.groups), discard: body.discard ? String(body.discard) : null };
  if (type === "discard") return { type, card: String(body.card ?? "") };
  throw rule("Draw, take the pile, meld or discard.");
};

const publicOf = (s) =>
  s && {
    round: s.round,
    rounds: s.rounds,
    dealer: s.dealer,
    phase: s.phase,
    turn: s.turn,
    counts: s.hands.map((h) => h.length),
    in_foot: s.feet.map((f) => f === null),
    foot_due: s.foot_due,
    foot_counts: s.feet.map((f) => (f ? f.length : 0)),
    stock: s.stock.length,
    discard_top: s.discard.at(-1) ?? null,
    discard_size: s.discard.length,
    melds: s.melds,
    books: [booksOf(s, 0), booksOf(s, 1)],
    need: NEED,
    red3: s.red3,
    opened: s.opened,
    minimum: minimumOf(s),
    totals: s.totals,
    history: s.history,
    reveal: s.phase === "between" || s.phase === "done" ? s.reveal : undefined,
  };

const seatView = (s, seat, { out } = {}) => {
  const mine = s.turn === seat && !out && (s.phase === "draw" || s.phase === "play");
  // A foot due is shown as the hand as soon as the turn comes round.
  const hand = mine && s.phase === "draw" && s.foot_due[seat] ? s.feet[seat] : s.hands[seat];
  const t = mine && s.phase === "draw" && s.foot_due[seat] ? { ...s, hands: s.hands.map((h, i) => (i === seat ? s.feet[seat] : h)) } : s;
  return {
    hand: sortHand(hand ?? []),
    can_draw: mine && s.phase === "draw" && s.stock.length > 0,
    can_pickup: mine && s.phase === "draw" && Boolean(pickupBase(t, seat)),
    can_end: mine && s.phase === "draw" && !s.stock.length,
    can_play: mine && s.phase === "play",
    can_go_out: canGoOut(s, teamOf(seat)) || (booksDone(s, teamOf(seat)) && s.feet[partnerOf(seat)] === null),
  };
};

const scores = (s) => [0, 1, 2, 3].map((seat) => s.totals[teamOf(seat)]);

module.exports = { BONUS, NEED, MINIMUMS, VARIANTS, BOOK, WILD, isWild, valueOf, meldInfo, teamOf, booksOf, canGoOut, newGame, deal, act, autoAction, parse, publicOf, seatView, scores, pickupBase };
