const { minesGame } = require("./mines");

// Hot Mines: the desert field, 5x5 cactuses hiding 1-24 bombs.
module.exports = minesGame({ key: "hotmines", name: "Hot Mines", grids: { 5: { min: 1, max: 24, default: 2 } } });
