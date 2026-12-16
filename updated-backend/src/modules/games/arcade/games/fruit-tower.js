const { tower } = require("./tower");

// Fruit Tower: 10 levels of 5 barrels. Levels 1-4 hide 4 fruits and 1 skull
// coin, 5-7 3 fruits and 2 skulls, 8-9 2 fruits and 3 skulls and the top
// level 1 fruit and 4 skulls. Open a fruit to climb; a skull ends the game.
// Cash out after any fruit; clearing level 10 cashes out on its own.
module.exports = tower({
  key: "fruittower",
  name: "Fruit Tower",
  rows: [5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
  levels: { classic: [1, 1, 1, 1, 2, 2, 2, 3, 3, 4] },
  defaultLevel: "classic",
});
