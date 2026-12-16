const { makeSlot } = require("../slot-kit");
const { LINES_3X3, strips } = require("../slot-layout");

// Dragon Gate: three reels, five lines, stacked symbols at a red temple gate. The dragon is wild and pays on its own. When two reels are full of one symbol (dragons count as any) and no line wins, the third reel spins once more. A whole screen of one symbol spins the fortune wheel: prizes, and the Mini, Major and Grand.
// Our own game in the style of the linked Dragon of Fortune demo: own name, art and maths.
const STACKED = [
  ["W", 1, 3],
  ["pearl", 1, 3],
  ["gong", 1, 3],
  ["peach", 2, 3],
  ["crk", 2, 3],
  ["knot", 2, 3],
  ["fan", 2, 3],
  ["cash", 2, 3],
];
const SINGLE = [
  ["pearl", 1],
  ["gong", 2],
  ["peach", 2],
  ["crk", 3],
  ["knot", 3],
  ["fan", 4],
  ["cash", 4],
];

module.exports = makeSlot({
  key: "dragongate",
  name: "Dragon Gate",
  symbols: [
    { id: "W", name: "Jade dragon" },
    { id: "pearl", name: "Lion dance head" },
    { id: "gong", name: "Golden koi" },
    { id: "peach", name: "Gong" },
    { id: "crk", name: "Gold ingot" },
    { id: "knot", name: "Firecrackers" },
    { id: "fan", name: "Lucky knot" },
    { id: "cash", name: "Paper fan" },
  ],
  reels: strips(3064, [...STACKED, ...SINGLE], {}, 3),
  lines: LINES_3X3,
  pays: {
    W: { 3: 20 },
    pearl: { 3: 8 },
    gong: { 3: 5 },
    peach: { 3: 3 },
    crk: { 3: 2 },
    knot: { 3: 1.5 },
    fan: { 3: 1 },
    cash: { 3: 0.6 },
  },
  wild: { id: "W", multiplier: 1 },
  respin: true,
  fullWheel: {
    prizes: [
      { m: 4, w: 30 },
      { m: 6, w: 24 },
      { m: 10, w: 16 },
      { m: 15, w: 10, tag: "mini" },
      { m: 30, w: 6, tag: "major" },
      { m: 100, w: 2, tag: "grand" },
    ],
  },
});
