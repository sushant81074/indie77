const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Grave Shift: five reels, ten lines in the undertaker's yard after dark.
// The tombstone is wild on reels 2 to 4 and doubles any win it completes.
// Three, four or five funeral wreaths award 10, 12 or 15 free spins on reels
// with more tombstones, where a win a tombstone completes pays x5. The free
// spins can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "graveshift",
  name: "Grave Shift",
  symbols: [
    { id: "H1", name: "Undertaker" },
    { id: "H2", name: "Hearse" },
    { id: "H3", name: "Grave lantern" },
    { id: "H4", name: "Shovel" },
    { id: "L1", name: "Shovel" },
    { id: "L2", name: "Gnawed bone" },
    { id: "L3", name: "Toe tag" },
    { id: "L4", name: "Specimen jar" },
    { id: "W", name: "Tombstone" },
    { id: "S", name: "Funeral wreath" },
  ],
  reels: strips(8501, [...BASE, ["W", 2], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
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
  wild: { id: "W", multiplier: 2 },
  scatter: { id: "S", need: 3, free: { spins: { 3: 10, 4: 12, 5: 15 }, multiplier: 1, wildMultiplier: 5, reels: strips(8502, [...BASE, ["W", 4]], { W: [1, 2, 3] }) } },
  buy: "free",
});
