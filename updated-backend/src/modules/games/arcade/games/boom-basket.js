const { tower } = require("./tower");

// Boom Basket: shoot up a court of 6 rows of 4 spots towards the basket;
// each row hides 1 (easy), 2 (medium) or 3 (hard) bombs.
module.exports = tower({
  key: "boombasket",
  name: "Boom Basket",
  rows: [4, 4, 4, 4, 4, 4],
  levels: { easy: 1, medium: 2, hard: 3 },
  defaultLevel: "easy",
});
