const random = require("../../../core/random");

// Canasta, four players in two partnerships (seats 0 and 2 against 1 and 3),
// two 52-card decks and four jokers (108 cards).
//
// Cards: jokers (50) and 2s (20) are wild; aces 20, kings to 8s 10, 7s to 4s
// 5, black 3s 5. Red 3s are bonus cards: laid out at once (a replacement is
// drawn) and worth 100 each, 800 for all four, counted against a side that
// has made no meld by the end of the hand.
//
// - Deal: 11 cards each; one card turned up starts the discard pile (more
//   are turned while it is a red 3 or a wild card, which stay in the pile).
// - A turn: draw one card from the stock, or take the whole discard pile;
//   then meld; then discard one card (unless going out).
// - Melds: 3 or more cards of one rank, at least two of them natural, never
//   more wild cards than natural ones and at most three wild cards. A side
//   has one meld of each rank, and both partners add to it. Black 3s meld
//   only when going out (3 or 4 of them, no wild cards). A meld of 7 or more
//   is a canasta: natural (no wild cards) 500, mixed 300.
// - First meld of a hand: the cards melded in that turn must count at least
//   50 (side's score 0-1495), 90 (1500-2995), 120 (3000 up) or 15 (below 0).
// - Taking the discard pile: its top card must be melded at once, with two
//   natural cards of its rank from the hand, or one natural and one wild, or
//   on the side's meld of that rank. A pile holding a wild card is frozen:
//   only two natural cards from the hand will take it. A black 3 on top
//   blocks it. For a first meld, only the top card and cards from the hand
//   count towards the minimum. Red 3s in the pile are laid out.
// - Going out: the side needs a canasta. Meld every card, or all but one and
//   discard it. Without a canasta nobody may be left with no cards. Going out
//   concealed (the side had not melded, the whole hand melded in one turn,
//   with a canasta) pays 200 instead of 100, and needs no minimum after a
//   draw from the stock.
// - Stock empty: play goes on while each player takes the discard pile (a
//   player must, when the pile isn't frozen and its top card goes on their
//   side's meld); when a player can't or won't, the hand ends. A red 3 as the
//   last stock card is laid out and the hand ends.
// - Scoring each hand: canasta bonuses, red 3s, going out, plus every melded
//   card's value, less the cards left in hand. The game ends when a side
//   reaches the target (5000) or falls to -2000; the higher score wins. Level
//   scores at the end play another hand.
const RANKS = "A23456789TJQK";
const JOKER = "JK";
const HAND = 11;
const CANASTA = 7;
const BONUS = { natural: 500, mixed: 300, red3: 100, all_red3: 800, out: 100, concealed: 200 };
const VARIANTS = { standard: { name: "To 5000", target: 5000 }, quick: { name: "To 2500", target: 2500 } };
const LOSE_AT = -2000;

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
const minimumFor = (score) => (score < 0 ? 15 : score < 1500 ? 50 : score < 3000 ? 90 : 120);
const ORDER = "JK2AKQJT9876543";
const sortHand = (hand) => [...hand].sort((a, b) => ORDER.indexOf(a === JOKER ? "JK" : a[0]) - ORDER.indexOf(b === JOKER ? "JK" : b[0]) || (a === JOKER ? 0 : "SHCD".indexOf(a[1])) - (b === JOKER ? 0 : "SHCD".indexOf(b[1])));

const newDeck = () => {
  const cards = [];
  for (let d = 0; d < 2; d += 1) for (const s of "SHDC") for (const r of RANKS) cards.push(r + s);
  for (let j = 0; j < 4; j += 1) cards.push(JOKER);
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const k = random.integer(0, i);
    [cards[i], cards[k]] = [cards[k], cards[i]];
  }
  return cards;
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

/** A meld's kind: { rank, naturals, wilds, canasta, natural } or why it isn't valid. */
const meldInfo = (cards) => {
  const naturals = cards.filter((c) => !isWild(c));
  const wilds = cards.length - naturals.length;
  const ranks = new Set(naturals.map((c) => c[0]));
  if (ranks.size !== 1) return { error: "A meld is one rank (with wild cards)." };
  const rank = [...ranks][0];
  if (naturals.some(isRed3)) return { error: "Red 3s are laid out, never melded." };
  if (rank === "3" && wilds) return { error: "Black 3s can't be melded with wild cards." };
  if (naturals.length < 2) return { error: "A meld needs at least two natural cards." };
  if (wilds > naturals.length) return { error: "A meld can't hold more wild cards than natural ones." };
  if (wilds > 3) return { error: "A meld holds three wild cards at most." };
  return { rank, naturals: naturals.length, wilds, canasta: cards.length >= CANASTA, natural: wilds === 0 };
};

const drawCard = (s, seat) => {
  // Red 3s drawn are laid out and replaced.
  for (;;) {
    if (!s.stock.length) return null;
    const c = s.stock.pop();
    if (!isRed3(c)) return c;
    s.red3[teamOf(seat)].push(c);
    s.events.push({ type: "red3", seat });
    if (!s.stock.length) {
      // The last stock card was a red 3: the hand ends at once.
      s.stock_ended = true;
      return null;
    }
  }
};

const deal = (s, dealer) => {
  const deck = newDeck();
  const hands = [[], [], [], []];
  for (let k = 0; k < HAND * 4; k += 1) hands[(dealer + 1 + k) % 4].push(deck.pop());
  const next = {
    ...s,
    hand_no: (s.hand_no ?? 0) + 1,
    dealer,
    stock: deck,
    hands,
    discard: [],
    melds: [[], []],
    red3: [[], []],
    // Whether each side has made its first meld this hand.
    opened: [false, false],
    phase: "draw",
    turn: (dealer + 1) % 4,
    turn_start: null,
    stock_ended: false,
    events: [...(s.events ?? []), { type: "deal", hand: (s.hand_no ?? 0) + 1, dealer }],
  };
  // Red 3s dealt are laid out and replaced, seat by seat.
  for (let k = 1; k <= 4; k += 1) {
    const seat = (dealer + k) % 4;
    for (;;) {
      const red = next.hands[seat].filter(isRed3);
      if (!red.length) break;
      next.hands[seat] = next.hands[seat].filter((c) => !isRed3(c));
      next.red3[teamOf(seat)].push(...red);
      for (let i = 0; i < red.length; i += 1) next.hands[seat].push(next.stock.pop());
    }
    next.hands[seat] = sortHand(next.hands[seat]);
  }
  // The up-card: turned again while it is a red 3 or a wild card (they stay in the pile).
  for (;;) {
    const c = next.stock.pop();
    next.discard.push(c);
    if (!isRed3(c) && !isWild(c)) break;
  }
  next.turn_start = startOfTurn(next);
  return next;
};

const newGame = ({ seats = 4, dealer = 0, variant = "standard" } = {}) => {
  if (seats !== 4) throw rule("Canasta is for four players.");
  const v = VARIANTS[variant] ? variant : "standard";
  return deal({ seats: 4, variant: v, target: VARIANTS[v].target, totals: [0, 0], history: [], events: [] }, dealer);
};

/** What a turn starts with (for going out concealed). */
const startOfTurn = (s) => ({ opened: s.opened[teamOf(s.turn)], drew: null });

const frozen = (s) => s.discard.some(isWild);
const sideMeld = (s, team, rank) => s.melds[team].find((m) => m.rank === rank);
const hasCanasta = (s, team) => s.melds[team].some((m) => m.cards.length >= CANASTA);

/**
 * Checks a list of meld groups for `seat` against a copy of their side's
 * melds; each group is { cards } (a new meld, or onto the side's meld of its
 * rank) or { rank, cards } (onto that meld, e.g. wild cards only). Returns
 * { melds (the side's after), value (of the cards melded) } or throws.
 */
const applyGroups = (s, seat, groups, { goingOut }) => {
  const team = teamOf(seat);
  const melds = structuredClone(s.melds[team]);
  let value = 0;
  for (const g of groups) {
    const cards = g.cards ?? [];
    if (!cards.length) throw rule("Choose cards to meld.");
    const naturals = cards.filter((c) => !isWild(c));
    const rank = g.rank ?? naturals[0]?.[0];
    if (!rank) throw rule("Say which meld the wild cards go on.");
    if (naturals.some((c) => c[0] !== rank)) throw rule("A meld is one rank (with wild cards).");
    if (rank === "3" && !goingOut) throw rule("Black 3s meld only when you go out.");
    const existing = melds.find((m) => m.rank === rank);
    const all = [...(existing?.cards ?? []), ...cards];
    const info = meldInfo(all);
    if (info.error) throw rule(info.error);
    if (existing) existing.cards = all;
    else melds.push({ rank, cards: all });
    value += sum(cards);
  }
  return { melds, value };
};

const applyGroupsSafe = (s, seat, groups) => {
  try {
    return applyGroups(s, seat, groups, { goingOut: false });
  } catch {
    return null;
  }
};

const endHand = (s, outSeat, { concealed = false } = {}) => {
  const scores = [0, 0];
  const detail = [0, 1].map((team) => {
    const melded = s.melds[team].flatMap((m) => m.cards);
    const canastas = s.melds[team].filter((m) => m.cards.length >= CANASTA);
    const natural = canastas.filter((m) => m.cards.every((c) => !isWild(c))).length;
    const mixed = canastas.length - natural;
    const reds = s.red3[team].length;
    const redValue = (reds === 4 ? BONUS.all_red3 : reds * BONUS.red3) * (s.melds[team].length ? 1 : -1);
    const out = outSeat != null && teamOf(outSeat) === team ? (concealed ? BONUS.concealed : BONUS.out) : 0;
    const inHand = sum(s.hands[team].concat(s.hands[team + 2]));
    const total = natural * BONUS.natural + mixed * BONUS.mixed + redValue + out + sum(melded) - inHand;
    scores[team] = total;
    return { natural, mixed, red3: redValue, out, melded: sum(melded), in_hand: -inHand, total };
  });
  s.totals = s.totals.map((t, team) => t + scores[team]);
  s.history = [...s.history, { hand: s.hand_no, out: outSeat, concealed, scores, detail }];
  s.events.push({ type: "hand", out: outSeat, concealed, scores, totals: s.totals });
  s.reveal = s.hands.map((h) => [...h]);
  const over = s.totals.some((t) => t >= s.target || t <= LOSE_AT) && s.totals[0] !== s.totals[1];
  s.phase = over ? "done" : "between";
  s.turn = -1;
  return s;
};

/** Seat `seat` (with the pile on top `top`) could take the pile: the ways it could, for the auto player and the page. */
const pickupBase = (s, seat) => {
  const top = s.discard.at(-1);
  if (!top || isWild(top) || isBlack3(top) || isRed3(top)) return null;
  const hand = s.hands[seat];
  const rank = top[0];
  const naturals = hand.filter((c) => !isWild(c) && c[0] === rank);
  const wilds = hand.filter(isWild);
  if (naturals.length >= 2) return { cards: naturals.slice(0, 2) };
  if (frozen(s)) return null;
  if (s.opened[teamOf(seat)] && sideMeld(s, teamOf(seat), rank)) return { cards: [], onto: rank };
  if (naturals.length === 1 && wilds.length) return { cards: [naturals[0], wilds[0]] };
  return null;
};

const act = (state, seat, action) => {
  const s = structuredClone(state);
  s.events = [];
  if (action.type === "next") {
    if (s.phase !== "between") throw rule("The hand isn't over.");
    const { reveal, ...rest } = s;
    void reveal;
    return deal(rest, (s.dealer + 1) % 4);
  }
  if (s.phase === "between" || s.phase === "done") throw rule("The hand is over.");
  if (s.turn !== seat) throw rule("It isn't your turn.");
  const team = teamOf(seat);

  if (action.type === "draw") {
    if (s.phase !== "draw") throw rule("You have already drawn.");
    if (!s.stock.length) throw rule("The stock is empty: take the discard pile or end the hand.");
    const c = drawCard(s, seat);
    if (c == null) return endHand(s, null);
    s.hands[seat] = sortHand([...s.hands[seat], c]);
    s.turn_start = { ...startOfTurn(s), drew: "stock" };
    s.phase = "play";
    s.events.push({ type: "draw", seat });
    return s;
  }
  if (action.type === "end") {
    // Stock empty and the player won't (or can't) take the pile.
    if (s.phase !== "draw" || s.stock.length) throw rule("Draw a card.");
    const base = pickupBase(s, seat);
    if (base?.onto && !frozen(s)) throw rule("The top card goes on your side's meld: you must take the pile.");
    s.events.push({ type: "stock_out" });
    return endHand(s, null);
  }
  if (action.type === "pickup") {
    if (s.phase !== "draw") throw rule("You have already drawn.");
    const top = s.discard.at(-1);
    if (!top) throw rule("The discard pile is empty.");
    if (isBlack3(top)) throw rule("A black 3 on top blocks the pile.");
    if (isWild(top)) throw rule("A wild card on top can't be taken.");
    const groups = action.groups ?? [];
    const first = groups[0] ?? { cards: [] };
    const firstCards = first.cards ?? [];
    const rank = top[0];
    const handLeft = take(s.hands[seat], groups.flatMap((g) => g.cards ?? []));
    if (!handLeft) throw rule("Those cards aren't all in your hand.");
    const naturals = firstCards.filter((c) => !isWild(c) && c[0] === rank).length;
    const wilds = firstCards.filter(isWild).length;
    if (firstCards.some((c) => !isWild(c) && c[0] !== rank)) throw rule("Meld the top card with cards of its rank.");
    if (frozen(s)) {
      if (naturals < 2) throw rule("The pile is frozen: you need two natural cards of its rank.");
    } else if (!(naturals >= 2 || (naturals >= 1 && wilds >= 1) || (s.opened[team] && sideMeld(s, team, rank)))) {
      throw rule("To take the pile, meld its top card with two of its rank, or one and a wild card, or on your side's meld.");
    }
    const all = [{ ...first, rank, cards: [top, ...firstCards] }, ...groups.slice(1)];
    const { melds, value } = applyGroups(s, seat, all, { goingOut: false });
    if (!s.opened[team] && value < minimumFor(s.totals[team])) throw rule(`Your side's first meld must count ${minimumFor(s.totals[team])} or more (the top card and cards from your hand).`);
    const pile = s.discard.slice(0, -1);
    s.discard = [];
    s.melds[team] = melds;
    s.opened[team] = true;
    // Red 3s in the pile are laid out.
    s.red3[team].push(...pile.filter(isRed3));
    s.hands[seat] = sortHand([...handLeft, ...pile.filter((c) => !isRed3(c))]);
    s.turn_start = { ...startOfTurn(s), opened: state.opened[team], drew: "pile" };
    s.phase = "play";
    s.events.push({ type: "pickup", seat, top, size: pile.length + 1 });
    // Without a canasta nobody may run out of cards: keep one to discard and one to hold.
    if (s.hands[seat].length < (hasCanasta(s, team) ? 1 : 2)) throw rule(hasCanasta(s, team) ? "Keep a card to discard." : "Without a canasta, keep at least two cards: one to discard and one to hold.");
    return s;
  }
  if (action.type === "meld" || action.type === "discard") {
    if (s.phase !== "play") throw rule("Draw a card or take the pile first.");
    const groups = action.type === "meld" ? action.groups ?? [] : [];
    const discard = action.type === "discard" ? action.card : action.discard ?? null;
    const used = [...groups.flatMap((g) => g.cards ?? []), ...(discard ? [discard] : [])];
    const left = take(s.hands[seat], used);
    if (!left) throw rule("Those cards aren't all in your hand.");
    const goingOut = left.length === 0;
    if (action.type === "meld" && !groups.length) throw rule("Choose cards to meld.");
    const { melds, value } = groups.length ? applyGroups(s, seat, groups, { goingOut }) : { melds: s.melds[team], value: 0 };
    const canasta = melds.some((m) => m.cards.length >= CANASTA);
    // Going out concealed: the side hadn't melded, and this turn melds the whole hand.
    const concealed = goingOut && !s.turn_start.opened && canasta;
    if (!s.opened[team] && groups.length) {
      const needed = minimumFor(s.totals[team]);
      const waived = concealed && s.turn_start.drew === "stock";
      if (!waived && value < needed) throw rule(`Your side's first meld must count ${needed} or more.`);
    }
    if (!canasta && left.length === 0) throw rule("Your side needs a canasta before anyone goes out.");
    if (!canasta && !discard && left.length < 2) throw rule("Without a canasta, keep at least two cards: one to discard and one to hold.");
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
    if (goingOut) {
      s.events.push({ type: "out", seat, concealed });
      return endHand(s, seat, { concealed });
    }
    if (!discard) return s;
    s.turn = (seat + 1) % 4;
    s.phase = "draw";
    s.turn_start = startOfTurn(s);
    if (!s.stock.length && s.stock_ended) return endHand(s, null);
    return s;
  }
  throw rule("Draw, take the pile, meld or discard.");
};

// ---- The server's play (a seat out of time, or out of the game) ----
/** Groups of naturals (3+ of a rank) in `hand`, best first. */
const naturalGroups = (hand) => {
  const byRank = new Map();
  for (const c of hand) if (!isWild(c) && !isBlack3(c) && !isRed3(c)) byRank.set(c[0], [...(byRank.get(c[0]) ?? []), c]);
  return [...byRank.values()].filter((cs) => cs.length >= 3).sort((a, b) => sum(b) - sum(a));
};

const autoMelds = (s, seat, hand) => {
  const team = teamOf(seat);
  const groups = [];
  const used = [];
  const avail = () => take(hand, used);
  // Onto the side's melds.
  if (s.opened[team]) {
    for (const m of s.melds[team]) {
      const same = avail().filter((c) => !isWild(c) && c[0] === m.rank);
      if (same.length) {
        groups.push({ cards: same });
        used.push(...same);
      }
    }
  }
  for (const g of naturalGroups(avail())) {
    if (s.melds[team].some((m) => m.rank === g[0][0])) continue;
    groups.push({ cards: g });
    used.push(...g);
  }
  return groups;
};

const autoAction = (s, seat) => {
  if (s.phase === "between") return { type: "next" };
  const team = teamOf(seat);
  const hand = s.hands[seat];
  if (s.phase === "draw") {
    const base = pickupBase(s, seat);
    if (base) {
      const first = base.onto ? { cards: [], rank: base.onto } : { cards: base.cards };
      const rest = take(hand, first.cards);
      const extra = s.opened[team] ? [] : naturalGroups(rest).map((cards) => ({ cards }));
      const value = sum([s.discard.at(-1), ...first.cards, ...extra.flatMap((g) => g.cards)]);
      const enough = s.opened[team] || value >= minimumFor(s.totals[team]);
      const left = take(rest, extra.flatMap((g) => g.cards));
      const after = applyGroupsSafe(s, seat, [{ ...first, rank: s.discard.at(-1)[0], cards: [s.discard.at(-1), ...first.cards] }, ...extra]);
      const keep = after && after.melds.some((m) => m.cards.length >= CANASTA) ? 1 : 2;
      if (enough && after && left.length + s.discard.length - 1 >= keep) return { type: "pickup", groups: [first, ...extra] };
    }
    if (!s.stock.length) return { type: "end" };
    return { type: "draw" };
  }
  // Play: meld what fits (if it is enough to open), keep two cards without a canasta, then discard.
  let groups = autoMelds(s, seat, hand);
  const valid = (gs) => {
    if (!gs.length) return true;
    try {
      applyGroups(s, seat, gs, { goingOut: false });
      return s.opened[team] || sum(gs.flatMap((g) => g.cards)) >= minimumFor(s.totals[team]);
    } catch {
      return false;
    }
  };
  const canastaWith = (gs) => hasCanasta(s, team) || (gs.length > 0 && applyGroups(s, seat, gs, { goingOut: false }).melds.some((m) => m.cards.length >= CANASTA));
  const leftWith = (gs) => take(hand, gs.flatMap((g) => g.cards));
  while (groups.length && (!valid(groups) || (!canastaWith(groups) && leftWith(groups).length < 2))) groups.pop();
  const left = leftWith(groups);
  if (left.length === 0) return { type: "meld", groups };
  // Discard: a black 3, else the cheapest card that isn't wild and doesn't match the other side's melds.
  const theirs = new Set(s.melds[1 - team].map((m) => m.rank));
  const pick =
    left.find(isBlack3) ??
    [...left].filter((c) => !isWild(c)).sort((a, b) => (theirs.has(a[0]) ? 1 : 0) - (theirs.has(b[0]) ? 1 : 0) || valueOf(a) - valueOf(b))[0] ??
    left[0];
  return groups.length ? { type: "meld", groups, discard: pick } : { type: "discard", card: pick };
};

const parseCards = (xs) => (Array.isArray(xs) ? xs.map(String).filter(isCard).slice(0, 40) : []);
const parseGroups = (xs) => (Array.isArray(xs) ? xs.slice(0, 13).map((g) => ({ cards: parseCards(g?.cards), ...(g?.rank && RANKS.includes(String(g.rank)) ? { rank: String(g.rank) } : {}) })) : []);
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
    hand_no: s.hand_no,
    dealer: s.dealer,
    phase: s.phase,
    turn: s.turn,
    target: s.target,
    counts: s.hands.map((h) => h.length),
    stock: s.stock.length,
    discard_top: s.discard.at(-1) ?? null,
    discard_size: s.discard.length,
    frozen: frozen(s),
    melds: s.melds,
    red3: s.red3,
    opened: s.opened,
    minimum: s.totals.map(minimumFor),
    totals: s.totals,
    history: s.history,
    reveal: s.phase === "between" || s.phase === "done" ? s.reveal : undefined,
  };

const seatView = (s, seat, { out } = {}) => {
  const mine = s.turn === seat && !out && (s.phase === "draw" || s.phase === "play");
  return {
    hand: s.hands[seat] ?? [],
    can_draw: mine && s.phase === "draw" && s.stock.length > 0,
    can_pickup: mine && s.phase === "draw" && Boolean(pickupBase(s, seat)),
    can_end: mine && s.phase === "draw" && !s.stock.length,
    can_play: mine && s.phase === "play",
  };
};

const scores = (s) => [0, 1, 2, 3].map((seat) => s.totals[teamOf(seat)]);

module.exports = { BONUS, VARIANTS, CANASTA, isWild, isRed3, isBlack3, valueOf, minimumFor, meldInfo, teamOf, newGame, deal, act, autoAction, parse, publicOf, seatView, scores, frozen, pickupBase };
