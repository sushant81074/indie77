const { makeSlot } = require("../slot-kit");
const { LINES_5X5, strips } = require("../slot-layout");

// Mega Munch: five reels of five rows, twenty-five lines at an all-night diner. The mega burger
// is wild on reels 2 to 4 and doubles any win it completes. Three, four or five golden fries
// award 8, 10 or 12 free spins, every win x3. The free spins can be bought.
const BASE = [["H1", 2], ["H2", 3], ["H3", 4], ["H4", 4], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "megamunch",
  name: "Mega Munch",
  rows: 5,
  symbols: [
    { id: "H1", name: "Chef" },
    { id: "H2", name: "Hot dog" },
    { id: "H3", name: "Milkshake" },
    { id: "H4", name: "Donut" },
    { id: "L1", name: "Fries" },
    { id: "L2", name: "Soda" },
    { id: "L3", name: "Donut" },
    { id: "L4", name: "Pizza" },
    { id: "W", name: "Mega burger" },
    { id: "S", name: "Golden fries" },
  ],
  reels: strips(9081, [...BASE, ["W", 2], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
  lines: LINES_5X5,
  pays: {
    H1: { 3: 1, 4: 2.5, 5: 6 },
    H2: { 3: 0.8, 4: 2, 5: 5 },
    H3: { 3: 0.6, 4: 1.5, 5: 4 },
    H4: { 3: 0.5, 4: 1.2, 5: 3 },
    L1: { 3: 0.3, 4: 0.8, 5: 2 },
    L2: { 3: 0.3, 4: 0.8, 5: 2 },
    L3: { 3: 0.2, 4: 0.5, 5: 1.5 },
    L4: { 3: 0.2, 4: 0.5, 5: 1.5 },
  },
  wild: { id: "W", multiplier: 2 },
  scatter: { id: "S", need: 3, free: { spins: { 3: 8, 4: 10, 5: 12 }, multiplier: 3 } },
  buy: "free",
});
