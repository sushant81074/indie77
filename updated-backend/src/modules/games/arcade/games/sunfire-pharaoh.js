const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Sunfire Pharaoh: five reels of four rows, twenty lines on the Nile. The
// golden mask is wild on reels 2 to 4. Three or more sun discs anywhere
// award 10 free spins in which the mask lands in stacks of four and every
// win pays double. The free spins can be bought.
const BASE = [["ankh", 3], ["eye", 3], ["scarab", 4], ["jar", 4], ["sp", 6], ["ht", 6], ["dm", 7], ["cl", 7]];

module.exports = makeSlot({
  key: "sunfirepharaoh",
  name: "Sunfire Pharaoh",
  rows: 4,
  symbols: [
    { id: "ankh", name: "Ankh" },
    { id: "eye", name: "Sacred eye" },
    { id: "scarab", name: "Scarab" },
    { id: "jar", name: "Canopic jar" },
    { id: "sp", name: "Papyrus scroll" },
    { id: "ht", name: "Lotus" },
    { id: "dm", name: "Crook and flail" },
    { id: "cl", name: "Cat statue" },
    { id: "W", name: "Golden mask" },
    { id: "S", name: "Sun disc" },
  ],
  reels: strips(7401, [...BASE, ["W", 2], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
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
  scatter: { id: "S", need: 3, free: { spins: { 3: 10 }, reels: strips(7413, [...BASE, ["W", 2, 4]], { W: [1, 2, 3] }), multiplier: 2 } },
  buy: "free",
});
