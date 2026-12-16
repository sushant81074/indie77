const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Poker King: a wheel of the twelve court cards, J, Q and K in each of the
// four suits. Two teams: RED (hearts, diamonds) and BLUE (spades, clubs).
// Bet on a card (1 in 12), a rank (1 in 3), a suit (1 in 4) or a team
// (1 in 2); each pays rtp / its chance: x11.16, x2.79, x3.72, x1.86 at 93%.
const RANKS = ["J", "Q", "K"];
const SUITS = ["s", "h", "c", "d"];
const SUIT_NAMES = { s: "Spades", h: "Hearts", c: "Clubs", d: "Diamonds" };
const RANK_NAMES = { J: "Jack", Q: "Queen", K: "King" };
const teamOf = (suit) => (suit === "h" || suit === "d" ? "red" : "blue");
// Round the wheel: suits alternate colour, ranks rotate.
const ORDER = [];
for (let i = 0; i < 12; i += 1) ORDER.push(`${RANKS[i % 3]}${SUITS[i % 4]}`);
const bets = [
  { key: "red", label: "Red team", group: "team" },
  { key: "blue", label: "Blue team", group: "team" },
  ...RANKS.map((r) => ({ key: `r-${r}`, label: RANK_NAMES[r], group: "rank" })),
  ...SUITS.map((s) => ({ key: `s-${s}`, label: SUIT_NAMES[s], group: "suit" })),
  ...ORDER.map((c) => ({ key: `c-${c}`, label: `${RANK_NAMES[c[0]]} of ${SUIT_NAMES[c[1]]}`, group: "card" })),
];
const summary = (segment) => {
  const card = ORDER[segment];
  return { segment, card, rank: card[0], suit: card[1], team: teamOf(card[1]), winner: card };
};
const hit = (key, r) => {
  if (key === "red" || key === "blue") return r.team === key;
  const [kind, v] = key.split("-");
  return kind === "r" ? r.rank === v : kind === "s" ? r.suit === v : r.card === v;
};
const settle = (key, r) => (hit(key, r) ? "win" : "lose");

module.exports = {
  key: "pokerking",
  name: "Poker King",
  group: "cards",
  defaults: { betting_seconds: 15 },
  bets,
  info: () => ({ order: ORDER }),
  deal: () => summary(random.integer(0, 11)),
  settle,
  probabilities: () => tally(bets, settle, ORDER.map((_, i) => ({ result: summary(i) }))),
  outcomes: ORDER.map((c) => ({ key: c, label: `${RANK_NAMES[c[0]]} of ${SUIT_NAMES[c[1]]}`, test: (r) => r.card === c })),
  revealMs: () => 6500,
  ORDER,
};
