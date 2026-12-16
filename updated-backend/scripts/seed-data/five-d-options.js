// 5D options (ids 1-74 are fixed): for each position A-E the digits 0-9
// (9x) and odd/even/big/small (1.98x), then big/small/odd/even on the sum.
const options = [];
let id = 1;
for (const position of ["A", "B", "C", "D", "E"]) {
  for (let digit = 0; digit < 10; digit += 1) options.push({ id: id++, option_name: position, option_value: String(digit), times: 9 });
  for (const value of ["odd", "even", "big", "small"]) options.push({ id: id++, option_name: position, option_value: value, times: 1.98 });
}
for (const value of ["big", "small", "odd", "even"]) options.push({ id: id++, option_name: "sum", option_value: value, times: 1.98 });

module.exports = options;
