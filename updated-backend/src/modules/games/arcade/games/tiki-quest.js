const random = require("../../../../core/random");

// Tiki Quest: three totems shuffle and stop; one hides a coin ("1 Tiki") or
// two do ("2 Tiki"). Pick a totem: it wins with chance 1/3 or 2/3 and pays
// rtp / that chance (x2.79 and x1.395 at 93%).
const chance = (coins) => coins / 3;

module.exports = {
  key: "tikiquest",
  name: "Tiki Quest",
  kind: "single",
  info: (rtp) => ({ pays: { 1: rtp / chance(1), 2: rtp / chance(2) } }),
  validate: (body) => {
    const coins = Number(body.coins);
    const pick = Number(body.pick);
    if (![1, 2].includes(coins)) return { error: "Choose 1 Tiki or 2 Tiki." };
    if (![0, 1, 2].includes(pick)) return { error: "Pick a totem." };
    return { params: { coins, pick } };
  },
  maxMultiplier: (params, rtp) => rtp / chance(params.coins),
  // Where the coins are, for either mode: one coin, and the empty totem when two.
  draw: () => ({ one: random.integer(0, 2), empty: random.integer(0, 2) }),
  settle: (params, result, rtp) => {
    const coins = params.coins === 1 ? [result.one] : [0, 1, 2].filter((t) => t !== result.empty);
    const won = coins.includes(params.pick);
    return { won, coins, multiplier: won ? rtp / chance(params.coins) : 0 };
  },
  chance,
};
