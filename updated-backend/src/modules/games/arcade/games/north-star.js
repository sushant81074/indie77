const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// North Star Night: five reels of four rows, twenty lines on a snowy holiday night, with the symbols in stacks. Three or more north stars anywhere pay on their own: 5, 20 or 100 times the bet.
// Our own game in the style of the linked Winter Star demo: own name, art and maths.
module.exports = makeSlot({
  key: "northstar",
  name: "North Star Night",
  rows: 4,
  symbols: [
    { id: "s7", name: "Snowman" },
    { id: "bl", name: "Reindeer" },
    { id: "ml", name: "Gift sack" },
    { id: "gr", name: "Gingerbread man" },
    { id: "pl", name: "Candy cane" },
    { id: "or", name: "Bauble" },
    { id: "lm", name: "Stocking" },
    { id: "ch", name: "Sleigh bell" },
    { id: "S", name: "North star" },
  ],
  reels: strips(3452, [["s7", 1, 2], ["bl", 1, 2], ["ml", 2, 2], ["gr", 2, 2], ["pl", 2, 3], ["or", 2, 3], ["lm", 4, 3], ["ch", 4, 3], ["S", 1]]),
  lines: LINES_5X4,
  pays: {
    s7: { 3: 2.5, 4: 10, 5: 50 },
    bl: { 3: 1.5, 4: 5, 5: 20 },
    ml: { 3: 1, 4: 3, 5: 10 },
    gr: { 3: 1, 4: 3, 5: 10 },
    pl: { 3: 0.5, 4: 1.5, 5: 5 },
    or: { 3: 0.5, 4: 1.5, 5: 5 },
    lm: { 3: 0.4, 4: 1, 5: 4 },
    ch: { 3: 0.4, 4: 1, 5: 4 },
  },
  scatter: { id: "S", need: 3, style: "pay", prizes: [{ m: 1, w: 1 }], boost: { 3: 5, 4: 20, 5: 100 } },
});
