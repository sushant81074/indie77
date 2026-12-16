const { minesGame } = require("./mines");

// Cricket Mines (Wicket Blast): a 3x3, 5x5 or 7x7 field hiding wickets;
// every batsman found is a safe tile.
module.exports = minesGame({
  key: "cricketmines",
  name: "Cricket Mines",
  grids: {
    3: { min: 1, max: 8, default: 2 },
    5: { min: 1, max: 24, default: 3 },
    7: { min: 1, max: 48, default: 6 },
  },
  defaultSide: 5,
});
