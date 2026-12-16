const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Hollow Manor: five reels of four rows, twenty lines in a haunted house.
// The manor ghost is wild on reels 2 to 4 and lands four high. Every coffin
// on the screen opens on the same symbol before the lines are read. Three,
// four or five haunted bells award 8, 10 or 12 free spins on reels with more
// coffins, every win paying double. The free spins can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "hollowmanor",
  name: "Hollow Manor",
  rows: 4,
  symbols: [
    { id: "H1", name: "Lady of the manor" },
    { id: "H2", name: "Butler" },
    { id: "H3", name: "Candelabra" },
    { id: "H4", name: "Raven" },
    { id: "L1", name: "Skeleton key" },
    { id: "L2", name: "Pocket watch" },
    { id: "L3", name: "Black rose" },
    { id: "L4", name: "Poison bottle" },
    { id: "W", name: "Manor ghost" },
    { id: "M", name: "Coffin" },
    { id: "S", name: "Haunted bell" },
  ],
  reels: strips(8101, [...BASE, ["W", 1, 4], ["M", 1, 2], ["S", 1]], { W: [1, 2, 3] }),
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
  scatter: { id: "S", need: 3, free: { spins: { 3: 8, 4: 10, 5: 12 }, multiplier: 2, reels: strips(8102, [...BASE, ["W", 1, 4], ["M", 2, 2]], { W: [1, 2, 3] }) } },
  buy: "free",
});
