const { makeSlot } = require("../slot-kit");
const { LINES_5X5, strips } = require("../slot-layout");

// Tunnel Breakout: five reels of five rows, twenty-five lines on the night of a great escape.
// The spoon is wild on reels 2 to 4 and doubles any win it completes. Every loose brick opens
// on the same symbol. Three or more blueprints award 8 free spins, every win x3. The free spins
// can be bought.
const BASE = [["H1", 2], ["H2", 3], ["H3", 4], ["H4", 4], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "tunnelbreakout",
  name: "Tunnel Breakout",
  rows: 5,
  symbols: [
    { id: "H1", name: "Escape artist" },
    { id: "H2", name: "Guard tower" },
    { id: "H3", name: "Rope ladder" },
    { id: "H4", name: "Tin cup" },
    { id: "L1", name: "Bent spoon" },
    { id: "L2", name: "Dirt bucket" },
    { id: "L3", name: "Candle tin" },
    { id: "L4", name: "Rock hammer" },
    { id: "W", name: "Digging spoon" },
    { id: "M", name: "Loose brick" },
    { id: "S", name: "Blueprint" },
  ],
  reels: strips(9161, [...BASE, ["W", 2], ["M", 1, 3], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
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
      { id: "H3", w: 6 },
      { id: "H4", w: 8 },
      { id: "L1", w: 12 },
      { id: "L2", w: 12 },
      { id: "L3", w: 14 },
      { id: "L4", w: 14 },
    ],
  },
  scatter: { id: "S", need: 3, free: { spins: { 3: 8 }, multiplier: 3 } },
  buy: "free",
});
