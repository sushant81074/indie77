const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Overload Circuit: five reels of four rows, twenty lines on a shorting circuit board. The wild lands on reels 2 to 4. Three, four or five surge bolts award 8, 10 or 12 free spins on reels charged with extra wilds, where a win a wild completes pays double. Five or more charged coins start Hold & Win on all twenty cells; some coins are the Mini, Minor and Major, and a full screen adds the Grand. The feature can be bought.
// Our own game in the style of the linked Jolt Circuit demo: own name, art and maths.
const FRUIT = [["s7", 2], ["bl", 3], ["hs", 3], ["bar", 4], ["ml", 5], ["gr", 6], ["or", 6], ["pl", 7], ["lm", 7], ["ch", 7]];

module.exports = makeSlot({
  key: "overloadcircuit",
  name: "Overload Circuit",
  rows: 4,
  symbols: [
    { id: "s7", name: "Neon seven" },
    { id: "bl", name: "Robot head" },
    { id: "hs", name: "Tesla coil" },
    { id: "bar", name: "Battery" },
    { id: "ml", name: "Light bulb" },
    { id: "gr", name: "Power plug" },
    { id: "or", name: "Fuse" },
    { id: "pl", name: "Gear" },
    { id: "lm", name: "Microchip" },
    { id: "ch", name: "Diode" },
    { id: "W", name: "Wild" },
    { id: "S", name: "Surge bolt" },
    { id: "C", name: "Charged coin" },
  ],
  reels: strips(5234, [...FRUIT, ["W", 2], ["S", 1], ["S", 1, 1, [2]], ["C", 1, 2], ["C", 1, 1]], { W: [1, 2, 3] }),
  lines: LINES_5X4,
  pays: {
    s7: { 3: 2, 4: 5, 5: 6 },
    bl: { 3: 1.5, 4: 3.5, 5: 5 },
    hs: { 3: 1, 4: 3, 5: 4 },
    bar: { 3: 0.5, 4: 2.5, 5: 5 },
    ml: { 3: 0.25, 4: 1, 5: 3.5 },
    gr: { 3: 0.15, 4: 0.75, 5: 2.5 },
    or: { 3: 0.15, 4: 0.75, 5: 2.5 },
    pl: { 3: 0.1, 4: 0.5, 5: 1.5 },
    lm: { 3: 0.1, 4: 0.5, 5: 1.5 },
    ch: { 3: 0.1, 4: 0.5, 5: 1.5 },
  },
  wild: { id: "W", multiplier: 1 },
  scatter: { id: "S", need: 3, free: { spins: { 3: 8, 4: 10, 5: 12 }, reels: strips(5246, [...FRUIT, ["W", 5]], { W: [1, 2, 3] }), multiplier: 1, wildMultiplier: 2 } },
  coin: {
    id: "C",
    need: 5,
    respins: 3,
    chance: 0.035,
    grand: 60,
    values: [
      { v: 0.2, w: 34 },
      { v: 0.4, w: 28 },
      { v: 0.8, w: 16 },
      { v: 1.2, w: 10 },
      { v: 2, w: 6 },
      { v: 3.2, w: 3, tag: "mini" },
      { v: 4.8, w: 2, tag: "minor" },
      { v: 10, w: 1, tag: "major" },
    ],
  },
  buy: "coin",
});
