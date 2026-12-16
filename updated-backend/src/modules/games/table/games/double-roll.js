const { colourRoll } = require("./colour-roll");

// Double Roll: a strip of 15 tiles, 0 green, 1-7 red and 8-14 black, rolls
// under the pointer. Red and black pay about x2, green about x14.
module.exports = colourRoll({ key: "doubleroll", name: "Double Roll", colours: ["green", "red", "black"], labels: { red: "Red", green: "Green", black: "Black" } });
