const random = require("../../../../core/random");

// Dice (Dice Battery): pick a number from 2 to 98 and Over or Under; a number
// from 1 to 100 is rolled. Under N wins on 1..N-1 (chance (N-1)/100), Over N
// on N+1..100 (chance (100-N)/100). Pays rtp / chance. One click.
const chance = (side, n) => (side === "over" ? (100 - n) / 100 : (n - 1) / 100);

module.exports = {
  key: "dice",
  name: "Dice",
  kind: "single",
  info: () => ({ min: 2, max: 98 }),
  validate: (body) => {
    const number = Number(body.number);
    const side = String(body.side ?? "");
    if (!["over", "under"].includes(side)) return { error: "Choose Over or Under." };
    if (!Number.isInteger(number) || number < 2 || number > 98) return { error: "Choose a number from 2 to 98." };
    return { params: { number, side } };
  },
  maxMultiplier: (params, rtp) => rtp / chance(params.side, params.number),
  draw: () => ({ roll: random.integer(1, 100) }),
  settle: (params, result, rtp) => {
    const won = params.side === "over" ? result.roll > params.number : result.roll < params.number;
    return { won, multiplier: won ? rtp / chance(params.side, params.number) : 0 };
  },
  chance,
};
