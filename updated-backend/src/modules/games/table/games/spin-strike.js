const { colourRoll } = require("./colour-roll");

// Spin Strike: a 15-sector wheel of 7 blue, 7 green and 1 yellow sector.
// Blue and green pay about x2, yellow about x14 (rtp / chance).
module.exports = colourRoll({ key: "spinstrike", name: "Spin Strike", colours: ["yellow", "blue", "green"], labels: { blue: "Blue", yellow: "Yellow", green: "Green" } });
