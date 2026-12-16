const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Heartbreak Havoc: five reels, ten lines after a very bad break-up. The broken heart is wild
// on reels 2 to 4 and doubles any win it completes. Every love letter opens on the same symbol.
// Three, four or five lipsticks award 10, 12 or 15 free spins on reels with more hearts, where
// a heart's win pays x5. The free spins can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "heartbreakhavoc",
  name: "Heartbreak Havoc",
  symbols: [
    { id: "H1", name: "Jilted bride" },
    { id: "H2", name: "Rose bouquet" },
    { id: "H3", name: "Perfume" },
    { id: "H4", name: "Engagement ring" },
    { id: "L1", name: "Lipstick" },
    { id: "L2", name: "Torn photo" },
    { id: "L3", name: "Voodoo doll" },
    { id: "L4", name: "Love letter" },
    { id: "W", name: "Broken heart" },
    { id: "M", name: "Love letter" },
    { id: "S", name: "Lipstick" },
  ],
  reels: strips(9121, [...BASE, ["W", 2], ["M", 2], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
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
  scatter: { id: "S", need: 3, free: { spins: { 3: 10, 4: 12, 5: 15 }, multiplier: 1, wildMultiplier: 5, reels: strips(9122, [...BASE, ["W", 4], ["M", 2]], { W: [1, 2, 3] }) } },
  buy: "free",
});
