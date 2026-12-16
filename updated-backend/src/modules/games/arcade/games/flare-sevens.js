const { makeSlot } = require("../slot-kit");

// Flare Sevens: three reels, five lines of hot fruit. A flare coin on every reel starts Hold & Win. In the feature a fire chest may land instead of a coin: when the respins end, every chest pays the total of all the coins on the screen. Some coins are the Mini, Minor and Major jackpots, and a full screen adds the Grand.
// Our own game in the style of the linked Coinburst Sevens demo: own name, art and maths.
const strip = (text) => text.split(" ");

module.exports = makeSlot({
  key: "flaresevens",
  name: "Flare Sevens",
  symbols: [
    { id: "gem", name: "Burning seven" },
    { id: "hat", name: "Bar" },
    { id: "lamp", name: "Plum" },
    { id: "cart", name: "Orange" },
    { id: "pick", name: "Lemon" },
    { id: "tnt", name: "Cherry" },
    { id: "W", name: "Wild" },
    { id: "C", name: "Flare coin" },
  ],
  reels: [
    strip("tnt pick cart C lamp tnt pick hat cart tnt lamp pick C cart tnt gem pick tnt cart hat pick lamp C tnt pick cart W lamp"),
    strip("pick tnt cart lamp C pick tnt hat cart pick tnt C lamp cart tnt gem pick cart W tnt hat pick lamp C cart tnt pick lamp"),
    strip("cart pick tnt C lamp pick cart hat tnt pick C cart lamp tnt pick gem cart tnt pick hat W cart lamp C pick tnt cart lamp"),
  ],
  lines: [
    [1, 1, 1],
    [0, 0, 0],
    [2, 2, 2],
    [0, 1, 2],
    [2, 1, 0],
  ],
  pays: {
    gem: { 3: 25 },
    hat: { 3: 10 },
    lamp: { 3: 5 },
    cart: { 3: 2 },
    pick: { 3: 1.5 },
    tnt: { 3: 1.5 },
  },
  wild: { id: "W", multiplier: 1 },
  coin: {
    id: "C",
    trigger: "every-reel",
    respins: 3,
    chance: 0.055,
    grand: 100,
    collector: { chance: 0.12 },
    values: [
      { v: 0.5, w: 34 },
      { v: 1, w: 28 },
      { v: 2, w: 16 },
      { v: 3, w: 10 },
      { v: 5, w: 5 },
      { v: 8, w: 4, tag: "mini" },
      { v: 12, w: 2, tag: "minor" },
      { v: 20, w: 1, tag: "major" },
    ],
  },
});
