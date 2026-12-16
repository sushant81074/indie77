const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Oddity Show: five reels of four rows, twenty lines in a travelling sideshow. The ringmaster's
// hat is wild on reels 2 to 4. On any spin the oddity wheel may turn and multiply the line wins
// by 2, 3, 5 or 10. Three or more golden tickets award 10 free spins, every win x2. The free
// spins can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "oddityshow",
  name: "Oddity Show",
  rows: 4,
  symbols: [
    { id: "H1", name: "Fortune teller" },
    { id: "H2", name: "Strongman" },
    { id: "H3", name: "Crystal ball" },
    { id: "H4", name: "Snake basket" },
    { id: "L1", name: "Throwing knives" },
    { id: "L2", name: "Popcorn" },
    { id: "L3", name: "Juggling pins" },
    { id: "L4", name: "Fire torch" },
    { id: "W", name: "Ringmaster's hat" },
    { id: "S", name: "Golden ticket" },
  ],
  reels: strips(9131, [...BASE, ["W", 2], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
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
