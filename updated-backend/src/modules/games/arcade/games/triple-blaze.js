const { makeSlot } = require("../slot-kit");

// Triple Blaze: three reels, five lines of scorching sevens. Three or more blaze coins on the screen start Hold & Win under one of three burners:
//   Blue     four respins instead of three
//   Orange   every coin is worth one bet more
//   White    the whole feature is multiplied (x2 or x3)
// A full screen of nine coins adds the grand prize.
// Our own game in the style of the linked Hot Triple Sevens demo: own name, art and maths.
const strip = (text) => text.split(" ");

module.exports = makeSlot({
  key: "tripleblaze",
  name: "Triple Blaze",
  symbols: [
    { id: "drag", name: "Triple seven" },
    { id: "koi", name: "Double seven" },
    { id: "lotus", name: "Seven" },
    { id: "fan", name: "Triple bar" },
    { id: "knot", name: "Bell" },
    { id: "crk", name: "Cherry" },
    { id: "W", name: "Wild" },
    { id: "C", name: "Blaze coin" },
  ],
  reels: [
    strip("crk knot fan C lotus crk knot koi fan crk C knot lotus crk fan drag knot crk fan koi knot lotus C crk knot fan W lotus"),
    strip("knot crk fan lotus C knot crk koi fan knot crk C lotus fan crk drag knot fan W crk koi knot lotus C fan crk knot lotus"),
    strip("fan knot crk C lotus knot fan koi crk knot C fan lotus crk knot drag fan crk knot koi W fan lotus C knot crk fan lotus"),
  ],
  lines: [
    [1, 1, 1],
    [0, 0, 0],
    [2, 2, 2],
    [0, 1, 2],
    [2, 1, 0],
  ],
  pays: {
    drag: { 3: 25 },
    koi: { 3: 10 },
    lotus: { 3: 5 },
    fan: { 3: 2 },
    knot: { 3: 1.5 },
    crk: { 3: 1.5 },
  },
  wild: { id: "W", multiplier: 1 },
  coin: {
    id: "C",
    need: 3,
    respins: 3,
    chance: 0.055,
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
      { key: "blue", name: "Blue burner", w: 45, respins: 4 },
      { key: "orange", name: "Orange burner", w: 35, boost: 1 },
      { key: "white", name: "White burner", w: 20, multipliers: [{ m: 2, w: 3 }, { m: 3, w: 1 }] },
    ],
  },
});
