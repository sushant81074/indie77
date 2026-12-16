const random = require("../../../../core/random");

// Rocket Dice: choose a number 1-6 and Over or Under; the dice cup rolls one
// die. Over wins on a higher number, Under on a lower one (the number itself
// loses). Pays rtp / chance. One click.
const chance = (side, n) => (side === "over" ? (6 - n) / 6 : (n - 1) / 6);

module.exports = {
  key: "rocketdice",
  name: "Rocket Dice",
  kind: "single",
  info: (rtp) => ({
    pays: Object.fromEntries(["over", "under"].map((side) => [side, Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [n, chance(side, n) > 0 ? rtp / chance(side, n) : null]))])),
  }),
  validate: (body) => {
    const number = Number(body.number);
    const side = String(body.side ?? "");
    if (!["over", "under"].includes(side)) return { error: "Choose Over or Under." };
    if (!Number.isInteger(number) || number < 1 || number > 6) return { error: "Choose a number from 1 to 6." };
    if (chance(side, number) === 0) return { error: side === "over" ? "Nothing is over 6." : "Nothing is under 1." };
    return { params: { number, side } };
  },
  maxMultiplier: (params, rtp) => rtp / chance(params.side, params.number),
  draw: () => ({ die: random.integer(1, 6) }),
  settle: (params, result, rtp) => {
    const won = params.side === "over" ? result.die > params.number : result.die < params.number;
    return { won, multiplier: won ? rtp / chance(params.side, params.number) : 0 };
  },
  chance,
};
