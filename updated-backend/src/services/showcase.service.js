const { FOREIGN_NAMES, INDIAN_NAMES } = require("../data/display-names");

const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Random first name, Indian or foreign with equal odds.
const randomDisplayName = () => (Math.random() < 0.5 ? pick(FOREIGN_NAMES) : pick(INDIAN_NAMES));

// Skewed towards small amounts, in multiples of 5.
const randomShowcaseAmount = () => {
  const value = Math.random();
  return Math.floor(value * value * 300000) * 5;
};

// Decorative list of "players at the table".
const randomPlayers = (count = 20) =>
  Array.from({ length: count }, () => ({ PlayerName: randomDisplayName(), PlayerWalletBalance: randomShowcaseAmount() }));

module.exports = { randomDisplayName, randomShowcaseAmount, randomPlayers };
