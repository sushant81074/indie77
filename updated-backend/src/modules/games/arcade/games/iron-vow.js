const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Iron Vow: five reels of four rows, twenty lines on a blood-soaked battlefield. The torn banner is wild. Three, four or five war horns award 8, 10 or 12 free spins with extra wilds, where a win a wild completes pays double. Six or more shield coins start Hold & Win with four jackpots. The feature can be bought.
// Our own game in the style of the linked Oath of Steel demo: own name, art and maths.
const BASE = [["elephant", 3], ["rhino", 4], ["zebra", 4], ["giraffe", 5], ["A", 6], ["K", 6], ["Q", 7], ["J", 7]];

module.exports = makeSlot({
  key: "ironvow",
  name: "Iron Vow",
  rows: 4,
  symbols: [
    { id: "elephant", name: "Warlord" },
    { id: "rhino", name: "Knight" },
    { id: "zebra", name: "War horse" },
    { id: "giraffe", name: "Great helm" },
    { id: "A", name: "Sword" },
    { id: "K", name: "Battle axe" },
    { id: "Q", name: "Shield" },
    { id: "J", name: "Mace" },
    { id: "W", name: "Torn banner" },
    { id: "S", name: "War horn" },
    { id: "C", name: "Shield coin" },
  ],
  reels: strips(9958, [...BASE, ["W", 2], ["S", 1], ["S", 1, 1, [2]], ["C", 1, 2], ["C", 2, 1]], { W: [1, 2, 3] }),
  lines: LINES_5X4,
  pays: {
    elephant: { 3: 2, 4: 5, 5: 15 },
    rhino: { 3: 1.5, 4: 4, 5: 12 },
    zebra: { 3: 1.2, 4: 3, 5: 10 },
    giraffe: { 3: 1, 4: 2.5, 5: 8 },
    A: { 3: 0.5, 4: 1.2, 5: 4 },
    K: { 3: 0.5, 4: 1.2, 5: 4 },
    Q: { 3: 0.4, 4: 1, 5: 3 },
    J: { 3: 0.4, 4: 1, 5: 3 },
  },
  wild: { id: "W", multiplier: 1 },
  scatter: { id: "S", need: 3, free: { spins: { 3: 8, 4: 10, 5: 12 }, reels: strips(9970, [...BASE, ["W", 5]], { W: [1, 2, 3] }), multiplier: 1, wildMultiplier: 2 } },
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
