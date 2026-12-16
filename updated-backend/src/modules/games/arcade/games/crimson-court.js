const { makeSlot } = require("../slot-kit");
const { LINES_5X4, strips } = require("../slot-layout");

// Crimson Court: five reels of four rows, twenty lines in a tyrant king's throne room. The crimson crown is wild and comes in stacks on the middle reels. Three or more royal seals award free spins, on strips with far more crown stacks. The free spins can be bought.
// Our own game in the style of the linked The King: Crimson Crown demo: own name, art and maths.
module.exports = makeSlot({
  key: "crimsoncourt",
  name: "Crimson Court",
  rows: 4,
  symbols: [
    { id: "W", name: "Crimson crown" },
    { id: "crown", name: "Tyrant king" },
    { id: "ru", name: "Queen" },
    { id: "sa", name: "Executioner knight" },
    { id: "em", name: "Jester" },
    { id: "A", name: "Goblet" },
    { id: "K", name: "Scepter" },
    { id: "Q", name: "Signet ring" },
    { id: "J", name: "Ruby dagger" },
    { id: "S", name: "Royal seal" },
  ],
  reels: strips(1732, [["W", 1, 3], ["crown", 3], ["ru", 4], ["sa", 4], ["em", 4], ["A", 5], ["K", 5], ["Q", 6], ["J", 6], ["S", 1]], { W: [1, 2, 3] }),
  lines: LINES_5X4,
  pays: {
    crown: { 3: 1, 4: 2.5, 5: 5 },
    ru: { 3: 0.8, 4: 2, 5: 4 },
    sa: { 3: 0.6, 4: 1.5, 5: 4 },
    em: { 3: 0.6, 4: 1.5, 5: 4 },
    A: { 3: 0.3, 4: 0.8, 5: 2 },
    K: { 3: 0.3, 4: 0.8, 5: 2 },
    Q: { 3: 0.2, 4: 0.5, 5: 1.5 },
    J: { 3: 0.2, 4: 0.5, 5: 1.5 },
  },
  wild: { id: "W", multiplier: 1 },
  scatter: {
    id: "S",
    need: 3,
    free: {
      spins: { 3: 8 },
      multiplier: 1,
      reels: strips(1733, [["W", 2, 4], ["crown", 3], ["ru", 4], ["sa", 4], ["em", 4], ["A", 5], ["K", 5], ["Q", 6], ["J", 6]], { W: [1, 2, 3] }),
    },
  },
  buy: "free",
});
