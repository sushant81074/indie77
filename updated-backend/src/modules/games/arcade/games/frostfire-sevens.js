const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Frostfire Sevens: five reels, ten lines of frozen and burning sevens. Three or more snow stars award free spins in which every win pays three times. Six or more frost coins start Hold & Win, with the Mini, Minor and Major jackpots among the coins and the Grand for a full screen.
// Our own game in the style of the linked Winter Hot Sevens demo: own name, art and maths.
module.exports = makeSlot({
  key: "frostfiresevens",
  name: "Frostfire Sevens",
  symbols: [
    { id: "s3", name: "Triple seven" },
    { id: "s2", name: "Double seven" },
    { id: "s1", name: "Seven" },
    { id: "bar", name: "Bar" },
    { id: "bl", name: "Bell" },
    { id: "pl", name: "Plum" },
    { id: "lm", name: "Lemon" },
    { id: "ch", name: "Cherry" },
    { id: "W", name: "Wild" },
    { id: "S", name: "Snow star" },
    { id: "C", name: "Frost coin" },
  ],
  reels: strips(2768, [["s3", 1], ["s2", 2], ["s1", 3], ["bar", 3], ["bl", 3], ["pl", 4], ["lm", 5], ["ch", 5], ["W", 1], ["S", 1], ["C", 1, 3, [0, 2, 4]], ["C", 1, 2, [1, 3]], ["C", 1, 1, [0, 4]]], { W: [1, 2, 3] }),
  lines: LINES_5X3,
  pays: {
    s3: { 3: 3, 4: 8, 5: 20 },
    s2: { 3: 2, 4: 5, 5: 12 },
    s1: { 3: 1.5, 4: 4, 5: 10 },
    bar: { 3: 1.2, 4: 3, 5: 8 },
    bl: { 3: 1, 4: 2.5, 5: 6 },
    pl: { 3: 0.6, 4: 1.5, 5: 4 },
    lm: { 3: 0.5, 4: 1.2, 5: 3 },
    ch: { 3: 0.5, 4: 1.2, 5: 3 },
  },
  groups: [{ key: "any7", name: "Any sevens", members: ["s1", "s2", "s3"], pays: { 3: 1, 4: 2.5, 5: 6 } }],
  wild: { id: "W", multiplier: 1 },
  scatter: { id: "S", need: 3, free: { spins: { 3: 6 }, multiplier: 3 } },
  coin: {
    id: "C",
    need: 6,
    respins: 3,
    chance: 0.055,
    grand: 100,
    values: [
      { v: 0.5, w: 34 },
      { v: 1, w: 30 },
      { v: 2, w: 18 },
      { v: 3, w: 10 },
      { v: 5, w: 5 },
      { v: 8, w: 3, tag: "mini" },
      { v: 12, w: 2, tag: "minor" },
      { v: 20, w: 1, tag: "major" },
    ],
  },
});
