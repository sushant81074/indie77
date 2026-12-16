// K3 options (ids are fixed; the game logic in k3.rules.js depends on them).
// Odds are the standard K3 table: each pays about 96% of a fair price.
const SUM_TIMES = { 3: 207.36, 4: 69.12, 5: 34.56, 6: 20.74, 7: 13.83, 8: 9.88, 9: 8.3, 10: 7.68 };
const sumTimes = (total) => SUM_TIMES[total <= 10 ? total : 21 - total];

module.exports = [
  ...Array.from({ length: 16 }, (_, i) => ({ id: i + 1, option_name: "total", option_value: String(i + 3), times: sumTimes(i + 3) })),
  { id: 17, option_name: "total", option_value: "big", times: 1.92 },
  { id: 18, option_name: "total", option_value: "small", times: 1.92 },
  { id: 19, option_name: "total", option_value: "odd", times: 1.92 },
  { id: 20, option_name: "total", option_value: "even", times: 1.92 },
  { id: 21, option_name: "2same", option_value: "2 matching numbers", times: 13.83 },
  { id: 22, option_name: "2same", option_value: "a pair of unique numbers", times: 69.12 },
  { id: 23, option_name: "3same", option_value: "3 same numbers", times: 207.36 },
  { id: 24, option_name: "3same", option_value: "any 3 same", times: 34.56 },
  { id: 25, option_name: "diffrent", option_value: "3 diffrent numbers", times: 34.56 },
  { id: 26, option_name: "diffrent", option_value: "3 continuous numbers", times: 8.64 },
  { id: 27, option_name: "diffrent", option_value: "2 diffrent numbers", times: 6.91 },
];
