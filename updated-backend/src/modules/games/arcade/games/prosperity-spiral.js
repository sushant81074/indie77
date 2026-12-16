const { makeSlot } = require("../slot-kit");
const { LINES_5X5, strips } = require("../slot-layout");

// Prosperity Spiral: five reels of five rows, twenty-five lines under the two gods of luck. Every spiral disc on the screen turns into the same symbol before the lines are read. Three or more blessing scrolls award free spins, on strips with many more discs. The free spins can be bought.
// Our own game in the style of the linked Lu Fu Vortex demo: own name, art and maths.
const parts = [["ingot", 2], ["koi", 3], ["lotus", 4], ["fan", 4], ["A", 6], ["K", 6], ["Q", 7], ["J", 7]];

module.exports = makeSlot({
  key: "prosperityspiral",
  name: "Prosperity Spiral",
  rows: 5,
  symbols: [
    { id: "ingot", name: "God of fortune" },
    { id: "koi", name: "God of rank" },
    { id: "lotus", name: "Crane" },
    { id: "fan", name: "Golden tortoise" },
    { id: "A", name: "Peach" },
    { id: "K", name: "Gold ingot" },
    { id: "Q", name: "Coin string" },
    { id: "J", name: "Lotus" },
    { id: "W", name: "Wild gourd" },
    { id: "M", name: "Spiral disc" },
    { id: "S", name: "Blessing scroll" },
  ],
  reels: strips(2912, [...parts, ["W", 1], ["M", 1, 3], ["S", 1]], { W: [1, 2, 3] }),
  lines: LINES_5X5,
  pays: {
    ingot: { 3: 1, 4: 2.5, 5: 5 },
    koi: { 3: 0.8, 4: 2, 5: 4 },
    lotus: { 3: 0.6, 4: 1.5, 5: 3.5 },
    fan: { 3: 0.5, 4: 1.2, 5: 3 },
    A: { 3: 0.3, 4: 0.8, 5: 2 },
    K: { 3: 0.3, 4: 0.8, 5: 2 },
    Q: { 3: 0.2, 4: 0.5, 5: 1.5 },
    J: { 3: 0.2, 4: 0.5, 5: 1.5 },
  },
  wild: { id: "W", multiplier: 1 },
  mystery: {
    id: "M",
    reveals: [
      { id: "ingot", w: 2 },
      { id: "koi", w: 4 },
      { id: "lotus", w: 7 },
      { id: "fan", w: 9 },
      { id: "A", w: 12 },
      { id: "K", w: 12 },
      { id: "Q", w: 14 },
      { id: "J", w: 14 },
    ],
  },
  scatter: { id: "S", need: 3, free: { spins: { 3: 6 }, multiplier: 1, reels: strips(2913, [...parts, ["W", 1], ["M", 2, 3]], { W: [1, 2, 3] }) } },
  buy: "free",
});
