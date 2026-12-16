const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Goal Penalty: every round one penalty is taken. Bet within the 10 seconds
// on Goal, Save or Out; each happens 1 time in 3 and pays rtp x 3 (x2.79
// at 93%). Chips on several outcomes spread the risk. The kick's direction
// (and the keeper's dive) is drawn for the replay.
const OUTCOMES = ["goal", "save", "out"];
const bets = [
  { key: "goal", label: "Goal", group: "main" },
  { key: "save", label: "Save", group: "main" },
  { key: "out", label: "Out", group: "main" },
];
const AIMS = ["left-low", "left-high", "centre-low", "centre-high", "right-low", "right-high"];

const summarize = (outcome) => {
  const aim = AIMS[random.integer(0, AIMS.length - 1)];
  // A save means the keeper guessed the side; a goal, the wrong side; out, any dive.
  const side = aim.split("-")[0];
  const sides = ["left", "centre", "right"];
  const dive = outcome === "save" ? side : sides.filter((s) => s !== side)[random.integer(0, 1)];
  return { outcome, aim, dive, winner: outcome };
};

module.exports = {
  key: "goalpenalty",
  name: "Goal Penalty",
  group: "instant",
  defaults: { betting_seconds: 10 },
  bets,
  deal: () => summarize(OUTCOMES[random.integer(0, 2)]),
  settle: (key, result) => (key === result.outcome ? "win" : "lose"),
  probabilities: () => tally(bets, (key, r) => (key === r.outcome ? "win" : "lose"), OUTCOMES.map((o) => ({ result: { outcome: o } }))),
  outcomes: bets.map((b) => ({ key: b.key, label: b.label, test: (r) => r.outcome === b.key })),
  revealMs: () => 4200,
};
