const { makeSlot } = require("../slot-kit");
const { LINES_5X5, strips } = require("../slot-layout");

// Dusk Wolf: five reels of five rows, twenty-five lines on a red mesa at dusk. Three, four or five moon drums award 8, 10 or 12 free spins on reels with extra wilds, where a win a wild completes pays double. Seven or more moon coins start Hold & Win on all twenty-five cells with four jackpots. The feature can be bought.
// Our own game in the style of the linked Young Wolf Song demo: own name, art and maths.
const BASE = [["bison", 3], ["horse", 4], ["cougar", 4], ["eagle", 5], ["A", 6], ["K", 6], ["Q", 7], ["J", 7]];

module.exports = makeSlot({
  key: "duskwolf",
  name: "Dusk Wolf",
  rows: 5,
  symbols: [
    { id: "bison", name: "Grey wolf" },
    { id: "horse", name: "Elk" },
    { id: "cougar", name: "Hawk" },
    { id: "eagle", name: "Rattlesnake" },
    { id: "A", name: "Arrowhead" },
    { id: "K", name: "Eagle feather" },
    { id: "Q", name: "Campfire" },
    { id: "J", name: "Cactus" },
    { id: "W", name: "Howling wolf" },
    { id: "S", name: "Moon drum" },
    { id: "C", name: "Moon coin" },
  ],
  reels: strips(8384, [...BASE, ["W", 2], ["S", 1], ["C", 1, 2], ["C", 2, 1]], { W: [1, 2, 3] }),
  lines: LINES_5X5,
  pays: {
    bison: { 3: 2, 4: 6, 5: 20 },
    horse: { 3: 1.5, 4: 4, 5: 12 },
    cougar: { 3: 1.2, 4: 3, 5: 10 },
    eagle: { 3: 1, 4: 2.5, 5: 8 },
    A: { 3: 0.5, 4: 1.2, 5: 4 },
    K: { 3: 0.5, 4: 1.2, 5: 4 },
    Q: { 3: 0.4, 4: 1, 5: 3 },
    J: { 3: 0.4, 4: 1, 5: 3 },
  },
  wild: { id: "W", multiplier: 1 },
  scatter: { id: "S", need: 3, free: { spins: { 3: 8, 4: 10, 5: 12 }, reels: strips(8396, [...BASE, ["W", 5]], { W: [1, 2, 3] }), multiplier: 1, wildMultiplier: 2 } },
  coin: {
    id: "C",
    need: 7,
    respins: 3,
    chance: 0.03,
    grand: 200,
    values: [
      { v: 0.2, w: 34 },
      { v: 0.5, w: 28 },
      { v: 1, w: 16 },
      { v: 1.5, w: 10 },
      { v: 2.5, w: 6 },
      { v: 5, w: 3, tag: "mini" },
      { v: 15, w: 2, tag: "minor" },
      { v: 50, w: 1, tag: "major" },
    ],
  },
  buy: "coin",
});
