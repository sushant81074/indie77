const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Outlaw Ridge: five reels of four rows, twenty lines in the badlands. The sheriff's star is
// wild on reels 2 to 4 and lands four high. Three or more wanted posters award 10 free spins on
// reels with more stars, where a win a star completes pays x3. The free spins can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "outlawridge",
  name: "Outlaw Ridge",
  rows: 4,
  symbols: [
    { id: "H1", name: "Bounty hunter" },
    { id: "H2", name: "Preacher" },
    { id: "H3", name: "Revolver" },
    { id: "H4", name: "Saddlebag" },
    { id: "L1", name: "Spur" },
    { id: "L2", name: "Whiskey" },
    { id: "L3", name: "Rattlesnake" },
    { id: "L4", name: "Horseshoe" },
    { id: "W", name: "Sheriff's star" },
    { id: "S", name: "Wanted poster" },
  ],
  reels: strips(9021, [...BASE, ["W", 1, 4], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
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
  scatter: { id: "S", need: 3, free: { spins: { 3: 10 }, multiplier: 1, wildMultiplier: 3, reels: strips(9022, [...BASE, ["W", 2, 4]], { W: [1, 2, 3] }) } },
  buy: "free",
});
