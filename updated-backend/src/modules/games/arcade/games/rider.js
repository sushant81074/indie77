const random = require("../../../../core/random");
const { MIN_AUTO_CASHOUT, floor2 } = require("../../crash/crash.math");

// Rider: set a target multiplier (2.00, the lowest cash-out in every crash
// game, to 1000) and ride. The ride's result
// is drawn at once: floor(100 x rtp / (1 - U)) / 100 (at least 1.00), so
// P(result >= target) = rtp / target exactly. Reach the target and the bet
// pays the target. One click.
const MIN = MIN_AUTO_CASHOUT;
const MAX = 1000;

module.exports = {
  key: "rider",
  name: "Rider",
  kind: "single",
  info: (rtp) => ({ min_target: MIN, max_target: MAX, rtp }),
  validate: (body) => {
    const target = floor2(Number(body.target));
    if (!(target >= MIN && target <= MAX)) return { error: `Set a target from ${MIN.toFixed(2)}x to ${MAX}x.` };
    return { params: { target } };
  },
  maxMultiplier: (params) => params.target,
  draw: () => ({ u: random.uniform() }),
  settle: (params, result, rtp) => {
    const reached = Math.max(1, Math.min(1e6, floor2(rtp / (1 - result.u))));
    const won = reached >= params.target;
    return { result: reached, won, multiplier: won ? params.target : 0 };
  },
  chanceOf: (target, rtp) => Math.min(1, rtp / target),
};
