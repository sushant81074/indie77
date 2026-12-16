const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Carnival Heat: five reels, ten lines on a samba carnival night. The feather mask is wild on reels 2 to 4. Every float opens on the same symbol. The drum beside the reels multiplies the line wins by 1, 2, 3 or 5. Three or more surdo drums award 8 free spins, every win x2. The free spins can be bought.
// Our own game in the style of the linked Hot Rio Nights demo: own name, art and maths.
const BASE = [["H1", 3], ["H2", 4], ["H3", 4], ["H4", 5], ["L1", 6], ["L2", 6], ["L3", 7], ["L4", 7]];

module.exports = makeSlot({
  key: "carnivalheat",
  name: "Carnival Heat",
  symbols: [
    { id: "H1", name: "Samba drummer" },
    { id: "H2", name: "Carnival queen" },
    { id: "H3", name: "Parrot" },
    { id: "H4", name: "Feather headdress" },
    { id: "L1", name: "Maracas" },
    { id: "L2", name: "Cocktail" },
    { id: "L3", name: "Pineapple" },
    { id: "L4", name: "Tambourine" },
    { id: "W", name: "Feather mask" },
    { id: "M", name: "Parade float" },
    { id: "S", name: "Surdo drum" },
  ],
  reels: strips(10882, [...BASE, ["W", 2], ["M", 2], ["S", 1], ["S", 1, 1, [2]]], { W: [1, 2, 3] }),
  lines: LINES_5X3,
  pays: {
    H1: { 3: 2, 4: 5, 5: 15 },
    H2: { 3: 1.5, 4: 4, 5: 12 },
    H3: { 3: 1.2, 4: 3, 5: 10 },
    H4: { 3: 1, 4: 2.5, 5: 8 },
    L1: { 3: 0.5, 4: 1.2, 5: 4 },
    L2: { 3: 0.5, 4: 1.2, 5: 4 },
    L3: { 3: 0.4, 4: 1, 5: 3 },
    L4: { 3: 0.4, 4: 1, 5: 3 },
  },
  wild: { id: "W", multiplier: 1 },
  mystery: {
    id: "M",
    reveals: [
      { id: "H1", w: 2 },
      { id: "H2", w: 4 },
      { id: "H3", w: 6 },
      { id: "H4", w: 8 },
      { id: "L1", w: 12 },
      { id: "L2", w: 12 },
      { id: "L3", w: 14 },
      { id: "L4", w: 14 },
    ],
  },
  multiplierReel: [
    { m: 1, w: 70 },
    { m: 2, w: 18 },
    { m: 3, w: 8 },
    { m: 5, w: 4 },
  ],
  multiplierStyle: "reel",
  scatter: { id: "S", need: 3, free: { spins: { 3: 8 }, multiplier: 2 } },
  buy: "free",
});
