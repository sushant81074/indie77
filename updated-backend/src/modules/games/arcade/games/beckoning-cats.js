const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Beckoning Cats: five reels, ten lines and lucky coins under three beckoning cats. Six or more coins start Hold & Win with one of the cats waving:
//   Rose   every coin is worth one bet more
//   Gold   two extra coins are added before the first respin
//   Onyx   four respins instead of three
// Some coins are the Mini, Minor and Major jackpots; a full screen adds the Grand. The feature can be bought.
// Our own game in the style of the linked Cat's Blessing demo: own name, art and maths.
module.exports = makeSlot({
  key: "beckoningcats",
  name: "Beckoning Cats",
  symbols: [
    { id: "cat", name: "Daruma" },
    { id: "fish", name: "Koi" },
    { id: "yarn", name: "Lucky mallet" },
    { id: "bowl", name: "Sake set" },
    { id: "A", name: "Paper fan" },
    { id: "K", name: "Temple bell" },
    { id: "Q", name: "Omamori charm" },
    { id: "J", name: "Sushi" },
    { id: "W", name: "Wild" },
    { id: "C", name: "Lucky coin" },
  ],
  reels: strips(2772, [["cat", 2], ["fish", 3], ["yarn", 3], ["bowl", 4], ["A", 4], ["K", 4], ["Q", 5], ["J", 5], ["W", 1], ["C", 1, 3, [0, 2, 4]], ["C", 1, 2, [1, 3]], ["C", 1, 1, [0, 4]]], { W: [1, 2, 3] }),
  lines: LINES_5X3,
  pays: {
    cat: { 3: 3, 4: 8, 5: 25 },
    fish: { 3: 2, 4: 5, 5: 15 },
    yarn: { 3: 1.5, 4: 4, 5: 10 },
    bowl: { 3: 1.2, 4: 3, 5: 8 },
    A: { 3: 0.8, 4: 2, 5: 5 },
    K: { 3: 0.8, 4: 2, 5: 5 },
    Q: { 3: 0.6, 4: 1.5, 5: 4 },
    J: { 3: 0.6, 4: 1.5, 5: 4 },
  },
  wild: { id: "W", multiplier: 1 },
  coin: {
    id: "C",
    need: 6,
    respins: 3,
    chance: 0.055,
    grand: 100,
    values: [
      { v: 0.5, w: 34 },
      { v: 1, w: 30 },
      { v: 2, w: 18 },
      { v: 3, w: 10 },
      { v: 5, w: 5 },
      { v: 8, w: 3, tag: "mini" },
      { v: 12, w: 2, tag: "minor" },
      { v: 20, w: 1, tag: "major" },
    ],
    modes: [
      { key: "rose", name: "Sakura cat", w: 40, boost: 1 },
      { key: "gold", name: "Gold cat", w: 35, extra: 2 },
      { key: "onyx", name: "Onyx cat", w: 25, respins: 4 },
    ],
  },
  buy: "coin",
});
