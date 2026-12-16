const { makeSlot } = require("../slot-kit");
const { LINES_5X3, strips } = require("../slot-layout");

// Hex & Hat: five reels, ten lines in a sorcerer's tower. The wild lands on the middle reels. Three or more crystal balls award free spins in which every win pays double. The free spins can be bought.
// Our own game in the style of the linked Hocus Pocus Sorcery demo: own name, art and maths.
const parts = [["pump", 2], ["egg", 3], ["corn", 4], ["carrot", 4], ["A", 5], ["K", 5], ["Q", 6], ["J", 6]];

module.exports = makeSlot({
  key: "hexhat",
  name: "Hex & Hat",
  symbols: [
    { id: "pump", name: "Witch" },
    { id: "egg", name: "Wizard" },
    { id: "corn", name: "Black cat" },
    { id: "carrot", name: "Owl" },
    { id: "A", name: "Potion" },
    { id: "K", name: "Spellbook" },
    { id: "Q", name: "Candle" },
    { id: "J", name: "Wand" },
    { id: "W", name: "Magic hat" },
    { id: "S", name: "Crystal ball" },
  ],
  reels: strips(3340, [...parts, ["W", 2], ["S", 1]], { W: [1, 2, 3] }),
  lines: LINES_5X3,
  pays: {
    pump: { 3: 2, 4: 5, 5: 10 },
    egg: { 3: 1.5, 4: 4, 5: 8 },
    corn: { 3: 1.2, 4: 3, 5: 6 },
    carrot: { 3: 1, 4: 2.5, 5: 5 },
    A: { 3: 0.8, 4: 2, 5: 5 },
    K: { 3: 0.8, 4: 2, 5: 5 },
    Q: { 3: 0.6, 4: 1.5, 5: 4 },
    J: { 3: 0.6, 4: 1.5, 5: 4 },
  },
  wild: { id: "W", multiplier: 1 },
  scatter: { id: "S", need: 3, free: { spins: { 3: 8 }, multiplier: 2, reels: strips(3341, [...parts, ["W", 5]], { W: [1, 2, 3] }) } },
  buy: "free",
});
