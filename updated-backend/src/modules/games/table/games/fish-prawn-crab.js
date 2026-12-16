const random = require("../../../../core/random");
const { tally } = require("./colour-bets");

// Fish Prawn Crab: three dice, each with six symbols (fish, prawn, crab,
// rooster, gourd, tiger). 21 bet areas:
//   one symbol   wins when it shows on any die and pays more the more dice
//                show it: (matches + 1) / 2 times the odds, set so the bet
//                returns exactly `rtp` (x2.02, x3.03, x4.04 at 93%);
//   two symbols  (15 pairs) win when both show (30 in 216).
const SYMBOLS = ["fish", "prawn", "crab", "rooster", "gourd", "tiger"];
const NAMES = { fish: "Fish", prawn: "Prawn", crab: "Crab", rooster: "Rooster", gourd: "Gourd", tiger: "Tiger" };
// P(one match) 75/216, two 15/216, three 1/216: paid 1, 1.5 and 2 times the odds.
const SINGLE_CHANCE = (75 * 1 + 15 * 1.5 + 1 * 2) / 216;
const PAIR_CHANCE = 30 / 216;
const PAIRS = [];
for (let i = 0; i < 6; i += 1) for (let j = i + 1; j < 6; j += 1) PAIRS.push([SYMBOLS[i], SYMBOLS[j]]);
const bets = [
  ...SYMBOLS.map((s) => ({ key: `s-${s}`, label: NAMES[s], group: "single" })),
  ...PAIRS.map(([a, b]) => ({ key: `p-${a}-${b}`, label: `${NAMES[a]} + ${NAMES[b]}`, group: "pair" })),
];
const matchesOf = (symbol, dice) => dice.filter((d) => d === symbol).length;
const hit = (key, r) => {
  const parts = key.split("-");
  return parts[0] === "s" ? r.dice.includes(parts[1]) : r.dice.includes(parts[1]) && r.dice.includes(parts[2]);
};
const ALL = [];
for (const a of SYMBOLS) for (const b of SYMBOLS) for (const c of SYMBOLS) ALL.push({ result: { dice: [a, b, c] } });

module.exports = {
  key: "fishprawncrab",
  name: "Fish Prawn Crab",
  group: "lottery",
  defaults: { betting_seconds: 15 },
  bets,
  deal: () => {
    const dice = [0, 1, 2].map(() => SYMBOLS[random.integer(0, 5)]);
    return { dice, winner: dice.join("-") };
  },
  settle: (key, r) => (hit(key, r) ? "win" : "lose"),
  payFactor: (key, r) => (key.startsWith("s-") ? (matchesOf(key.slice(2), r.dice) + 1) / 2 : 1),
  maxFactor: (key) => (key.startsWith("s-") ? 2 : 1),
  chanceOf: (key) => (key.startsWith("s-") ? SINGLE_CHANCE : PAIR_CHANCE),
  probabilities: () => tally(bets, (k, r) => (hit(k, r) ? "win" : "lose"), ALL),
  outcomes: SYMBOLS.map((s) => ({ key: s, label: `${NAMES[s]} shows`, test: (r) => r.dice.includes(s) })),
  revealMs: () => 6000,
  SYMBOLS,
  matchesOf,
};
