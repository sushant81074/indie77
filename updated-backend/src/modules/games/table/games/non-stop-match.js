const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Non Stop Match: one card to Home and one to Away from 8 decks (416 cards,
// 32 of each value; 2 low, Ace high). The higher card wins. Bets: Home,
// Away (half back on a draw) and Draw. Each round's two cards come from a
// full shoe, so the chances never drift: a draw is 32·31 / (416·415).
// Home and Away pay (rtp - P(draw)/2) / P(win) (x1.93 at 93%), Draw pays
// rtp / P(draw) (x12.45).
const DECK = 416;
const RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
const SUITS = ["spades", "hearts", "clubs", "diamonds"];
const cardOf = (i) => ({ rank: i % 13, suit: SUITS[Math.floor(i / 13) % 4] });
const bets = [
  { key: "home", label: "Home", group: "main" },
  { key: "draw", label: "Draw", group: "main" },
  { key: "away", label: "Away", group: "main" },
];
const winnerOf = (h, a) => (h > a ? "home" : a > h ? "away" : "draw");
const settle = (key, r) => (r.winner === key ? "win" : r.winner === "draw" ? "half" : "lose");

// Every pair of values with its exact weight (same value: 32·31, else 32·32).
const PAIRS = [];
for (let h = 0; h < 13; h += 1) for (let a = 0; a < 13; a += 1) PAIRS.push({ result: { winner: winnerOf(h, a) }, w: h === a ? 32 * 31 : 32 * 32 });

module.exports = {
  key: "nonstopmatch",
  name: "Non Stop Match",
  group: "cards",
  defaults: { betting_seconds: 12 },
  bets,
  deal: () => {
    const i = random.integer(0, DECK - 1);
    let j = random.integer(0, DECK - 2);
    if (j >= i) j += 1;
    const home = cardOf(i);
    const away = cardOf(j);
    return { home: { rank: RANKS[home.rank], suit: home.suit }, away: { rank: RANKS[away.rank], suit: away.suit }, winner: winnerOf(home.rank, away.rank) };
  },
  // A draw is a push-like half on Home / Away: counted as "half".
  settle: (key, r) => (key === "draw" ? (r.winner === "draw" ? "win" : "lose") : settle(key, r)),
  probabilities: () => tally(bets, (key, r) => (key === "draw" ? (r.winner === "draw" ? "win" : "lose") : settle(key, r)), PAIRS),
  outcomes: bets.map((b) => ({ key: b.key, label: `${b.label} wins`, test: (r) => r.winner === b.key })),
  revealMs: () => 4200,
  RANKS,
};
