const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Velvet Bull: five reels of four rows, twenty lines in a members' lounge.
// The golden bull is wild and lands in stacks of four on reels 2 to 4, so it
// can fill a whole reel. Three or more key cards anywhere award 10 free
// spins on reels with more bull stacks. The free spins can be bought.
const BASE = [["sp", 3], ["ht", 3], ["dm", 4], ["cl", 4], ["A", 6], ["K", 6], ["Q", 7], ["J", 7]];

module.exports = makeSlot({
  key: "velvetbull",
  name: "Velvet Bull",
  rows: 4,
  symbols: [
    { id: "sp", name: "Cash briefcase" },
    { id: "ht", name: "Champagne" },
    { id: "dm", name: "Diamond ring" },
    { id: "cl", name: "Gold bars" },
    { id: "A", name: "Dice" },
    { id: "K", name: "Chip stack" },
    { id: "Q", name: "Martini" },
    { id: "J", name: "Car keys" },
    { id: "W", name: "Golden bull" },
    { id: "S", name: "VIP key card" },
  ],
  reels: strips(7201, [...BASE, ["W", 1, 4], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
  lines: LINES_5X4,
  pays: {
    sp: { 3: 1.5, 4: 4, 5: 12 },
    ht: { 3: 1.2, 4: 3, 5: 10 },
    dm: { 3: 1, 4: 2.5, 5: 8 },
    cl: { 3: 1, 4: 2.5, 5: 8 },
    A: { 3: 0.5, 4: 1.2, 5: 4 },
    K: { 3: 0.5, 4: 1.2, 5: 4 },
    Q: { 3: 0.4, 4: 1, 5: 3 },
    J: { 3: 0.4, 4: 1, 5: 3 },
  },
  wild: { id: "W", multiplier: 1 },
  scatter: { id: "S", need: 3, free: { spins: { 3: 10 }, reels: strips(7213, [...BASE, ["W", 3, 4]], { W: [1, 2, 3] }), multiplier: 1 } },
  buy: "free",
});
