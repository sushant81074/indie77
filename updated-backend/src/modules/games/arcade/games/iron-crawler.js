const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Iron Crawler: five reels, ten lines on a muddy front line. The battle tank is wild on reels 2
// to 4, lands three high and doubles any win it completes. Every ammo crate opens on the same
// symbol. Three, four or five medals award 10, 12 or 15 free spins, every win x2. The free
// spins can be bought.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "ironcrawler",
  name: "Iron Crawler",
  symbols: [
    { id: "H1", name: "Commander" },
    { id: "H2", name: "Jeep" },
    { id: "H3", name: "Field radio" },
    { id: "H4", name: "Dog tags" },
    { id: "L1", name: "Grenade" },
    { id: "L2", name: "Ammo belt" },
    { id: "L3", name: "Shot helmet" },
    { id: "L4", name: "Landmine" },
    { id: "W", name: "Battle tank" },
    { id: "M", name: "Ammo crate" },
    { id: "S", name: "Medal of valour" },
  ],
  reels: strips(9011, [...BASE, ["W", 1, 3], ["M", 2], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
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
  scatter: { id: "S", need: 3, free: { spins: { 3: 10, 4: 12, 5: 15 }, multiplier: 2 } },
  buy: "free",
});
