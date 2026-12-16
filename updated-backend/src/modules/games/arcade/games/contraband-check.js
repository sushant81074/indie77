const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Contraband Check: five reels, ten lines at an airport's customs desk. The
// security stamp is wild on reels 2 to 4. Every suitcase on the screen is
// scanned open on the same symbol before the lines are read. The scanner
// reel beside the reels multiplies the spin's line wins by 1, 2, 3 or 5.
// Three or more X-ray trays award 8 free spins, every win paying double (the
// scanner rests). The free spins can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "contrabandcheck",
  name: "Contraband Check",
  symbols: [
    { id: "H1", name: "Inspector" },
    { id: "H2", name: "Sniffer dog" },
    { id: "H3", name: "Passport" },
    { id: "H4", name: "Boarding pass" },
    { id: "L1", name: "Passport" },
    { id: "L2", name: "Brick" },
    { id: "L3", name: "Cash roll" },
    { id: "L4", name: "Rubber glove" },
    { id: "W", name: "Security stamp" },
    { id: "M", name: "Suitcase" },
    { id: "S", name: "X-ray tray" },
  ],
  reels: strips(8701, [...BASE, ["W", 2], ["M", 2], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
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
  multiplierReel: [
    { m: 1, w: 70 },
    { m: 2, w: 18 },
    { m: 3, w: 8 },
    { m: 5, w: 4 },
  ],
  multiplierStyle: "reel",
  scatter: { id: "S", need: 3, free: { spins: { 3: 8 }, multiplier: 2 } },
  buy: "free",
});
