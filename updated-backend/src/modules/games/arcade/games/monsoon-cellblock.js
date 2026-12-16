const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Monsoon Cellblock: five reels, ten lines in a jungle prison in the rainy season. The tiger is
// wild on reels 2 to 4 and lands three high. Three or more lotus flowers award 10 free spins on
// reels with more tigers, where a tiger's win pays x3. The free spins can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "monsooncellblock",
  name: "Monsoon Cellblock",
  symbols: [
    { id: "H1", name: "Prison boss" },
    { id: "H2", name: "Tuk-tuk" },
    { id: "H3", name: "Temple bell" },
    { id: "H4", name: "Boxing gloves" },
    { id: "L1", name: "Cockroach" },
    { id: "L2", name: "Chilli" },
    { id: "L3", name: "Tattoo gun" },
    { id: "L4", name: "Padlock" },
    { id: "W", name: "Tiger" },
    { id: "S", name: "Lotus" },
  ],
  reels: strips(9151, [...BASE, ["W", 1, 3], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
  lines: LINES_5X3,
  pays: {
    H1: { 3: 2, 4: 5, 5: 15 },
    H2: { 3: 1.5, 4: 4, 5: 12 },
    H3: { 3: 1.2, 4: 3, 5: 10 },
    H4: { 3: 1, 4: 2.5, 5: 8 },
    L1: { 3: 0.5, 4: 1.2, 5: 4 },
    L2: { 3: 0.5, 4: 1.2, 5: 4 },
    L3: { 3: 0.4, 4: 1, 5: 3 },
    L4: { 3: 0.4, 4: 1, 5: 3 },
  },
  wild: { id: "W", multiplier: 1 },
  scatter: { id: "S", need: 3, free: { spins: { 3: 10 }, multiplier: 1, wildMultiplier: 3, reels: strips(9152, [...BASE, ["W", 2, 3]], { W: [1, 2, 3] }) } },
  buy: "free",
});
