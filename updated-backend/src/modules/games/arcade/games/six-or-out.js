const { minesGame } = require("./mines");

// Six or Out: a 5x5 field of balls hiding big sixes and wickets; choose 1
// to 24 wickets. Each six found raises the win; a wicket ends the innings.
module.exports = minesGame({
  key: "sixorout",
  name: "Six or Out",
  grids: { 5: { min: 1, max: 24, default: 3 } },
  defaultSide: 5,
});
