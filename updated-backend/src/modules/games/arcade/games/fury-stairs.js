const { tower } = require("./tower");

// Fury Stairs: climb 13 rows of stairs, narrower as they rise (20 blocks at
// the bottom to 8 at the top); each row hides 1 to 5 fireballs (the
// player's choice). Step on a safe block to climb; a fireball ends the run.
module.exports = tower({
  key: "furystairs",
  name: "Fury Stairs",
  rows: [20, 19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8],
  levels: { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 },
  defaultLevel: "1",
});
