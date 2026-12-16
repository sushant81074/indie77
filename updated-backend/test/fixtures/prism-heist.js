const { makeSlot } = require("../../src/modules/games/arcade/slot-kit");
const { strips } = require("../../src/modules/games/arcade/slot-layout");

// Prism Heist: nine cells and nothing but diamonds. There are no lines:
// three or more diamonds anywhere start Hold & Win. In the feature a prism
// may land instead of a diamond; when the respins end, every prism pays the
// total of all the diamonds again. Some diamonds are the Mini, Minor and
// Major jackpots; a full screen adds the Grand. The feature can be bought.
module.exports = makeSlot({
  key: "prismheist",
  name: "Prism Heist",
  symbols: [
    { id: "C", name: "Diamond" },
    { id: "x", name: "Empty" },
  ],
  reels: strips(1701, [["C", 3], ["x", 21]], {}, 3),
  lines: [],
  pays: {},
  coin: {
    id: "C",
    need: 3,
    respins: 3,
    chance: 0.06,
    grand: 100,
    collector: { chance: 0.1 },
    values: [
      { v: 0.3, w: 30 },
      { v: 0.5, w: 28 },
      { v: 1, w: 20 },
      { v: 2, w: 10 },
      { v: 3, w: 5 },
      { v: 5, w: 4, tag: "mini" },
      { v: 10, w: 2, tag: "minor" },
      { v: 20, w: 1, tag: "major" },
    ],
  },
  buy: "coin",
});
