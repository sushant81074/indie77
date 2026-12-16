const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Jade Elders: five reels of four rows, twenty lines in a mountain monastery. The jade staff is wild, stacked on the middle reels. Three or more temple bells award 10 free spins with stacked staffs and every win x2. The free spins can be bought.
// Our own game in the style of the linked Legacy of the Sages demo: own name, art and maths.
const BASE = [["ankh", 3], ["eye", 3], ["scarab", 4], ["jar", 4], ["sp", 6], ["ht", 6], ["dm", 7], ["cl", 7]];

module.exports = makeSlot({
  key: "jadeelders",
  name: "Jade Elders",
  rows: 4,
  symbols: [
    { id: "ankh", name: "Elder sage" },
    { id: "eye", name: "Tiger" },
    { id: "scarab", name: "Bonsai" },
    { id: "jar", name: "Incense burner" },
    { id: "sp", name: "Teapot" },
    { id: "ht", name: "Scroll" },
    { id: "dm", name: "Prayer beads" },
    { id: "cl", name: "Lotus" },
    { id: "W", name: "Jade staff" },
    { id: "S", name: "Temple bell" },
  ],
  reels: strips(9542, [...BASE, ["W", 2], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
  lines: LINES_5X4,
  pays: {
    ankh: { 3: 1.5, 4: 4, 5: 15 },
    eye: { 3: 1.2, 4: 3, 5: 10 },
    scarab: { 3: 1, 4: 2.5, 5: 8 },
    jar: { 3: 1, 4: 2.5, 5: 8 },
    sp: { 3: 0.5, 4: 1.2, 5: 4 },
    ht: { 3: 0.5, 4: 1.2, 5: 4 },
    dm: { 3: 0.4, 4: 1, 5: 3 },
    cl: { 3: 0.4, 4: 1, 5: 3 },
  },
  wild: { id: "W", multiplier: 1 },
  scatter: { id: "S", need: 3, free: { spins: { 3: 10 }, reels: strips(9554, [...BASE, ["W", 2, 4]], { W: [1, 2, 3] }), multiplier: 2 } },
  buy: "free",
});
