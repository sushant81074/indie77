const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Cold Contract: five reels of four rows, twenty lines in a crime syndicate's
// back office. The dossier is wild on reels 2 to 4. Three, four or five
// sealed contracts award 8, 10 or 12 free spins on reels with more dossiers,
// where a win a dossier completes pays double. Six or more gold coins start
// Hold & Win on all twenty cells; some coins are the Mini, Minor and Major,
// and a full screen adds the Grand. The feature can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "coldcontract",
  name: "Cold Contract",
  rows: 4,
  symbols: [
    { id: "H1", name: "The fixer" },
    { id: "H2", name: "Getaway car" },
    { id: "H3", name: "Burner phone" },
    { id: "H4", name: "Cash stack" },
    { id: "L1", name: "Bullets" },
    { id: "L2", name: "Burner phone" },
    { id: "L3", name: "Switchblade" },
    { id: "L4", name: "Target photo" },
    { id: "W", name: "Dossier" },
    { id: "S", name: "Sealed contract" },
    { id: "C", name: "Gold coin" },
  ],
  reels: strips(8601, [...BASE, ["W", 2], ["S", 1], ["S", 1, 1, [2]], ["C", 1, 2], ["C", 2, 1]], { W: [1, 2, 3] }),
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
  scatter: { id: "S", need: 3, free: { spins: { 3: 8, 4: 10, 5: 12 }, reels: strips(8613, [...BASE, ["W", 5]], { W: [1, 2, 3] }), multiplier: 1, wildMultiplier: 2 } },
  coin: {
    id: "C",
    need: 6,
    respins: 3,
    chance: 0.035,
    grand: 100,
    values: [
      { v: 0.2, w: 34 },
      { v: 0.5, w: 28 },
      { v: 1, w: 16 },
      { v: 1.5, w: 10 },
      { v: 2.5, w: 6 },
      { v: 5, w: 3, tag: "mini" },
      { v: 10, w: 2, tag: "minor" },
      { v: 25, w: 1, tag: "major" },
    ],
  },
  buy: "coin",
});
