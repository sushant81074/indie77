const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Safecracker Gulch: five reels of four rows, twenty lines in a desert bank town. The masked bandit is wild on reels 2 to 4 and lands four high. Six or more loot bags start Hold & Win on all twenty cells; the blown safe may land in the feature and pay every bag again. Mini, Minor, Major and Grand jackpots. The feature can be bought.
// Our own game in the style of the linked Bandit Bust demo: own name, art and maths.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "safecracker",
  name: "Safecracker Gulch",
  rows: 4,
  symbols: [
    { id: "H1", name: "Gunslinger" },
    { id: "H2", name: "Sheriff" },
    { id: "H3", name: "Bank clerk" },
    { id: "H4", name: "Stallion" },
    { id: "L1", name: "Dynamite" },
    { id: "L2", name: "Revolver" },
    { id: "L3", name: "Whiskey" },
    { id: "L4", name: "Spurs" },
    { id: "W", name: "Masked bandit" },
    { id: "C", name: "Loot bag" },
    { id: "collector", name: "Blown safe" },
  ],
  reels: strips(10894, [...BASE, ["W", 1, 4], ["C", 4], ["C", 1, 2]], { W: [1, 2, 3] }),
  lines: LINES_5X4,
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
  coin: {
    id: "C",
    need: 6,
    respins: 3,
    chance: 0.05,
    grand: 100,
    collector: { chance: 0.08 },
    values: [
      { v: 0.2, w: 34 },
      { v: 0.5, w: 28 },
      { v: 1, w: 16 },
      { v: 1.5, w: 10 },
      { v: 2.5, w: 6 },
      { v: 5, w: 3, tag: "mini" },
      { v: 10, w: 2, tag: "minor" },
      { v: 25, w: 1, tag: "major" },
    ],
  },
  buy: "coin",
});
