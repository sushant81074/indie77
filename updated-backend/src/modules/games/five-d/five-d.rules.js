// 5D: five digits (positions A-E, 0-9). Each position has options for
// its digit, odd/even and big (5-9)/small (0-4); the "sum" options are
// big (23-45)/small and odd/even on the total of the five digits.
const POSITIONS = ["A", "B", "C", "D", "E"];
const SUM = "sum";
const SUM_BIG_FROM = 23;
const DIGIT_BIG_FROM = 5;

const matches = (value, number, bigFrom) => {
  if (value === "odd") return number % 2 === 1;
  if (value === "even") return number % 2 === 0;
  if (value === "big") return number >= bigFrom;
  if (value === "small") return number < bigFrom;
  return parseInt(value, 10) === number;
};

const optionHit = (option, digits, total) => {
  if (option.option_name === SUM) return matches(option.option_value, total, SUM_BIG_FROM);
  const position = POSITIONS.indexOf(option.option_name);
  return position !== -1 && matches(option.option_value, digits[position], DIGIT_BIG_FROM);
};

const sumOf = (digits) => digits.reduce((sum, digit) => sum + digit, 0);

/** Option ids a draw hits, position by position then the sum options. */
const optionsHit = (digits, options) => {
  const total = sumOf(digits);
  const ordered = [...POSITIONS, SUM].flatMap((name) => options.filter((option) => option.option_name === name));
  return ordered.filter((option) => optionHit(option, digits, total)).map((option) => option.id);
};

// How the sum of five digits is spread: SUM_WAYS[t] of the 100,000 draws add up to t.
const SUM_WAYS = (() => {
  let ways = [1];
  for (let i = 0; i < 5; i += 1) {
    const next = new Array(ways.length + 9).fill(0);
    ways.forEach((count, total) => {
      for (let d = 0; d < 10; d += 1) next[total + d] += count;
    });
    ways = next;
  }
  return ways;
})();

/** The exact chance that an option wins. */
const winChance = (option) => {
  if (option.option_name === SUM) return SUM_WAYS.reduce((s, ways, total) => s + (matches(option.option_value, total, SUM_BIG_FROM) ? ways : 0), 0) / 100000;
  return Array.from({ length: 10 }, (_, d) => d).filter((d) => matches(option.option_value, d, DIGIT_BIG_FROM)).length / 10;
};

/** A fair draw of five digits; when `required` is given, a fair draw among those hitting it. */
const fairDraw = (required, randomDigit) => {
  for (;;) {
    const digits = Array.from({ length: 5 }, () => randomDigit());
    if (!required || optionHit(required, digits, sumOf(digits))) return digits;
  }
};

module.exports = { POSITIONS, SUM_WAYS, optionsHit, optionHit, winChance, fairDraw, sumOf };
