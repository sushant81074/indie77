const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Rum Runners: five reels of four rows, twenty lines aboard a smugglers'
// ship. The jolly flag is wild on reels 2 to 4 and lands in stacks of four,
// so it can fill a reel. Three or more treasure maps award 10 free spins on
// reels with more flag stacks, where a win a flag completes pays x3. The free
// spins can be bought.
const BASE = [["H1", 3], ["H2", 3], ["H3", 4], ["H4", 4], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "rumrunners",
  name: "Rum Runners",
  rows: 4,
  symbols: [
    { id: "H1", name: "Captain" },
    { id: "H2", name: "First mate" },
    { id: "H3", name: "Rum barrel" },
    { id: "H4", name: "Ship's wheel" },
    { id: "L1", name: "Rum bottle" },
    { id: "L2", name: "Cutlass" },
    { id: "L3", name: "Compass" },
    { id: "L4", name: "Doubloons" },
    { id: "W", name: "Jolly flag" },
    { id: "S", name: "Treasure map" },
  ],
  reels: strips(8801, [...BASE, ["W", 1, 4], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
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
  scatter: { id: "S", need: 3, free: { spins: { 3: 10 }, reels: strips(8813, [...BASE, ["W", 2, 4]], { W: [1, 2, 3] }), multiplier: 1, wildMultiplier: 3 } },
  buy: "free",
});
