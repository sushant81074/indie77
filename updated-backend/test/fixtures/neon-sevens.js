const { makeSlot } = require("../../src/modules/games/arcade/slot-kit");

// Neon Sevens: a three-reel fruit machine with five lines (three rows and
// both diagonals). Three of a kind pays; any three sevens pay too. A fourth
// reel carries a multiplier (x1, x2 or x3) for the spin's wins.
const strip = (text) => text.split(" ");

module.exports = makeSlot({
  key: "neonsevens",
  name: "Neon Sevens",
  symbols: [
    { id: "r7", name: "Red seven" },
    { id: "b7", name: "Blue seven" },
    { id: "bar", name: "Bar" },
    { id: "bl", name: "Bell" },
    { id: "pl", name: "Plum" },
    { id: "lm", name: "Lemon" },
    { id: "ch", name: "Cherry" },
  ],
  reels: [
    strip("ch ch lm pl bar lm ch bl pl lm b7 ch pl lm bar ch bl lm r7 pl ch lm pl bl"),
    strip("lm ch pl ch bl lm pl bar ch lm r7 pl ch lm bl pl ch b7 lm ch bar pl lm bl"),
    strip("pl lm ch bl ch lm bar pl ch lm b7 ch pl bl lm ch pl r7 lm bar ch pl lm bl"),
  ],
  lines: [
    [1, 1, 1],
    [0, 0, 0],
    [2, 2, 2],
    [0, 1, 2],
    [2, 1, 0],
  ],
  pays: {
    r7: { 3: 40 },
    b7: { 3: 25 },
    bar: { 3: 15 },
    bl: { 3: 8 },
    pl: { 3: 4 },
    lm: { 3: 2 },
    ch: { 3: 2 },
  },
  groups: [{ key: "any7", name: "Any sevens", members: ["r7", "b7"], pays: { 3: 12 } }],
  multiplierReel: [
    { m: 1, w: 70 },
    { m: 2, w: 22 },
    { m: 3, w: 8 },
  ],
});
