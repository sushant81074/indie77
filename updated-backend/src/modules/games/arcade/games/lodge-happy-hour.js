const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Lodge Happy Hour: five reels of four rows, twenty lines in a hunting lodge's bar. The beer
// stein is wild on reels 2 to 4. The beer tap beside the reels multiplies the line wins by 1,
// 2, 3 or 5. Three or more last-call bells award 10 free spins, every win x2. The free spins
// can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "lodgehappyhour",
  name: "Lodge Happy Hour",
  rows: 4,
  symbols: [
    { id: "H1", name: "Bartender" },
    { id: "H2", name: "Moose head" },
    { id: "H3", name: "Dartboard" },
    { id: "H4", name: "Pretzel" },
    { id: "L1", name: "Shot glass" },
    { id: "L2", name: "Pretzel" },
    { id: "L3", name: "Bottle" },
    { id: "L4", name: "Ashtray" },
    { id: "W", name: "Beer stein" },
    { id: "S", name: "Last-call bell" },
  ],
  reels: strips(9101, [...BASE, ["W", 2], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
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
  multiplierReel: [
    { m: 1, w: 70 },
    { m: 2, w: 18 },
    { m: 3, w: 8 },
    { m: 5, w: 4 },
  ],
  multiplierStyle: "reel",
  scatter: { id: "S", need: 3, free: { spins: { 3: 10 }, multiplier: 2 } },
  buy: "free",
});
