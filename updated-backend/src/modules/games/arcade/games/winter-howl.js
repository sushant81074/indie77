const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Winter Howl: five reels of four rows, twenty lines in a moonlit pine
// forest. The wolf is wild and lands in stacks of four on reels 2 to 4.
// Three or more howling moons anywhere award 10 free spins on reels with
// more wolf stacks, where every win pays double. The free spins can be
// bought.
const BASE = [["stag", 3], ["owl", 3], ["bear", 4], ["raven", 4], ["A", 6], ["K", 6], ["Q", 7], ["J", 7]];

module.exports = makeSlot({
  key: "winterhowl",
  name: "Winter Howl",
  rows: 4,
  symbols: [
    { id: "stag", name: "Stag" },
    { id: "owl", name: "Snow owl" },
    { id: "bear", name: "Bear" },
    { id: "raven", name: "Raven" },
    { id: "A", name: "Pine cone" },
    { id: "K", name: "Snowflake" },
    { id: "Q", name: "Lantern" },
    { id: "J", name: "Paw print" },
    { id: "W", name: "Wolf" },
    { id: "S", name: "Howling moon" },
  ],
  reels: strips(7701, [...BASE, ["W", 1, 4], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
  lines: LINES_5X4,
  pays: {
    stag: { 3: 1.5, 4: 4, 5: 15 },
    owl: { 3: 1.2, 4: 3, 5: 10 },
    bear: { 3: 1, 4: 2.5, 5: 8 },
    raven: { 3: 1, 4: 2.5, 5: 8 },
    A: { 3: 0.5, 4: 1.2, 5: 4 },
    K: { 3: 0.5, 4: 1.2, 5: 4 },
    Q: { 3: 0.4, 4: 1, 5: 3 },
    J: { 3: 0.4, 4: 1, 5: 3 },
  },
  wild: { id: "W", multiplier: 1 },
  scatter: { id: "S", need: 3, free: { spins: { 3: 10 }, reels: strips(7713, [...BASE, ["W", 2, 4]], { W: [1, 2, 3] }), multiplier: 2 } },
  buy: "free",
});
