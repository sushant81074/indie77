const { makeSlot } = require("../slot-kit");
const { LINES_5X5, strips } = require("../slot-layout");

// Blast Shaft: five reels of five rows, twenty-five lines down a gold mine.
// The hard hat is wild on reels 2 to 4 and doubles any win it completes.
// Every TNT crate on the screen blows open on the same symbol before the
// lines are read. Three, four or five miner's lamps award 8, 10 or 12 free
// spins on reels packed with crates, every win paying triple. The free spins
// can be bought.
const BASE = [["H1", 2], ["H2", 3], ["H3", 4], ["H4", 4], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "blastshaft",
  name: "Blast Shaft",
  rows: 5,
  symbols: [
    { id: "H1", name: "Foreman" },
    { id: "H2", name: "Gold vein" },
    { id: "H3", name: "Pickaxe" },
    { id: "H4", name: "Mine cart" },
    { id: "L1", name: "Gold nugget" },
    { id: "L2", name: "Canary" },
    { id: "L3", name: "Mine lantern" },
    { id: "L4", name: "Coal" },
    { id: "W", name: "Hard hat" },
    { id: "M", name: "TNT crate" },
    { id: "S", name: "Miner's lamp" },
  ],
  reels: strips(8201, [...BASE, ["W", 1], ["M", 1, 3], ["S", 1]], { W: [1, 2, 3] }),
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
  mystery: {
    id: "M",
    reveals: [
      { id: "H1", w: 2 },
      { id: "H2", w: 4 },
      { id: "H3", w: 7 },
      { id: "H4", w: 9 },
      { id: "L1", w: 12 },
      { id: "L2", w: 12 },
      { id: "L3", w: 14 },
      { id: "L4", w: 14 },
    ],
  },
  scatter: { id: "S", need: 3, free: { spins: { 3: 8, 4: 10, 5: 12 }, multiplier: 3, reels: strips(8202, [...BASE, ["W", 1], ["M", 2, 3]], { W: [1, 2, 3] }) } },
  buy: "free",
});
