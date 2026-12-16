const { minesGame } = require("./mines");

// Turbo Mines: four fields, 3x3, 5x5, 7x7 or 9x9, each with its own default
// and range of mines; open tiles one by one or several at once.
module.exports = minesGame({
  key: "turbomines",
  name: "Turbo Mines",
  grids: {
    3: { min: 1, max: 8, default: 2 },
    5: { min: 1, max: 24, default: 3 },
    7: { min: 1, max: 48, default: 6 },
    9: { min: 1, max: 80, default: 10 },
  },
  defaultSide: 5,
});
