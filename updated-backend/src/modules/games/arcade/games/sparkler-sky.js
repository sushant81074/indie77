const { makeSlot } = require("../slot-kit");
const { LINES_5X3, boosterModes, strips } = require("../slot-layout");

// Sparkler Sky: five reels, ten lines and star coins at a summer fireworks night. Six or more coins start Hold & Win, and one, two or all three mortars fire for it:
//   Blue    every coin is worth one bet more
//   Red     three extra coins land before the first respin
//   White   four respins instead of three
// Some coins are the Mini, Minor and Major; a full screen adds the Grand. The feature can be bought.
// Our own game in the style of the linked Liberty Fireworks demo: own name, art and maths.
module.exports = makeSlot({
  key: "sparklersky",
  name: "Sparkler Sky",
  symbols: [
    { id: "rocket", name: "Bald eagle" },
    { id: "drum", name: "Firework mortar" },
    { id: "balloon", name: "Marching drum" },
    { id: "spark", name: "Star top hat" },
    { id: "A", name: "Hot dog" },
    { id: "K", name: "Sparkler" },
    { id: "Q", name: "Bunting" },
    { id: "J", name: "Cola cup" },
    { id: "W", name: "Wild torch" },
    { id: "C", name: "Star coin" },
  ],
  reels: strips(8016, [["rocket", 2], ["drum", 3], ["balloon", 3], ["spark", 4], ["A", 4], ["K", 4], ["Q", 5], ["J", 5], ["W", 1], ["C", 1, 3, [0, 2, 4]], ["C", 1, 2, [1, 3]], ["C", 1, 1, [0, 4]]], { W: [1, 2, 3] }),
  lines: LINES_5X3,
  pays: {
    rocket: { 3: 3, 4: 8, 5: 25 },
    drum: { 3: 2, 4: 5, 5: 15 },
    balloon: { 3: 1.5, 4: 4, 5: 10 },
    spark: { 3: 1.2, 4: 3, 5: 8 },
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
    modes: boosterModes(
      [
        { key: "blue", name: "Blue", boost: 1 },
        { key: "red", name: "Red", extra: 3 },
        { key: "white", name: "White", respins: 4 },
      ],
      [24, 8, 4],
    ),
  },
  buy: "coin",
});
