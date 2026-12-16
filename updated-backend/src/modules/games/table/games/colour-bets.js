const { isOdd, isRed } = require("../cards");

// Side bets on one hand's card: red, black, odd (A,3,5,7,9,J,K) or even.
const colourBets = (side, label) => [
  { key: `${side}_red`, label: `${label} red`, group: side },
  { key: `${side}_black`, label: `${label} black`, group: side },
  { key: `${side}_odd`, label: `${label} odd`, group: side },
  { key: `${side}_even`, label: `${label} even`, group: side },
];

const colourHit = (prop, card) => (prop === "red" ? isRed(card) : prop === "black" ? !isRed(card) : prop === "odd" ? isOdd(card) : !isOdd(card));

/** Exact probabilities from equally likely (or weighted) results: `{ key: { win, push, half } }`. */
const tally = (bets, settle, results) => {
  const totals = Object.fromEntries(bets.map((bet) => [bet.key, { win: 0, push: 0, half: 0 }]));
  let weight = 0;
  for (const { result, w = 1 } of results) {
    weight += w;
    for (const bet of bets) {
      const outcome = settle(bet.key, result);
      if (outcome !== "lose") totals[bet.key][outcome] += w;
    }
  }
  for (const value of Object.values(totals)) for (const k of Object.keys(value)) value[k] /= weight;
  return totals;
};

module.exports = { colourBets, colourHit, tally };
