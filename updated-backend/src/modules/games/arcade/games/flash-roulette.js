const { numberWheel, setKey, uniq } = require("./number-wheel");

// Flash Roulette: a wheel of 13 slots, 0 to 12, and a small table of four
// streets (1-3, 4-6, 7-9, 10-12) with 0 beside them. Bets: a number,
// split, street, corner, "three" (0-1-2 or 0-2-3), "four" (0-1-2-3), column
// (1-4-7-10 ...: "2 to 1"), six line (1-6, 4-9, 7-12), Red / Black, Odd /
// Even. Each pays rtp / (its numbers / 13); 0 loses every outside bet.
const RED = [1, 3, 5, 8, 10, 12];
const all = Array.from({ length: 12 }, (_, i) => i + 1);
const at = (street, row) => street * 3 + row + 1; // street 0-3, row 0-2
const bets = [];
for (let n = 0; n <= 12; n += 1) bets.push({ key: setKey([n]), label: String(n), group: "number", numbers: [n] });
for (let s = 0; s < 4; s += 1) {
  for (let r = 0; r < 3; r += 1) {
    if (r < 2) bets.push({ key: setKey([at(s, r), at(s, r + 1)]), label: `${at(s, r)}/${at(s, r + 1)}`, group: "split", numbers: [at(s, r), at(s, r + 1)] });
    if (s < 3) bets.push({ key: setKey([at(s, r), at(s + 1, r)]), label: `${at(s, r)}/${at(s + 1, r)}`, group: "split", numbers: [at(s, r), at(s + 1, r)] });
    if (r < 2 && s < 3) {
      const four = [at(s, r), at(s, r + 1), at(s + 1, r), at(s + 1, r + 1)];
      bets.push({ key: setKey(four), label: four.join("-"), group: "corner", numbers: four });
    }
  }
  const street = [at(s, 0), at(s, 1), at(s, 2)];
  bets.push({ key: setKey(street), label: `${street[0]}-${street[2]}`, group: "street", numbers: street });
  if (s < 3) {
    const six = [...street, at(s + 1, 0), at(s + 1, 1), at(s + 1, 2)];
    bets.push({ key: setKey(six), label: `${six[0]}-${six[5]}`, group: "line", numbers: six });
  }
}
for (let r = 0; r < 3; r += 1) {
  const col = [0, 1, 2, 3].map((s) => at(s, r));
  bets.push({ key: setKey(col), label: `Column ${r + 1}`, group: "column", numbers: col });
}
for (let r = 1; r <= 3; r += 1) bets.push({ key: setKey([0, r]), label: `0/${r}`, group: "split", numbers: [0, r] });
bets.push(
  { key: setKey([0, 1, 2]), label: "0-1-2", group: "three", numbers: [0, 1, 2] },
  { key: setKey([0, 2, 3]), label: "0-2-3", group: "three", numbers: [0, 2, 3] },
  { key: setKey([0, 1, 2, 3]), label: "0-1-2-3", group: "four", numbers: [0, 1, 2, 3] },
  { key: "red", label: "Red", group: "outside", numbers: RED },
  { key: "black", label: "Black", group: "outside", numbers: all.filter((n) => !RED.includes(n)) },
  { key: "odd", label: "Odd", group: "outside", numbers: all.filter((n) => n % 2) },
  { key: "even", label: "Even", group: "outside", numbers: all.filter((n) => n % 2 === 0) },
);

module.exports = numberWheel({
  key: "flashroulette",
  name: "Flash Roulette",
  numbers: [0, ...all],
  bets: uniq(bets),
  colours: Object.fromEntries([[0, "green"], ...all.map((n) => [n, RED.includes(n) ? "red" : "black"])]),
  // Clockwise from 0, as on the original wheel.
  order: [0, 8, 7, 3, 11, 1, 9, 5, 4, 10, 6, 12, 2],
});
