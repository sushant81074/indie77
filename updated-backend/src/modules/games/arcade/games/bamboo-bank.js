const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Bamboo Bank: five reels, five lines in a bamboo-forest counting house. Six or more gold coins start Hold & Win; in the feature the panda banker may land instead of a coin, and when the respins end every panda pays the total of all the coins again. Some coins are the Mini, Minor and Major, and a full screen adds the Grand. The feature can be bought.
// Our own game in the style of the linked Panda's Coins demo: own name, art and maths.
module.exports = makeSlot({
  key: "bamboobank",
  name: "Bamboo Bank",
  symbols: [
    { id: "panda", name: "Red lantern" },
    { id: "bamboo", name: "Golden toad" },
    { id: "teapot", name: "Teapot" },
    { id: "bun", name: "Steamed buns" },
    { id: "A", name: "Bamboo shoot" },
    { id: "K", name: "Abacus" },
    { id: "Q", name: "Coin string" },
    { id: "J", name: "Chopsticks" },
    { id: "W", name: "Wild" },
    { id: "C", name: "Gold coin" },
  ],
  reels: strips(5478, [["panda", 2], ["bamboo", 3], ["teapot", 3], ["bun", 4], ["A", 4], ["K", 4], ["Q", 5], ["J", 5], ["W", 1], ["C", 1, 3, [0, 2, 4]], ["C", 1, 2, [1, 3]], ["C", 1, 1, [0, 4]]], { W: [1, 2, 3] }),
  lines: LINES_5X3.slice(0, 5),
  pays: {
    panda: { 3: 7, 4: 20, 5: 100 },
    bamboo: { 3: 4, 4: 10, 5: 50 },
    teapot: { 3: 2.5, 4: 7.5, 5: 25 },
    bun: { 3: 2, 4: 5, 5: 20 },
    A: { 3: 1, 4: 3, 5: 10 },
    K: { 3: 1, 4: 3, 5: 10 },
    Q: { 3: 0.8, 4: 2.5, 5: 8 },
    J: { 3: 0.8, 4: 2.5, 5: 8 },
  },
  wild: { id: "W", multiplier: 1 },
  coin: {
    id: "C",
    need: 6,
    respins: 3,
    chance: 0.055,
    grand: 100,
    collector: { chance: 0.1 },
    values: [
      { v: 0.5, w: 34 },
      { v: 1, w: 30 },
      { v: 2, w: 18 },
      { v: 3, w: 10 },
      { v: 5, w: 5 },
      { v: 6, w: 3, tag: "mini" },
      { v: 10, w: 2, tag: "minor" },
      { v: 15, w: 1, tag: "major" },
    ],
  },
  buy: "coin",
});
