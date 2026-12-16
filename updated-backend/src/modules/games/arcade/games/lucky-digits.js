const random = require("../../../../core/random");

// Lucky Digits (the "number slot"): pick a payout from x1.01 to x100 and
// High or Low; the machine spins five reels to a number from 00000 to 99999.
// The payout sets how many numbers win: k = round(100000 x rtp / payout).
// Low wins on 0 .. k-1, High on 100000-k .. 99999 (k numbers either way).
// The exact pay is rtp x 100000 / k (within a hair of the chosen payout),
// so every bet returns exactly `rtp`.
const SPAN = 100000;
const MIN = 1.01;
const MAX = 100;
const winners = (payout, rtp) => Math.min(SPAN - 1, Math.max(1, Math.round((SPAN * rtp) / payout)));
const payOf = (k, rtp) => (rtp * SPAN) / k;

module.exports = {
  key: "luckydigits",
  name: "Lucky Digits",
  kind: "single",
  info: () => ({ min: MIN, max: MAX, span: SPAN }),
  validate: (body) => {
    const side = String(body.side ?? "");
    const payout = Math.round(Number(body.payout) * 100) / 100;
    if (!["high", "low"].includes(side)) return { error: "Choose High or Low." };
    if (!Number.isFinite(payout) || payout < MIN || payout > MAX) return { error: "Pick a payout from x1.01 to x100." };
    return { params: { side, payout } };
  },
  maxMultiplier: (params, rtp) => payOf(winners(params.payout, rtp), rtp),
  draw: () => ({ number: random.integer(0, SPAN - 1) }),
  settle: (params, result, rtp) => {
    const k = winners(params.payout, rtp);
    const won = params.side === "low" ? result.number < k : result.number >= SPAN - k;
    return { won, multiplier: won ? payOf(k, rtp) : 0, low: k, high: SPAN - k };
  },
  winners,
  payOf,
  SPAN,
};
