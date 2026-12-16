const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Thunderclap Sevens: five reels, ten lines of sevens, bars and fruit in a thunderstorm. On any spin the thunder wheel may strike: it multiplies the spin's line wins by 2, 3, 5 or 12. Three or more storm bolts award free spins in which every win pays double (the wheel rests). The free spins can be bought.
// Our own game in the style of the linked Thunder Mega Sevens demo: own name, art and maths.
const parts = [["r7", 1], ["b7", 2], ["bar", 3], ["bl", 3], ["ml", 4], ["pl", 5], ["lm", 6], ["ch", 6]];

module.exports = makeSlot({
  key: "thunderclap",
  name: "Thunderclap Sevens",
  symbols: [
    { id: "r7", name: "Red seven" },
    { id: "b7", name: "Blue seven" },
    { id: "bar", name: "Bar" },
    { id: "bl", name: "Bell" },
    { id: "ml", name: "Watermelon" },
    { id: "pl", name: "Plum" },
    { id: "lm", name: "Lemon" },
    { id: "ch", name: "Cherry" },
    { id: "W", name: "Wild" },
    { id: "S", name: "Storm bolt" },
  ],
  reels: strips(3120, [...parts, ["W", 2], ["S", 1]], { W: [1, 2, 3] }),
  lines: LINES_5X3,
  pays: {
    r7: { 3: 3, 4: 8, 5: 20 },
    b7: { 3: 2, 4: 5, 5: 12 },
    bar: { 3: 1.5, 4: 4, 5: 10 },
    bl: { 3: 1.2, 4: 3, 5: 8 },
    ml: { 3: 0.8, 4: 2, 5: 5 },
    pl: { 3: 0.6, 4: 1.5, 5: 4 },
    lm: { 3: 0.5, 4: 1.2, 5: 3 },
    ch: { 3: 0.5, 4: 1.2, 5: 3 },
  },
  groups: [{ key: "any7", name: "Any sevens", members: ["r7", "b7"], pays: { 3: 1.5, 4: 4, 5: 10 } }],
  wild: { id: "W", multiplier: 1 },
  multiplierReel: [
    { m: 1, w: 880 },
    { m: 2, w: 60 },
    { m: 3, w: 35 },
    { m: 5, w: 18 },
    { m: 12, w: 7 },
  ],
  multiplierStyle: "wheel",
  scatter: { id: "S", need: 3, free: { spins: { 3: 8 }, multiplier: 2 } },
  buy: "free",
});
