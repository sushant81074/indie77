const { makeSlot } = require("../slot-kit");
const { LINES_5X5, strips } = require("../slot-layout");

// Canyon Stampede: five reels of five rows, twenty-five lines through a red
// rock canyon. The wild lands on reels 2 to 4. Three, four or five sun drums
// anywhere award 8, 10 or 12 free spins on reels with extra wilds, where a
// win a wild completes pays double. Seven or more canyon coins start
// Hold & Win on all twenty-five cells; some coins are the Mini, Minor and
// Major, and a full screen adds the Grand. The feature can be bought.
const BASE = [["bison", 3], ["horse", 4], ["cougar", 4], ["eagle", 5], ["A", 6], ["K", 6], ["Q", 7], ["J", 7]];

module.exports = makeSlot({
  key: "canyonstampede",
  name: "Canyon Stampede",
  rows: 5,
  symbols: [
    { id: "bison", name: "Bison" },
    { id: "horse", name: "Mustang" },
    { id: "cougar", name: "Cougar" },
    { id: "eagle", name: "Eagle" },
    { id: "A", name: "Longhorn skull" },
    { id: "K", name: "Lasso" },
    { id: "Q", name: "Cowboy boot" },
    { id: "J", name: "Canteen" },
    { id: "W", name: "Stampede" },
    { id: "S", name: "Sun drum" },
    { id: "C", name: "Canyon coin" },
  ],
  reels: strips(7101, [...BASE, ["W", 2], ["S", 1], ["C", 1, 2], ["C", 2, 1]], { W: [1, 2, 3] }),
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
  scatter: { id: "S", need: 3, free: { spins: { 3: 8, 4: 10, 5: 12 }, reels: strips(7113, [...BASE, ["W", 5]], { W: [1, 2, 3] }), multiplier: 1, wildMultiplier: 2 } },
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
