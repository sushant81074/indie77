const { makeSlot } = require("../slot-kit");
const { strips } = require("../slot-layout");

// Bison Coin Rush: three reels of five rows and nothing but coins. There are
// no lines: four or more coins anywhere start Hold & Win. In the feature a
// golden bison may land instead of a coin; when the respins end, every
// bison pays the total of all the coins again. Some coins are the Mini,
// Minor and Major jackpots; a full screen adds the Grand. The feature can be
// bought.
module.exports = makeSlot({
  key: "bisoncoinrush",
  name: "Bison Coin Rush",
  rows: 5,
  symbols: [
    { id: "C", name: "Bison coin" },
    { id: "x", name: "Empty" },
  ],
  reels: strips(7301, [["C", 3], ["x", 27]], {}, 3),
  lines: [],
  pays: {},
  coin: {
    id: "C",
    need: 4,
    respins: 3,
    chance: 0.05,
    grand: 150,
    collector: { chance: 0.08 },
    values: [
      { v: 0.3, w: 30 },
      { v: 0.5, w: 28 },
      { v: 1, w: 20 },
      { v: 2, w: 10 },
      { v: 3, w: 5 },
      { v: 5, w: 4, tag: "mini" },
      { v: 12, w: 2, tag: "minor" },
      { v: 30, w: 1, tag: "major" },
    ],
  },
  buy: "coin",
});
