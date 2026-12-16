const { makeSlot } = require("../slot-kit");
const { LINES_5X3, boosterModes, strips } = require("../slot-layout");

// Boltworks Castle: five reels, ten lines in a mad doctor's castle on Halloween night. Six or more pumpkin coins start Hold & Win, and one, two or all three lanterns light for it:
//   Shock   gatherers may land: each pays the total of every coin again
//   Trick   the whole feature is doubled
//   Treat   four respins instead of three
// Some coins are the Mini, Minor and Major; a full screen adds the Grand. The feature can be bought.
// Our own game in the style of the linked The Castle of Slotenstein demo: own name, art and maths.
module.exports = makeSlot({
  key: "boltcastle",
  name: "Boltworks Castle",
  symbols: [
    { id: "dia", name: "Bolt-neck brute" },
    { id: "bl", name: "Mad doctor" },
    { id: "ml", name: "Raven" },
    { id: "gr", name: "Skull grimoire" },
    { id: "lm", name: "Green serum" },
    { id: "ch", name: "Bat" },
    { id: "W", name: "Jack-o'-lantern" },
    { id: "C", name: "Pumpkin coin" },
  ],
  reels: strips(5814, [["dia", 2], ["bl", 3], ["ml", 4], ["gr", 5], ["lm", 6], ["ch", 6], ["W", 1], ["C", 1, 3, [0, 2, 4]], ["C", 1, 2, [1, 3]], ["C", 1, 1, [0, 4]], ["ch", 2]], { W: [1, 2, 3] }),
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
        { key: "shock", name: "Shock", collect: 0.12 },
        { key: "trick", name: "Trick", multipliers: [{ m: 2, w: 1 }] },
        { key: "treat", name: "Treat", respins: 4 },
      ],
      [24, 8, 4],
    ),
  },
  buy: "coin",
});
