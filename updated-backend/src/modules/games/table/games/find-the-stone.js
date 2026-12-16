const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Find the Stone: three players across the table hold out six closed fists
// (two each); one of them hides the stone. While the round takes bets,
// players put chips in front of any hands; when it closes the fists open.
// Each hand holds the stone 1 time in 6, so a hand pays rtp x 6 (x5.58 at
// 93%). Chips on several hands spread the risk.
const HANDS = 6;
const bets = Array.from({ length: HANDS }, (_, i) => ({ key: `hand${i + 1}`, label: `Hand ${i + 1}`, group: "main" }));

const summarize = (stone) => ({ stone, winner: `hand${stone + 1}` });

module.exports = {
  key: "findthestone",
  name: "Find the Stone",
  group: "mines",
  bets,
  deal: () => summarize(random.integer(0, HANDS - 1)),
  settle: (key, result) => (key === result.winner ? "win" : "lose"),
  probabilities: () => tally(bets, (key, result) => (key === result.winner ? "win" : "lose"), Array.from({ length: HANDS }, (_, i) => ({ result: summarize(i) }))),
  outcomes: bets.map((b, i) => ({ key: b.key, label: b.label, test: (r) => r.stone === i })),
  revealMs: () => 4200,
};
