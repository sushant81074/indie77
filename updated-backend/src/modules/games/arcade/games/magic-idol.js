const random = require("../../../../core/random");

// Magic Idol: a wheel of the numbers 1-10, each yellow (1, 2, 4, 6, 7) or
// orange (3, 5, 8, 9, 10). Bet on one number (1 in 10) or on Odd, Even,
// Yellow, Orange, 1-5 or 6-10 (1 in 2); the wheel spins and the arrow picks
// a number. Each bet pays rtp / its chance.
const YELLOW = [1, 2, 4, 6, 7];
const colourOf = (n) => (YELLOW.includes(n) ? "yellow" : "orange");
const GROUPS = {
  low: (n) => n <= 5,
  high: (n) => n >= 6,
  odd: (n) => n % 2 === 1,
  even: (n) => n % 2 === 0,
  yellow: (n) => colourOf(n) === "yellow",
  orange: (n) => colourOf(n) === "orange",
};
const hits = (bet, n) => (/^n\d+$/.test(bet) ? Number(bet.slice(1)) === n : GROUPS[bet](n));
const valid = (bet) => (/^n(10|[1-9])$/.test(bet) ? true : Object.hasOwn(GROUPS, bet));
const chance = (bet) => (bet.startsWith("n") ? 1 / 10 : 1 / 2);

module.exports = {
  key: "magicidol",
  name: "Magic Idol",
  kind: "single",
  info: (rtp) => ({ yellow: YELLOW, pays: { number: rtp * 10, even_money: rtp * 2 } }),
  validate: (body) => {
    const bet = String(body.bet ?? "");
    if (!valid(bet)) return { error: "Choose a number or a group." };
    return { params: { bet } };
  },
  maxMultiplier: (params, rtp) => rtp / chance(params.bet),
  draw: () => {
    const number = random.integer(1, 10);
    return { number, colour: colourOf(number) };
  },
  settle: (params, result, rtp) => {
    const won = hits(params.bet, result.number);
    return { won, multiplier: won ? rtp / chance(params.bet) : 0 };
  },
  chance,
  hits,
  colourOf,
};
