const random = require("../../../../core/random");

// Penalty Roulette: a penalty is struck at a goal marked with 24 numbered
// spots, half blue and half yellow; the shot can also miss the goal or be
// saved. All 26 outcomes are equally likely. Bets: a number (1 in 26),
// 1st / 2nd / 3rd 8, 1-12 / 13-24, Blue / Yellow, Odd / Even (each covering
// 8 or 12 numbers), Miss, Save. Each pays rtp / its exact chance; a miss
// or a save loses every number bet.
const NUMBERS = Array.from({ length: 24 }, (_, i) => i + 1);
// Blue and yellow alternate by rows of the goal (rows of 6).
const BLUE = NUMBERS.filter((n) => Math.floor((n - 1) / 6) % 2 === 0 ? n % 2 === 1 : n % 2 === 0);
const OUTCOMES = [...NUMBERS, "miss", "save"];
const groups = {
  "8-1": NUMBERS.slice(0, 8),
  "8-2": NUMBERS.slice(8, 16),
  "8-3": NUMBERS.slice(16, 24),
  low: NUMBERS.slice(0, 12),
  high: NUMBERS.slice(12),
  blue: BLUE,
  yellow: NUMBERS.filter((n) => !BLUE.includes(n)),
  odd: NUMBERS.filter((n) => n % 2),
  even: NUMBERS.filter((n) => n % 2 === 0),
  miss: ["miss"],
  save: ["save"],
};
const covers = (k) => (/^n(\d+)$/.test(k) ? [Number(k.slice(1))] : groups[k]);
const valid = (k) => (/^n(\d+)$/.test(k) ? NUMBERS.includes(Number(k.slice(1))) : Object.hasOwn(groups, k));
const LABELS = { "8-1": "1st 8", "8-2": "2nd 8", "8-3": "3rd 8", low: "1 to 12", high: "13 to 24", blue: "Blue", yellow: "Yellow", odd: "Odd", even: "Even", miss: "Miss", save: "Save" };

module.exports = {
  key: "penaltyroulette",
  name: "Penalty Roulette",
  kind: "slip",
  maxBets: 40,
  info: () => ({ blue: BLUE, outcomes: OUTCOMES.length }),
  choices: (rtp) => [...NUMBERS.map((n) => `n${n}`), ...Object.keys(groups)].map((k) => ({ key: k, label: LABELS[k] ?? `#${k.slice(1)}`, chance: covers(k).length / 26, odds: (rtp * 26) / covers(k).length })),
  validChoice: valid,
  odds: (k, rtp) => (rtp * 26) / covers(k).length,
  draw: () => {
    const outcome = OUTCOMES[random.integer(0, OUTCOMES.length - 1)];
    return { outcome };
  },
  hits: (k, d) => covers(k).includes(d.outcome),
  outcomes: () => OUTCOMES.map((outcome) => ({ result: { outcome }, w: 1 })),
  BLUE,
  covers,
};
