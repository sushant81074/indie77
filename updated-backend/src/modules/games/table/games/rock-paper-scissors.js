const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Rock Paper Scissors: every 10 seconds the house throws rock, paper or
// scissors. Bet on your move: a win pays (rtp - 1/6) x 3 (x2.29 at 93%), a
// tie returns half the stake and a loss nothing, so each bet returns
// exactly `rtp`.
const MOVES = ["rock", "paper", "scissors"];
const BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };
const bets = MOVES.map((m) => ({ key: m, label: m[0].toUpperCase() + m.slice(1), group: "move" }));
const outcome = (key, r) => (key === r.house ? "half" : BEATS[key] === r.house ? "win" : "lose");

module.exports = {
  key: "rps",
  name: "Rock Paper Scissors",
  group: "lottery",
  defaults: { betting_seconds: 10 },
  bets,
  deal: () => {
    const house = MOVES[random.integer(0, 2)];
    return { house, winner: house };
  },
  settle: outcome,
  probabilities: () => tally(bets, outcome, MOVES.map((house) => ({ result: { house } }))),
  outcomes: MOVES.map((m) => ({ key: m, label: `House throws ${m}`, test: (r) => r.house === m })),
  revealMs: () => 4000,
};
