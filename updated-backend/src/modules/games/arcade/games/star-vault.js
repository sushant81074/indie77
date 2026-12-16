const { makeSlot } = require("../slot-kit");

// Star Vault: five reels, ten lines, wilds on the middle reels and star
// coins. Six or more coins open the vault for Hold & Win with one of its
// three reactors running:
//   Ion      four respins instead of three
//   Plasma   two extra coins are added before the first respin
//   Nova     the whole feature is doubled
// All fifteen cells full adds the grand prize.
const strip = (text) => text.split(" ");

module.exports = makeSlot({
  key: "starvault",
  name: "Star Vault",
  symbols: [
    { id: "astro", name: "Astronaut" },
    { id: "rocket", name: "Rocket" },
    { id: "planet", name: "Planet" },
    { id: "comet", name: "Comet" },
    { id: "sat", name: "Satellite" },
    { id: "moon", name: "Moon" },
    { id: "ufo", name: "Saucer" },
    { id: "W", name: "Golden star" },
    { id: "C", name: "Star coin" },
  ],
  reels: [
    strip("ufo moon sat C comet moon ufo moon planet sat ufo rocket moon sat comet sat ufo astro moon sat C C C ufo comet moon planet sat ufo moon"),
    strip("moon ufo sat comet moon ufo moon W planet ufo sat rocket moon ufo sat comet sat astro ufo moon C C planet sat W comet moon planet ufo sat"),
    strip("sat moon ufo planet moon comet sat W planet moon ufo rocket sat moon comet ufo ufo astro sat moon C C C ufo W comet sat planet moon ufo"),
    strip("ufo sat moon comet ufo sat ufo W planet sat moon rocket ufo sat moon comet moon astro sat ufo C C comet moon W comet ufo planet sat moon"),
    strip("moon ufo sat C ufo comet moon ufo planet sat moon rocket ufo sat comet sat moon astro ufo sat C C C moon comet ufo planet sat moon ufo"),
  ],
  lines: [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [2, 2, 2, 2, 2],
    [0, 1, 2, 1, 0],
    [2, 1, 0, 1, 2],
    [0, 0, 1, 2, 2],
    [2, 2, 1, 0, 0],
    [1, 0, 0, 0, 1],
    [1, 2, 2, 2, 1],
    [0, 1, 1, 1, 0],
  ],
  pays: {
    astro: { 3: 3, 4: 8, 5: 25 },
    rocket: { 3: 2, 4: 5, 5: 15 },
    planet: { 3: 1.5, 4: 4, 5: 10 },
    comet: { 3: 1.2, 4: 3, 5: 8 },
    sat: { 3: 0.8, 4: 2, 5: 5 },
    moon: { 3: 0.8, 4: 2, 5: 5 },
    ufo: { 3: 0.6, 4: 1.5, 5: 4 },
  },
  wild: { id: "W", multiplier: 1 },
  coin: {
    id: "C",
    need: 6,
    respins: 3,
    chance: 0.065,
    grand: 100,
    values: [
      { v: 0.5, w: 34 },
      { v: 1, w: 30 },
      { v: 2, w: 18 },
      { v: 3, w: 10 },
      { v: 5, w: 6 },
      { v: 10, w: 2 },
    ],
    modes: [
      { key: "ion", name: "Ion reactor", w: 45, respins: 4 },
      { key: "plasma", name: "Plasma reactor", w: 35, extra: 2 },
      { key: "nova", name: "Nova reactor", w: 20, multipliers: [{ m: 2, w: 1 }] },
    ],
  },
});
