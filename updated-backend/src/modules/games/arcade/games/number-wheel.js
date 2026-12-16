const random = require("../../../../core/random");

/**
 * A single-player roulette on `numbers` equally likely pockets, betting on
 * any of `bets` (each a set of numbers, keyed "n-1.2.4.5" or by a name).
 * Several bets go on one spin; each pays rtp / its exact chance
 * (count / pockets). Mini Roulette (1-12) and Flash Roulette (0-12).
 */
const numberWheel = ({ key, name, numbers, bets, colours, order }) => {
  const N = numbers.length;
  const byKey = new Map(bets.map((b) => [b.key, b]));
  const chance = (k) => byKey.get(k).numbers.length / N;
  return {
    key,
    name,
    kind: "slip",
    maxBets: 40,
    info: () => ({ numbers, colours, order }),
    choices: (rtp) => bets.map((b) => ({ key: b.key, label: b.label, group: b.group, numbers: b.numbers, chance: chance(b.key), odds: rtp / chance(b.key) })),
    validChoice: (k) => byKey.has(k),
    odds: (k, rtp) => rtp / chance(k),
    draw: () => ({ number: numbers[random.integer(0, N - 1)] }),
    hits: (k, d) => byKey.get(k).numbers.includes(d.number),
    outcomes: () => numbers.map((number) => ({ result: { number }, w: 1 })),
    chance,
    bets,
  };
};

const setKey = (list) => `n-${[...list].sort((a, b) => a - b).join(".")}`;
const uniq = (list) => {
  const seen = new Set();
  return list.filter((b) => (seen.has(b.key) ? false : seen.add(b.key)));
};

module.exports = { numberWheel, setKey, uniq };
