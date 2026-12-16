const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// A 15-pocket roll shared by Spin Strike and Double Roll: pocket 0 is the
// jackpot colour, 1-7 the first colour and 8-14 the second. Each round the
// wheel stops on one pocket; a colour bet pays rtp / its chance (1/15 for
// the jackpot colour, 7/15 for the others).
const ORDER = [0, 11, 5, 10, 6, 9, 7, 8, 1, 14, 2, 13, 3, 12, 4];

const colourRoll = ({ key, name, colours, labels, bettingSeconds = 15, revealMs = 7500 }) => {
  const [jackpot, first, second] = colours;
  const colourOf = (n) => (n === 0 ? jackpot : n <= 7 ? first : second);
  const bets = [first, jackpot, second].map((c) => ({ key: c, label: labels[c], group: "main" }));
  return {
    key,
    name,
    group: "lottery",
    defaults: { betting_seconds: bettingSeconds },
    bets,
    deal: () => {
      const pocket = random.integer(0, 14);
      return { pocket, colour: colourOf(pocket), winner: colourOf(pocket), order: ORDER };
    },
    settle: (k, result) => (k === result.colour ? "win" : "lose"),
    probabilities: () =>
      tally(
        bets,
        (k, r) => (k === r.colour ? "win" : "lose"),
        Array.from({ length: 15 }, (_, n) => ({ result: { colour: colourOf(n) } })),
      ),
    outcomes: bets.map((b) => ({ key: b.key, label: b.label, test: (r) => r.colour === b.key })),
    revealMs: () => revealMs,
    colourOf,
    ORDER,
  };
};

module.exports = { colourRoll, ORDER };
