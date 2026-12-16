const { tower } = require("./tower");

// Pumpkin Patch: 10 rows of 5 pumpkins in a haunted field. Rows 1-4 hide 4
// treats and 1 rotten jack, 5-7 3 treats and 2 jacks, 8-9 2 treats and 3
// jacks and the top row 1 treat and 4 jacks. Carve a treat to climb; a rotten
// jack ends the game. Cash out after any treat; clearing row 10 cashes out on
// its own. Our own game in the style of the linked Pumpkin Master demo.
module.exports = tower({
  key: "pumpkinpatch",
  name: "Pumpkin Patch",
  rows: [5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
  levels: { classic: [1, 1, 1, 1, 2, 2, 2, 3, 3, 4] },
  defaultLevel: "classic",
});
