const random = require("../../../core/random");

// Colour Clash: a shedding card game (match a colour or a symbol, first to
// empty their hand wins) in four rule sets. The whole game is a plain state
// object changed by `act`, so every rule can be tested without the engine.
//
// A card is a string "colour:kind" (e.g. "r:7", "g:skip", "w:wd4"); a Flip
// Side card has a light and a dark face, "r:7/t:skipall". Colours: light
// r y g b, dark p (pink) t (teal) o (orange) v (violet); "w" is wild.
//
// Rule sets:
// - classic: 108 cards. Skip, Reverse (a Skip with two players), Draw Two,
//   Wild, Wild Draw Four (only legal without a card of the colour in play:
//   the next player may challenge it). Draw one card when you can't (or won't)
//   play; a playable drawn card may be played at once.
// - mayhem: a harsher deck. Draw cards stack (play an equal or bigger draw
//   card to pass the total on); you draw until you can play; 7 swaps hands
//   with a player you choose, 0 passes every hand along; Skip Everyone,
//   Discard All, Wild Reverse Draw Four, Wild Draw Six and Ten, and Colour
//   Roulette (the next player names a colour and draws until it shows).
//   Anyone holding 25 cards or more is out (mercy).
// - flip: double-sided cards. Flip turns every card over: the light side
//   (Draw One, Wild Draw Two) and the dark side (Draw Five, Skip Everyone,
//   Wild Draw Colour). Players see the other side of everyone else's cards.
// - allwild: every card is wild and plays on anything: Draw Two and Four,
//   Reverse, Skip, Skip Two, Targeted Draw Two and Forced Swap.
//
// Everyone: call "last card" when you play down to one (or be caught before
// the next player moves and draw 2). Going out on an action card still
// applies it.
const LIGHT = ["r", "y", "g", "b"];
const DARK = ["p", "t", "o", "v"];
const HAND = 7;
const MERCY = 25;
const NUMBERS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

const shuffle = (cards) => {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const times = (n, card) => Array.from({ length: n }, () => card);

// ---- Decks ----
const DECKS = {
  classic: () => [
    ...LIGHT.flatMap((c) => [`${c}:0`, ...NUMBERS.slice(1).flatMap((n) => times(2, `${c}:${n}`)), ...["skip", "rev", "d2"].flatMap((k) => times(2, `${c}:${k}`))]),
    ...times(4, "w:w"),
    ...times(4, "w:wd4"),
  ],
  mayhem: () => [
    ...LIGHT.flatMap((c) => [
      ...NUMBERS.flatMap((n) => times(2, `${c}:${n}`)),
      ...times(3, `${c}:skip`),
      ...times(3, `${c}:rev`),
      ...times(2, `${c}:d2`),
      ...times(2, `${c}:d4`),
      ...times(3, `${c}:discall`),
      ...times(2, `${c}:skipall`),
    ]),
    ...times(8, "w:wrd4"),
    ...times(4, "w:wd6"),
    ...times(4, "w:wd10"),
    ...times(8, "w:wroul"),
  ],
  flip: () => {
    const light = [...LIGHT.flatMap((c) => [...NUMBERS.slice(1).flatMap((n) => times(2, `${c}:${n}`)), ...["d1", "rev", "skip", "flip"].flatMap((k) => times(2, `${c}:${k}`))]), ...times(4, "w:w"), ...times(4, "w:wd2")];
    const dark = shuffle([...DARK.flatMap((c) => [...NUMBERS.slice(1).flatMap((n) => times(2, `${c}:${n}`)), ...["d5", "rev", "skipall", "flip"].flatMap((k) => times(2, `${c}:${k}`))]), ...times(4, "w:w"), ...times(4, "w:wdc")]);
    return light.map((face, i) => `${face}/${dark[i]}`);
  },
  allwild: () => [
    ...times(26, "w:w"),
    ...times(14, "w:wd2"),
    ...times(8, "w:wd4"),
    ...times(14, "w:wrev"),
    ...times(14, "w:wskip"),
    ...times(14, "w:wskip2"),
    ...times(14, "w:wtd2"),
    ...times(8, "w:wswap"),
  ],
};
const VARIANTS = Object.keys(DECKS);

// Cards a draw card adds (mayhem stacks them); the challengeable wilds.
const DRAWS = { d1: 1, d2: 2, d4: 4, d5: 5, wd2: 2, wd4: 4, wrd4: 4, wd6: 6, wd10: 10 };
const CHALLENGE = { classic: ["wd4"], flip: ["wd2", "wdc"] };
// Kinds that need a player picked.
const TARGETED = ["wtd2", "wswap"];

// ---- Faces ----
const faceOf = (card, side = "light") => (card.includes("/") ? card.split("/")[side === "dark" ? 1 : 0] : card);
const backOf = (card, side = "light") => (card.includes("/") ? card.split("/")[side === "dark" ? 0 : 1] : null);
const colourOf = (face) => face.split(":")[0];
const kindOf = (face) => face.split(":")[1];
const isWild = (face) => colourOf(face) === "w";
const isNumber = (face) => NUMBERS.includes(kindOf(face));
const coloursFor = (s) => (s.variant === "allwild" ? ["w"] : s.side === "dark" ? DARK : LIGHT);

/** The points a card scores in a loser's hand. */
const pointsOf = (card, variant, side = "light") => {
  const face = faceOf(card, side);
  const k = kindOf(face);
  if (isNumber(face)) return Number(k);
  if (variant === "allwild") return k === "w" ? 20 : 50;
  if (variant === "flip") return { d1: 10, d5: 20, rev: 20, skip: 20, flip: 20, skipall: 30, w: 40, wd2: 50, wdc: 60 }[k] ?? 20;
  return isWild(face) ? 50 : 20;
};
const handPoints = (hand, variant, side) => hand.reduce((sum, c) => sum + pointsOf(c, variant, side), 0);

// ---- Turn order ----
const alive = (s) => s.hands.map((_, seat) => seat).filter((seat) => !s.out[seat]);
/** The player `steps` places after `seat` in the direction of play (skipping those out). */
const after = (s, seat, steps = 1) => {
  const n = s.hands.length;
  let at = seat;
  for (let k = 0; k < steps; k += 1) {
    for (let i = 1; i <= n; i += 1) {
      const next = (((at + s.dir * i) % n) + n) % n;
      if (!s.out[next]) {
        at = next;
        break;
      }
    }
  }
  return at;
};

// ---- Drawing ----
/** Turns the discard pile (all but its top card) into a new draw pile. */
const restock = (s) => {
  if (s.discard.length <= 1) return;
  const top = s.discard[s.discard.length - 1];
  s.draw = shuffle(s.discard.slice(0, -1));
  s.discard = [top];
  s.events.push({ type: "reshuffle" });
};
const takeOne = (s) => {
  if (!s.draw.length) restock(s);
  return s.draw.length ? s.draw.shift() : null;
};
/** `seat` draws `n` cards (as many as there are); then the mercy rule. */
const drawN = (s, seat, n) => {
  let got = 0;
  for (let i = 0; i < n; i += 1) {
    const card = takeOne(s);
    if (!card) break;
    s.hands[seat].push(card);
    got += 1;
  }
  if (got) s.events.push({ type: "draw", seat, n: got });
  if (s.hands[seat].length > 1) s.uno[seat] = false;
  mercy(s, seat);
  return got;
};
/** Draws until a card of `colour` (active side) shows; returns how many. */
const drawUntil = (s, seat, test) => {
  let got = 0;
  for (;;) {
    const card = takeOne(s);
    if (!card) break;
    s.hands[seat].push(card);
    got += 1;
    if (test(card)) break;
    if (s.variant === "mayhem" && s.hands[seat].length >= MERCY) break;
  }
  if (got) s.events.push({ type: "draw", seat, n: got });
  s.uno[seat] = s.hands[seat].length <= 1 && s.uno[seat];
  mercy(s, seat);
  return got;
};
/** Mayhem: 25 cards or more and you're out; your cards go under the draw pile. */
const mercy = (s, seat) => {
  if (s.variant !== "mayhem" || s.out[seat] || s.hands[seat].length < MERCY) return;
  s.out[seat] = "mercy";
  s.draw.push(...shuffle(s.hands[seat]));
  s.events.push({ type: "mercy", seat, cards: s.hands[seat].length });
  s.hands[seat] = [];
};

// ---- What can be played ----
const top = (s) => faceOf(s.discard[s.discard.length - 1], s.side);
/** Whether `card` may go on the pile now (a draw stack only takes equal or bigger draws). */
const playable = (s, card) => {
  const face = faceOf(card, s.side);
  const k = kindOf(face);
  if (s.pending) return DRAWS[k] != null && DRAWS[k] >= s.pending.min;
  if (s.variant === "allwild" || isWild(face)) return true;
  const t = top(s);
  return colourOf(face) === s.colour || (!isWild(t) && kindOf(t) === k);
};
/** Whether a challengeable wild was played legally: no card of the colour in play in the hand. */
const legalWild = (s, hand) => !hand.some((c) => !isWild(faceOf(c, s.side)) && colourOf(faceOf(c, s.side)) === s.colour);

// ---- The deal ----
/**
 * A new game for `players` seats, `first` to act. The first open card is
 * turned over and, in Classic, acts on the first player (a Wild Draw Four goes
 * back in the deck; a Wild lets them name the colour). Other rule sets turn
 * cards until a number shows. `deck` (tests) fixes the order of the cards.
 */
const deal = (variant, players, first, deck = null) => {
  if (!DECKS[variant]) throw new Error(`Unknown rule set ${variant}`);
  const s = {
    variant,
    side: "light",
    dir: 1,
    turn: first,
    phase: "play",
    colour: null,
    hands: [],
    draw: deck ? [...deck] : shuffle(DECKS[variant]()),
    discard: [],
    out: Array(players).fill(false),
    uno: Array(players).fill(false),
    vulnerable: null,
    pending: null,
    challenge: null,
    drawn: null,
    picker: null,
    events: [],
  };
  for (let p = 0; p < players; p += 1) s.hands.push(s.draw.splice(0, HAND));
  for (;;) {
    const card = s.draw.shift();
    const face = faceOf(card, "light");
    if (variant === "classic" && kindOf(face) === "wd4") {
      s.draw = shuffle([...s.draw, card]);
      continue;
    }
    if (variant !== "classic" && variant !== "allwild" && !isNumber(face)) {
      s.draw.push(card);
      continue;
    }
    s.discard.push(card);
    s.colour = colourOf(face);
    break;
  }
  if (variant === "classic") {
    const k = kindOf(top(s));
    if (k === "w") {
      s.phase = "colour";
      s.picker = first;
      s.colour = null;
    } else if (k === "skip") s.turn = after(s, first);
    else if (k === "rev") {
      // The dealer (the player before the first) leads, the other way round.
      const dealer = after(s, first, players - 1);
      s.dir = -1;
      s.turn = players === 2 ? after(s, first) : dealer;
    } else if (k === "d2") {
      drawN(s, first, 2);
      s.turn = after(s, first);
    }
  }
  if (variant === "allwild") s.colour = "w";
  s.events = [];
  return s;
};

// ---- Playing ----
const err = (message) => {
  const e = new Error(message);
  e.rule = true;
  return e;
};
const removeFromHand = (hand, card) => {
  const i = hand.indexOf(card);
  if (i < 0) throw err("That card isn't in your hand.");
  hand.splice(i, 1);
};
/** The turn goes on from `seat`, `steps` places along (0: the same player again, unless they are out). */
const pass = (s, seat, steps = 1) => {
  s.phase = "play";
  s.drawn = null;
  s.mustPlay = false;
  s.turn = steps === 0 && s.out[seat] ? after(s, seat) : after(s, seat, steps);
};
/** After a play: the player who emptied their hand is out (finished). */
const checkOut = (s, seat) => {
  if (s.hands[seat].length || s.out[seat]) return;
  s.out[seat] = "finished";
  s.uno[seat] = false;
  if (s.vulnerable === seat) s.vulnerable = null;
  s.events.push({ type: "out", seat });
};

/**
 * The effect of `face` just played by `seat` (`target`: a player picked,
 * `colour` for a wild). Sets whose turn it is next.
 */
const resolve = (s, seat, face, { target }) => {
  const k = kindOf(face);
  // Players in the game counting the one who played (even if that was their last card).
  const two = alive(s).length + (s.out[seat] ? 1 : 0) <= 2;
  const gone = Boolean(s.out[seat]);
  const draws = DRAWS[k];
  if (s.variant === "mayhem" && draws) {
    if (k === "wrd4") s.dir *= -1;
    s.pending = { amount: (s.pending?.amount ?? 0) + draws, min: draws };
    return pass(s, seat);
  }
  if (k === "flip") {
    s.side = s.side === "light" ? "dark" : "light";
    const now = top(s);
    s.events.push({ type: "flip", side: s.side });
    if (isWild(now)) {
      // The flipper names the colour; if that was their last card, the next player does, then plays.
      s.colour = null;
      s.phase = "colour";
      s.picker = gone ? after(s, seat) : seat;
      s.turn = s.picker;
      s.pickerPlays = gone;
      return undefined;
    }
    s.colour = colourOf(now);
    return pass(s, seat);
  }
  if (CHALLENGE[s.variant]?.includes(k)) {
    s.phase = "challenge";
    s.turn = after(s, seat);
    return undefined;
  }
  switch (k) {
    case "skip":
    case "wskip":
      return pass(s, seat, 2);
    case "wskip2":
      return pass(s, seat, 3);
    case "skipall":
      return pass(s, seat, 0);
    case "rev":
    case "wrev":
      s.dir *= -1;
      return pass(s, seat, two ? 2 : 1);
    case "d1":
    case "d2":
    case "d5":
    case "wd2":
    case "wd4": {
      const victim = after(s, seat);
      drawN(s, victim, draws);
      return pass(s, seat, 2);
    }
    case "wtd2":
      drawN(s, target, 2);
      return pass(s, seat);
    case "wswap":
    case "7": {
      // A player who just went out keeps their win: no swap.
      if ((k === "7" && s.variant !== "mayhem") || gone) return pass(s, seat);
      [s.hands[seat], s.hands[target]] = [s.hands[target], s.hands[seat]];
      [s.uno[seat], s.uno[target]] = [false, false];
      s.events.push({ type: "swap", seat, target });
      // Swapping into an empty hand finishes; the other player may now hold one card uncalled.
      for (const p of [seat, target]) if (s.hands[p].length === 1) s.vulnerable = p;
      checkOut(s, target);
      return pass(s, seat);
    }
    case "0": {
      if (s.variant !== "mayhem" || gone) return pass(s, seat);
      // Every hand moves one place along the direction of play.
      const seats = alive(s);
      const order = [];
      let at = seat;
      for (let i = 0; i < seats.length; i += 1) {
        order.push(at);
        at = after(s, at);
      }
      const moved = order.map((p) => s.hands[p]);
      order.forEach((p, i) => (s.hands[p] = moved[(i - 1 + order.length) % order.length]));
      order.forEach((p) => (s.uno[p] = false));
      s.events.push({ type: "rotate" });
      return pass(s, seat);
    }
    case "discall": {
      const colour = colourOf(face);
      const gone = s.hands[seat].filter((c) => colourOf(faceOf(c, s.side)) === colour);
      s.hands[seat] = s.hands[seat].filter((c) => colourOf(faceOf(c, s.side)) !== colour);
      // Under the card just played, which stays on top.
      s.discard.splice(s.discard.length - 1, 0, ...gone);
      if (gone.length) s.events.push({ type: "discall", seat, n: gone.length });
      checkOut(s, seat);
      return pass(s, seat);
    }
    case "wroul":
      s.phase = "roulette";
      s.turn = after(s, seat);
      s.picker = s.turn;
      return undefined;
    default:
      return pass(s, seat);
  }
};

/** Plays `card` for `seat`. `colour` names a wild's colour; `target` picks a player; `call` says "last card". */
const play = (s, seat, { card, colour, target, call }) => {
  const allowedHere = s.phase === "play" || (s.phase === "drawn" && card === s.drawn);
  if (!allowedHere) throw err(s.phase === "drawn" ? "Play the card you drew, or keep it." : "You can't play a card now.");
  if (!s.hands[seat].includes(card)) throw err("That card isn't in your hand.");
  if (!playable(s, card)) throw err(s.pending ? `Stack a draw card of +${s.pending.min} or more, or take the cards.` : "That card doesn't match.");
  const face = faceOf(card, s.side);
  const k = kindOf(face);
  const needsTarget = TARGETED.includes(k) || (s.variant === "mayhem" && k === "7");
  if (needsTarget) {
    const others = alive(s).filter((p) => p !== seat);
    if (!others.includes(target)) throw err("Pick a player.");
  }
  const wildColour = isWild(face) && s.variant !== "allwild" && k !== "wroul";
  if (wildColour && !coloursFor(s).includes(colour)) throw err("Pick a colour.");
  // A challengeable wild is legal only if the hand held nothing of the colour in play.
  const legal = legalWild(s, s.hands[seat].filter((c) => c !== card));
  removeFromHand(s.hands[seat], card);
  s.discard.push(card);
  s.drawn = null;
  if (s.phase === "drawn") s.phase = "play";
  s.colour = s.variant === "allwild" ? "w" : isWild(face) ? (k === "wroul" ? s.colour : colour) : colourOf(face);
  s.events.push({ type: "play", seat, card, face, colour: s.colour, target });
  // "Last card": call it on the way down to one, or be open to a catch.
  if (call && s.hands[seat].length <= 1) s.uno[seat] = true;
  if (s.hands[seat].length === 1 && !s.uno[seat]) s.vulnerable = seat;
  if (CHALLENGE[s.variant]?.includes(k)) s.challenge = { from: seat, kind: k, legal };
  const out = !s.hands[seat].length && !CHALLENGE[s.variant]?.includes(k);
  if (out) checkOut(s, seat);
  resolve(s, seat, face, { target });
  return s;
};

/** Draws for `seat`: the cards a stack owes, or one card (Mayhem: until one plays). */
const takeTurnDraw = (s, seat) => {
  if (s.phase !== "play") throw err("You can't draw now.");
  if (s.pending) {
    drawN(s, seat, s.pending.amount);
    s.pending = null;
    return pass(s, seat);
  }
  if (s.variant === "mayhem") {
    drawUntil(s, seat, (c) => playable(s, c));
    if (s.out[seat]) return pass(s, seat);
    const last = s.hands[seat][s.hands[seat].length - 1];
    if (last && playable(s, last)) {
      s.phase = "drawn";
      s.drawn = last;
      s.mustPlay = true;
      return undefined;
    }
    return pass(s, seat);
  }
  drawN(s, seat, 1);
  const card = s.hands[seat][s.hands[seat].length - 1];
  if (card && playable(s, card)) {
    s.phase = "drawn";
    s.drawn = card;
    s.mustPlay = false;
    return undefined;
  }
  return pass(s, seat);
};

/** Applies one action of `seat`. Throws (with `rule: true`) when it isn't allowed. */
const act = (state, seat, action) => {
  const s = apply(state, seat, action);
  // Only a single, uncalled last card can be caught (draws, swaps and rotations change that).
  const v = s.vulnerable;
  if (v != null && (s.out[v] || s.uno[v] || s.hands[v].length !== 1)) s.vulnerable = null;
  return s;
};

const apply = (state, seat, action) => {
  const s = structuredClone(state);
  s.events = [];
  if (s.out[seat]) throw err("You're out of this game.");
  if (action.type === "call") {
    if (s.hands[seat].length > 2) throw err("Call it when you're down to your last cards.");
    s.uno[seat] = true;
    if (s.vulnerable === seat) s.vulnerable = null;
    s.events.push({ type: "call", seat });
    return s;
  }
  if (action.type === "catch") {
    const target = action.target;
    if (s.vulnerable !== target || target === seat || s.hands[target]?.length !== 1 || s.uno[target]) throw err("Nobody to catch.");
    s.vulnerable = null;
    drawN(s, target, 2);
    s.events.push({ type: "caught", seat: target, by: seat });
    return s;
  }
  if (s.turn !== seat) throw err("It isn't your turn.");
  // The next player moving closes the window to catch someone.
  if (s.vulnerable != null && s.vulnerable !== seat) s.vulnerable = null;
  switch (action.type) {
    case "play":
      if (s.phase === "drawn" && action.card !== s.drawn) throw err("Only the card you drew can be played now.");
      return play(s, seat, action);
    case "draw":
      takeTurnDraw(s, seat);
      return s;
    case "keep":
      if (s.phase !== "drawn" || s.mustPlay) throw err(s.mustPlay ? "You have to play the card you drew." : "Nothing to keep.");
      pass(s, seat);
      return s;
    case "colour": {
      if (s.phase !== "colour" || s.picker !== seat) throw err("Nothing to choose.");
      if (!coloursFor(s).includes(action.colour)) throw err("Pick a colour.");
      s.colour = action.colour;
      s.picker = null;
      s.events.push({ type: "colour", seat, colour: action.colour });
      // At the deal (a wild turned up) or after a winning flip, the picker plays next.
      const plays = s.discard.length === 1 || s.pickerPlays;
      s.pickerPlays = false;
      pass(s, seat, plays ? 0 : 1);
      return s;
    }
    case "roulette": {
      if (s.phase !== "roulette") throw err("Nothing to choose.");
      if (!LIGHT.includes(action.colour)) throw err("Pick a colour.");
      s.colour = action.colour;
      s.picker = null;
      drawUntil(s, seat, (c) => colourOf(faceOf(c, s.side)) === action.colour);
      s.events.push({ type: "roulette", seat, colour: action.colour });
      pass(s, seat);
      return s;
    }
    case "challenge": {
      if (s.phase !== "challenge" || !s.challenge) throw err("Nothing to challenge.");
      const { from, kind, legal } = s.challenge;
      const amount = DRAWS[kind];
      const doIt = Boolean(action.challenge);
      s.challenge = null;
      s.events.push({ type: "challenge", seat, from, challenged: doIt, guilty: doIt && !legal });
      // What the loser of it draws: the card's cards (Wild Draw Colour: until the colour shows), plus 2 for a failed challenge.
      const owe = (p, extra = 0) => {
        if (kind === "wdc") drawUntil(s, p, (c) => colourOf(faceOf(c, s.side)) === s.colour);
        else drawN(s, p, amount);
        if (extra) drawN(s, p, extra);
      };
      if (doIt && !legal) {
        // Caught bluffing: the player who played it draws instead, and this player plays on.
        owe(from);
        s.phase = "play";
        if (!s.out[from] && !s.hands[from].length) checkOut(s, from);
        return s;
      }
      owe(seat, doIt ? 2 : 0);
      checkOut(s, from);
      pass(s, seat);
      return s;
    }
    default:
      throw err("Unknown move.");
  }
};

// ---- The server's move for a player whose time ran out ----
/** The colour most of the hand is (or a random one). */
const bestColour = (s, hand) => {
  const counts = {};
  for (const c of hand) {
    const col = colourOf(faceOf(c, s.side));
    if (col !== "w") counts[col] = (counts[col] ?? 0) + 1;
  }
  const options = coloursFor(s).filter((c) => c !== "w");
  return options.sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0))[0] ?? options[0];
};
/** A sensible move: answer what's asked, else play a matching card (wilds last), else draw. */
const autoAction = (s, seat) => {
  const hand = s.hands[seat];
  const others = alive(s).filter((p) => p !== seat);
  const fewest = others.sort((a, b) => s.hands[a].length - s.hands[b].length)[0];
  if (s.phase === "challenge") return { type: "challenge", challenge: false };
  if (s.phase === "colour") return { type: "colour", colour: bestColour(s, hand) };
  if (s.phase === "roulette") return { type: "roulette", colour: bestColour({ ...s, side: "light" }, hand) };
  const shape = (card) => {
    const face = faceOf(card, s.side);
    return { type: "play", card, colour: isWild(face) && s.variant !== "allwild" ? bestColour(s, hand.filter((c) => c !== card)) : undefined, target: fewest, call: true };
  };
  if (s.phase === "drawn") return s.drawn ? shape(s.drawn) : { type: "keep" };
  const options = hand.filter((c) => playable(s, c));
  if (!options.length) return { type: "draw" };
  options.sort((a, b) => Number(isWild(faceOf(a, s.side))) - Number(isWild(faceOf(b, s.side))));
  return shape(options[0]);
};

/** What a player sees of the game: their own hand; for everyone else a count (and, in Flip Side, the backs). */
const publicOf = (s) => ({
  variant: s.variant,
  side: s.side,
  dir: s.dir,
  turn: s.turn,
  phase: s.phase,
  colour: s.colour,
  top: s.discard.length ? faceOf(s.discard[s.discard.length - 1], s.side) : null,
  under: s.discard.slice(-4, -1).map((c) => faceOf(c, s.side)),
  draw_count: s.draw.length,
  discard_count: s.discard.length,
  counts: s.hands.map((h) => h.length),
  out: s.out,
  called: s.uno,
  vulnerable: s.vulnerable,
  pending: s.pending,
  challenge: s.challenge ? { from: s.challenge.from, kind: s.challenge.kind } : null,
  picker: s.picker,
  must_play: s.phase === "drawn" ? Boolean(s.mustPlay) : undefined,
  backs: s.variant === "flip" ? s.hands.map((h) => h.map((c) => backOf(c, s.side))) : undefined,
  draw_back: s.variant === "flip" && s.draw.length ? backOf(s.draw[0], s.side) : undefined,
});

module.exports = {
  VARIANTS,
  LIGHT,
  DARK,
  HAND,
  MERCY,
  DRAWS,
  CHALLENGE,
  TARGETED,
  DECKS,
  faceOf,
  backOf,
  colourOf,
  kindOf,
  isWild,
  pointsOf,
  handPoints,
  alive,
  after,
  playable,
  deal,
  act,
  autoAction,
  publicOf,
};
