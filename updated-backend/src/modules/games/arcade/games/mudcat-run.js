const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Mudcat Run: five reels, ten lines on a muddy river at dusk. The catfish king is wild on reels
// 2 to 4. Six or more river pearls start Hold & Win; the angler may land in the feature and
// collect every pearl again. Mini, Minor, Major and Grand jackpots. The feature can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "mudcatrun",
  name: "Mudcat Run",
  symbols: [
    { id: "H1", name: "Fisherman" },
    { id: "H2", name: "Rowboat" },
    { id: "H3", name: "Fishing reel" },
    { id: "H4", name: "Bait bucket" },
    { id: "L1", name: "Worm can" },
    { id: "L2", name: "Lure" },
    { id: "L3", name: "Fishing reel" },
    { id: "L4", name: "Bottle" },
    { id: "W", name: "Catfish king" },
    { id: "C", name: "River pearl" },
    { id: "collector", name: "Angler" },
  ],
  reels: strips(9061, [...BASE, ["W", 2], ["C", 4], ["C", 1, 2]], { W: [1, 2, 3] }),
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
