const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Catacomb Keys: five reels of four rows, twenty lines under a ruined chapel. The skull is wild
// on reels 2 to 4 and lands four high. Every sarcophagus opens on the same symbol. Three, four
// or five crypt keys award 8, 10 or 12 free spins on reels with more sarcophagi, every win x2.
// The free spins can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "catacombkeys",
  name: "Catacomb Keys",
  rows: 4,
  symbols: [
    { id: "H1", name: "Gravekeeper" },
    { id: "H2", name: "Gargoyle" },
    { id: "H3", name: "Bone chalice" },
    { id: "H4", name: "Bat" },
    { id: "L1", name: "Crossbones" },
    { id: "L2", name: "Key ring" },
    { id: "L3", name: "Candles" },
    { id: "L4", name: "Spider" },
    { id: "W", name: "Skull" },
    { id: "M", name: "Sarcophagus" },
    { id: "S", name: "Crypt key" },
  ],
  reels: strips(9071, [...BASE, ["W", 1, 4], ["M", 1, 2], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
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
  mystery: {
    id: "M",
    reveals: [
      { id: "H1", w: 2 },
      { id: "H2", w: 4 },
      { id: "H3", w: 6 },
      { id: "H4", w: 8 },
      { id: "L1", w: 12 },
      { id: "L2", w: 12 },
      { id: "L3", w: 14 },
      { id: "L4", w: 14 },
    ],
  },
  scatter: { id: "S", need: 3, free: { spins: { 3: 8, 4: 10, 5: 12 }, multiplier: 2, reels: strips(9072, [...BASE, ["W", 1, 4], ["M", 2, 2]], { W: [1, 2, 3] }) } },
  buy: "free",
});
