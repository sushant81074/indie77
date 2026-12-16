const { makeSlot } = require("../slot-kit");
const { boosterModes, strips } = require("../slot-layout");

// Savanna Coins: three reels of five rows and nothing but coins. Four or
// more coins anywhere start Hold & Win, and one, two or all three totems
// light for it:
//   Lion      golden lions may land: each pays every coin again at the end
//   Sun       the whole feature pays x2 or x3
//   Acacia    three extra coins land before the first respin
// Some coins are the Mini, Minor and Major; a full screen adds the Grand. The
// feature can be bought.
module.exports = makeSlot({
  key: "savannacoins",
  name: "Savanna Coins",
  rows: 5,
  symbols: [
    { id: "C", name: "Savanna coin" },
    { id: "x", name: "Empty" },
  ],
  reels: strips(7501, [["C", 3], ["x", 27]], {}, 3),
  lines: [],
  pays: {},
  coin: {
    id: "C",
    need: 4,
    respins: 3,
    chance: 0.05,
    grand: 150,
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
    modes: boosterModes(
      [
        { key: "lion", name: "Lion", collect: 0.1 },
        { key: "sun", name: "Sun", multipliers: [{ m: 2, w: 3 }, { m: 3, w: 1 }] },
        { key: "acacia", name: "Acacia", extra: 3 },
      ],
      [24, 8, 4],
    ),
  },
  buy: "coin",
});
