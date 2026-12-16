const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Marsh Decoy: five reels of four rows, twenty lines at a duck-hunting lodge.
// The duck call is wild on reels 2 to 4. On any spin the decoy wheel may
// turn: it multiplies the spin's line wins by 2, 3, 5 or 10. Three or more
// feathers award 10 free spins in which every win pays double (the wheel
// rests). The free spins can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "marshdecoy",
  name: "Marsh Decoy",
  rows: 4,
  symbols: [
    { id: "H1", name: "Hunter" },
    { id: "H2", name: "Retriever" },
    { id: "H3", name: "Mallard" },
    { id: "H4", name: "Decoy duck" },
    { id: "L1", name: "Shotgun shells" },
    { id: "L2", name: "Duck call" },
    { id: "L3", name: "Feather" },
    { id: "L4", name: "Binoculars" },
    { id: "W", name: "Duck call" },
    { id: "S", name: "Feather" },
  ],
  reels: strips(8401, [...BASE, ["W", 2], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
  lines: LINES_5X4,
  pays: {
    H1: { 3: 1.5, 4: 4, 5: 15 },
    H2: { 3: 1.2, 4: 3, 5: 10 },
    H3: { 3: 1, 4: 2.5, 5: 8 },
    H4: { 3: 1, 4: 2.5, 5: 8 },
    L1: { 3: 0.5, 4: 1.2, 5: 4 },
    L2: { 3: 0.5, 4: 1.2, 5: 4 },
    L3: { 3: 0.4, 4: 1, 5: 3 },
    L4: { 3: 0.4, 4: 1, 5: 3 },
  },
  wild: { id: "W", multiplier: 1 },
  multiplierReel: [
    { m: 1, w: 860 },
    { m: 2, w: 70 },
    { m: 3, w: 40 },
    { m: 5, w: 20 },
    { m: 10, w: 10 },
  ],
  multiplierStyle: "wheel",
  scatter: { id: "S", need: 3, free: { spins: { 3: 10 }, multiplier: 2 } },
  buy: "free",
});
