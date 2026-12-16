const { makeSlot } = require("../slot-kit");
const { LINES_5X3, boosterModes, strips } = require("../slot-layout");

// Clover Pyre: five reels, ten lines of fruit under three burning clover trees. Six or more clover coins start Hold & Win, and one, two or all three trees catch fire for it:
//   Violet   gatherers may land: each pays the total of every coin again
//   Ruby     the whole feature is doubled
//   Emerald  four respins instead of three
// Some coins are the Mini, Minor and Major; a full screen adds the Grand. The feature can be bought.
// Our own game in the style of the linked 3 Flaming Clovers demo: own name, art and maths.
module.exports = makeSlot({
  key: "cloverpyre",
  name: "Clover Pyre",
  symbols: [
    { id: "dia", name: "Gold bar" },
    { id: "bl", name: "Watermelon" },
    { id: "ml", name: "Grapes" },
    { id: "gr", name: "Plum" },
    { id: "lm", name: "Orange" },
    { id: "ch", name: "Cherry" },
    { id: "W", name: "Wild" },
    { id: "C", name: "Clover coin" },
  ],
  reels: strips(6026, [["dia", 2], ["bl", 3], ["ml", 4], ["gr", 5], ["lm", 6], ["ch", 6], ["W", 1], ["C", 1, 3, [0, 2, 4]], ["C", 1, 2, [1, 3]], ["C", 1, 1, [0, 4]], ["ch", 2]], { W: [1, 2, 3] }),
  lines: LINES_5X3,
  pays: {
    dia: { 3: 3, 4: 10, 5: 40 },
    bl: { 3: 2, 4: 5, 5: 20 },
    ml: { 3: 1.5, 4: 4, 5: 12 },
    gr: { 3: 1, 4: 2.5, 5: 8 },
    lm: { 3: 0.6, 4: 1.5, 5: 5 },
    ch: { 3: 0.6, 4: 1.5, 5: 5 },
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
        { key: "violet", name: "Violet", collect: 0.12 },
        { key: "ruby", name: "Ruby", multipliers: [{ m: 2, w: 1 }] },
        { key: "emerald", name: "Emerald", respins: 4 },
      ],
      [24, 8, 4],
    ),
  },
  buy: "coin",
});
