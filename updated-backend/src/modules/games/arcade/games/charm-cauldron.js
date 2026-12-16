const { makeSlot } = require("../slot-kit");

// Charm Cauldron: a tall luck machine, three reels of five rows and fifteen lines. A luck coin on every reel starts Hold & Win on all fifteen cells; some coins are the Mini, Minor and Major jackpots, and a full screen adds the Grand.
// Our own game in the style of the linked Good Luck Spell demo: own name, art and maths.
const strip = (text) => text.split(" ");

module.exports = makeSlot({
  key: "charmcauldron",
  name: "Charm Cauldron",
  rows: 5,
  symbols: [
    { id: "s7", name: "Pot of gold" },
    { id: "st", name: "Rainbow" },
    { id: "ml", name: "Horseshoe" },
    { id: "gr", name: "Four-leaf clover" },
    { id: "or", name: "Ladybird" },
    { id: "lm", name: "Toadstool" },
    { id: "ch", name: "Acorn" },
    { id: "W", name: "Wild cauldron" },
    { id: "C", name: "Luck coin" },
  ],
  reels: [
    strip("ch ch lm or gr lm C ch or ml lm ch st gr or lm ch ch C C or lm ml ch gr s7 lm or or gr lm ml ch or st lm gr ch or lm"),
    strip("lm lm ch or gr ch W or lm ml ch lm C gr or ch lm st or ch C C lm ml gr ch s7 or lm gr ch or ml lm ch gr or st ch lm"),
    strip("or or ch lm gr ch C lm or ml ch or st gr lm ch or lm C C ch ml lm gr or s7 ch lm gr or ch ml or ch lm st gr or lm ch"),
  ],
  lines: [
    [0, 0, 0],
    [1, 1, 1],
    [2, 2, 2],
    [3, 3, 3],
    [4, 4, 4],
    [0, 1, 2],
    [1, 2, 3],
    [2, 3, 4],
    [2, 1, 0],
    [3, 2, 1],
    [4, 3, 2],
    [0, 1, 0],
    [1, 2, 1],
    [3, 2, 3],
    [4, 3, 4],
  ],
  pays: {
    s7: { 3: 20 },
    st: { 3: 10 },
    ml: { 3: 4 },
    gr: { 3: 2.5 },
    or: { 3: 1 },
    lm: { 3: 1 },
    ch: { 3: 0.8 },
  },
  wild: { id: "W", multiplier: 1 },
  coin: {
    id: "C",
    trigger: "every-reel",
    respins: 3,
    chance: 0.05,
    grand: 150,
    values: [
      { v: 0.5, w: 32 },
      { v: 1, w: 28 },
      { v: 2, w: 16 },
      { v: 3, w: 10 },
      { v: 5, w: 6 },
      { v: 8, w: 4, tag: "mini" },
      { v: 15, w: 3, tag: "minor" },
      { v: 30, w: 1, tag: "major" },
    ],
  },
});
