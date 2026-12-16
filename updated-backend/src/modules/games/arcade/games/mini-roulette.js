const { numberWheel, setKey, uniq } = require("./number-wheel");

// Mini Roulette: 12 numbers, no zero, on a table of two rows (evens on top:
// 2 4 6 8 10 12, odds below: 1 3 5 7 9 11). Bets: a number (1 in 12), a
// split of two neighbours (1 in 6), a corner of four (1 in 3), a column
// pair, the rows (Even / Odd), Red / Black, 1-6 and 7-12 (1 in 2).
const RED = [1, 3, 5, 8, 10, 12];
const TOP = [2, 4, 6, 8, 10, 12];
const BOTTOM = [1, 3, 5, 7, 9, 11];
const bets = [];
for (let n = 1; n <= 12; n += 1) bets.push({ key: setKey([n]), label: String(n), group: "number", numbers: [n] });
for (let i = 0; i < 6; i += 1) {
  bets.push({ key: setKey([TOP[i], BOTTOM[i]]), label: `${BOTTOM[i]}/${TOP[i]}`, group: "split", numbers: [BOTTOM[i], TOP[i]] });
  if (i < 5) {
    bets.push({ key: setKey([TOP[i], TOP[i + 1]]), label: `${TOP[i]}/${TOP[i + 1]}`, group: "split", numbers: [TOP[i], TOP[i + 1]] });
    bets.push({ key: setKey([BOTTOM[i], BOTTOM[i + 1]]), label: `${BOTTOM[i]}/${BOTTOM[i + 1]}`, group: "split", numbers: [BOTTOM[i], BOTTOM[i + 1]] });
    const four = [TOP[i], TOP[i + 1], BOTTOM[i], BOTTOM[i + 1]];
    bets.push({ key: setKey(four), label: `${BOTTOM[i]}-${TOP[i + 1]}`, group: "corner", numbers: four });
  }
}
const all = Array.from({ length: 12 }, (_, i) => i + 1);
bets.push(
  { key: "even", label: "Even", group: "outside", numbers: TOP },
  { key: "odd", label: "Odd", group: "outside", numbers: BOTTOM },
  { key: "red", label: "Red", group: "outside", numbers: RED },
  { key: "black", label: "Black", group: "outside", numbers: all.filter((n) => !RED.includes(n)) },
  { key: "low", label: "1-6", group: "outside", numbers: all.filter((n) => n <= 6) },
  { key: "high", label: "7-12", group: "outside", numbers: all.filter((n) => n >= 7) },
);

module.exports = numberWheel({
  key: "miniroulette",
  name: "Mini Roulette",
  numbers: all,
  bets: uniq(bets),
  colours: Object.fromEntries(all.map((n) => [n, RED.includes(n) ? "red" : "black"])),
  // Wheel order (as on the original's wheel).
  order: [2, 8, 7, 3, 11, 1, 6, 5, 4, 10, 9, 12],
});
