const { minesGame } = require("./mines");

// Mines: the classic 5x5 field, 1-24 mines. Every gem is priced at its fair
// odds with the house edge taken once (see mines.js), so cashing out after
// any number of gems returns exactly rtp.
module.exports = minesGame({ key: "mines", name: "Mines", grids: { 5: { min: 1, max: 24, default: 3 } } });
