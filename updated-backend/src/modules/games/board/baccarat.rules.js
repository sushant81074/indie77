const random = require("../../../core/random");

// Baccarat, dealt from a real shoe: the card values, the shoe (shuffle, burn,
// cut card), the punto banco tableau (the house table) and Chemin de fer
// (the player-banked table, where the player may choose on 5 and the banker
// has two free choices). Cards are codes like "AS", "TD", "KH".
//
// Card values: Ace 1, 2-9 face value, 10 and pictures 0; a hand counts its
// total mod 10. Two-card 8 or 9 is a natural: both hands are turned and no
// more cards are drawn.
const RANKS = "A23456789TJQK";
const SUITS = "SHDC";

const valueOf = (card) => {
  const i = RANKS.indexOf(card[0]);
  return i >= 9 ? 0 : i + 1;
};
const totalOf = (cards) => cards.reduce((sum, c) => sum + valueOf(c), 0) % 10;
const isPair = (cards) => cards.length >= 2 && cards[0][0] === cards[1][0];

const shuffle = (cards) => {
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = random.integer(0, i);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
};

/**
 * A new shoe of `decks` decks: shuffled; the first card is turned and as many
 * cards as its value burned (pictures and tens count 10); the cut card goes
 * `cutFromEnd` cards from the end. When it comes out the coup in play is the
 * last of the shoe.
 */
const newShoe = ({ decks = 8, cutFromEnd = 16, cards = null } = {}) => {
  const all = cards ?? shuffle(Array.from({ length: decks }, () => [...SUITS].flatMap((s) => [...RANKS].map((r) => r + s))).flat());
  const first = all[0];
  const burn = 1 + (valueOf(first) || 10);
  return { cards: all, pos: burn, burned: all.slice(0, burn), cut: all.length - cutFromEnd, size: all.length };
};
/** Takes the next card; the shoe is changed in place. */
const draw = (shoe) => {
  if (shoe.pos >= shoe.cards.length) throw new Error("The shoe is empty.");
  const card = shoe.cards[shoe.pos];
  shoe.pos += 1;
  return card;
};
/** Whether the cut card has come out (finish this coup, then a new shoe). */
const cutReached = (shoe) => shoe.pos >= shoe.cut;

// ---- Punto banco (the house table) ----

/** Whether the banker draws, given its total and the player's third card value (null if the player stood). */
const bankerDraws = (banker, third) => {
  if (third == null) return banker <= 5;
  if (banker <= 2) return true;
  if (banker === 3) return third !== 8;
  if (banker === 4) return third >= 2 && third <= 7;
  if (banker === 5) return third >= 4 && third <= 7;
  if (banker === 6) return third === 6 || third === 7;
  return false;
};

const resultOf = (player, banker) => {
  const p = totalOf(player);
  const b = totalOf(banker);
  return {
    cards: { player, banker },
    totals: { player: p, banker: b },
    winner: p > b ? "player" : b > p ? "banker" : "tie",
    pairs: { player: isPair(player), banker: isPair(banker) },
    natural: totalOf(player.slice(0, 2)) >= 8 || totalOf(banker.slice(0, 2)) >= 8,
  };
};

/** One coup of punto banco from the shoe: dealt player, banker, player, banker, then the tableau. */
const puntoBanco = (shoe) => {
  const player = [];
  const banker = [];
  player.push(draw(shoe));
  banker.push(draw(shoe));
  player.push(draw(shoe));
  banker.push(draw(shoe));
  if (totalOf(player) < 8 && totalOf(banker) < 8) {
    let third = null;
    if (totalOf(player) <= 5) {
      player.push(draw(shoe));
      third = valueOf(player[2]);
    }
    if (bankerDraws(totalOf(banker), third)) banker.push(draw(shoe));
  }
  return resultOf(player, banker);
};

// Fixed payouts at the house table: what a winning bet returns, stake included.
// Banker pays even money less 5%; a tie returns Player and Banker bets.
const PAYOUTS = { player: 2, banker: 1.95, tie: 9, player_pair: 12, banker_pair: 12 };
/** "win" | "push" | "lose" for a bet on the house table. */
const settleBet = (key, r) => {
  if (key === "player" || key === "banker") return r.winner === key ? "win" : r.winner === "tie" ? "push" : "lose";
  if (key === "tie") return r.winner === "tie" ? "win" : "lose";
  if (key === "player_pair") return r.pairs.player ? "win" : "lose";
  if (key === "banker_pair") return r.pairs.banker ? "win" : "lose";
  throw new Error(`Unknown bet ${key}`);
};

// ---- Chemin de fer ----
//
// The coup is played in steps because two of them are decisions: the player
// (the punter with the biggest stake) may draw or stand on 5, and the banker
// chooses at 3 against a third card of 9 and at 5 against a 4. Otherwise
// both follow the table: the player draws on 0-4 and stands on 6-7; the
// banker as below. A choice not made in time is played as punto banco would.

/** The banker's rule: "draw" | "stand" | "choice". */
const chemmyBanker = (banker, third) => {
  if (third == null) return banker <= 5 ? "draw" : "stand";
  if (banker <= 2) return "draw";
  if (banker === 3) return third === 8 ? "stand" : third === 9 ? "choice" : "draw";
  if (banker === 4) return third >= 2 && third <= 7 ? "draw" : "stand";
  if (banker === 5) return third === 4 ? "choice" : third >= 5 && third <= 7 ? "draw" : "stand";
  if (banker === 6) return third === 6 || third === 7 ? "draw" : "stand";
  return "stand";
};

/** Deals a Chemin de fer coup: four cards, then either the end (a natural) or the player's step. */
const chemmyStart = (shoe) => {
  const player = [draw(shoe)];
  const banker = [draw(shoe)];
  player.push(draw(shoe));
  banker.push(draw(shoe));
  const c = { player, banker, third: null, step: "player", done: false, result: null };
  if (totalOf(player) >= 8 || totalOf(banker) >= 8) return finishChemmy(c);
  return chemmyAdvance(c, shoe);
};

const finishChemmy = (c) => ({ ...c, step: "done", done: true, result: resultOf(c.player, c.banker) });

/** Plays every step that needs no decision; stops at a decision ("player" on 5, "banker" on a choice) or the end. */
const chemmyAdvance = (c, shoe) => {
  let s = c;
  if (s.step === "player") {
    const p = totalOf(s.player);
    if (p === 5) return s;
    if (p <= 4) {
      s = { ...s, player: [...s.player, draw(shoe)] };
      s.third = valueOf(s.player[2]);
    }
    s = { ...s, step: "banker" };
  }
  if (s.step === "banker") {
    const rule = chemmyBanker(totalOf(s.banker), s.third);
    if (rule === "choice") return s;
    if (rule === "draw") s = { ...s, banker: [...s.banker, draw(shoe)] };
    return finishChemmy(s);
  }
  return s;
};

/** What the player (on 5) or the banker (on a choice) may do now, or null. */
const chemmyChoice = (c) => {
  if (c.done) return null;
  if (c.step === "player") return { who: "player", options: ["draw", "stand"], default: "draw" };
  return { who: "banker", options: ["draw", "stand"], default: bankerDraws(totalOf(c.banker), c.third) ? "draw" : "stand" };
};

/** The decision at the current step: "draw" or "stand". */
const chemmyDecide = (c, who, decision, shoe) => {
  const choice = chemmyChoice(c);
  if (!choice || choice.who !== who) throw Object.assign(new Error("There's nothing for you to decide."), { rule: true });
  if (!["draw", "stand"].includes(decision)) throw Object.assign(new Error("Draw or stand."), { rule: true });
  if (who === "player") {
    let s = { ...c, step: "banker" };
    if (decision === "draw") {
      s = { ...s, player: [...c.player, draw(shoe)] };
      s.third = valueOf(s.player[2]);
    }
    return chemmyAdvance(s, shoe);
  }
  return finishChemmy(decision === "draw" ? { ...c, banker: [...c.banker, draw(shoe)] } : c);
};

/** What everyone may see of a coup in play (all cards are dealt face up). */
const chemmyPublic = (c) =>
  c && {
    player: c.player,
    banker: c.banker,
    totals: { player: totalOf(c.player), banker: totalOf(c.banker) },
    step: c.step,
    done: c.done,
    result: c.result,
  };

module.exports = {
  RANKS,
  SUITS,
  valueOf,
  totalOf,
  isPair,
  newShoe,
  draw,
  cutReached,
  bankerDraws,
  puntoBanco,
  PAYOUTS,
  settleBet,
  chemmyBanker,
  chemmyStart,
  chemmyAdvance,
  chemmyChoice,
  chemmyDecide,
  chemmyPublic,
  resultOf,
};
