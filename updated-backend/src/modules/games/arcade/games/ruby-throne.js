const { makeSlot } = require("../slot-kit");

// Ruby Throne: five reels, ten lines of crown jewels. The wild (reels 2 to 4) stands in for any jewel and doubles the win it completes. Three or more ruby orbs anywhere spin the prize wheel; four orbs double its prize and five pay it four times.
// Our own game in the style of the linked Crimson Crown demo: own name, art and maths.
const strip = (text) => text.split(" ");

module.exports = makeSlot({
  key: "rubythrone",
  name: "Ruby Throne",
  symbols: [
    { id: "dia", name: "Ruby crown" },
    { id: "crown", name: "Royal orb" },
    { id: "star", name: "Scepter" },
    { id: "ru", name: "Ruby" },
    { id: "to", name: "Topaz" },
    { id: "am", name: "Amethyst" },
    { id: "sa", name: "Sapphire" },
    { id: "em", name: "Emerald" },
    { id: "W", name: "Wild" },
    { id: "S", name: "Ruby orb" },
  ],
  reels: [
    strip("em sa am to em ru sa star am em to S sa crown em am to ru sa em dia am to sa em star am ru to sa"),
    strip("sa em to am W sa ru em star to am S em crown sa to am em ru W sa dia em am S star sa em am ru"),
    strip("am to em sa ru em W am star sa to em S am crown to sa em ru am W em dia sa to star am em sa ru"),
    strip("to am sa em W to ru sa star em am S to crown am em sa ru to W am dia em sa star to am em sa ru"),
    strip("em to sa am ru em sa star to am em S sa crown am to em ru sa am dia to em sa star am to em sa ru"),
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
    dia: { 3: 3, 4: 8, 5: 20 },
    crown: { 3: 2, 4: 5, 5: 15 },
    star: { 3: 1.5, 4: 4, 5: 10 },
    ru: { 3: 1.2, 4: 3, 5: 8 },
    to: { 3: 1, 4: 2, 5: 5 },
    am: { 3: 1, 4: 2, 5: 5 },
    sa: { 3: 0.6, 4: 1.5, 5: 4 },
    em: { 3: 0.6, 4: 1.5, 5: 4 },
  },
  wild: { id: "W", multiplier: 2 },
  scatter: {
    id: "S",
    need: 3,
    boost: { 3: 1, 4: 2, 5: 4 },
    prizes: [
      { m: 5, w: 30 },
      { m: 8, w: 24 },
      { m: 10, w: 18 },
      { m: 15, w: 12 },
      { m: 20, w: 8 },
      { m: 25, w: 5 },
      { m: 40, w: 2 },
      { m: 50, w: 1 },
    ],
  },
});
