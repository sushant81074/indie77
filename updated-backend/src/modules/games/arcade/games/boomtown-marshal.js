const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Boomtown Marshal: five reels, ten lines in a silver-rush town. The lawman is wild on reels 2
// to 4. Six or more silver dollars start Hold & Win; the marshal's badge may land in the
// feature and collect every dollar again. Mini, Minor, Major and Grand jackpots. The feature
// can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "boomtownmarshal",
  name: "Boomtown Marshal",
  symbols: [
    { id: "H1", name: "Marshal" },
    { id: "H2", name: "Gambler" },
    { id: "H3", name: "Whiskey bottle" },
    { id: "H4", name: "Horseshoe" },
    { id: "L1", name: "Poker chips" },
    { id: "L2", name: "Dice" },
    { id: "L3", name: "Cigar" },
    { id: "L4", name: "Gold nugget" },
    { id: "W", name: "Lawman" },
    { id: "C", name: "Silver dollar" },
    { id: "collector", name: "Marshal's badge" },
  ],
  reels: strips(9031, [...BASE, ["W", 2], ["C", 4], ["C", 1, 2]], { W: [1, 2, 3] }),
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
