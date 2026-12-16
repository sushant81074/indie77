// Mirrors the server's flight maths so the multiplier can be drawn every
// frame: it grows as e^(growth * seconds since take-off).
export const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;
export const multiplierAt = (ms, growth) => Math.max(1, floor2(Math.exp((growth * ms) / 1000)));

// 5X Aviator: what over/under a target pays (the server's exact odds,
// shown floored to cents).
export const predictionOdds = (rtp, target) => {
  const over = target <= 1 ? 1 : Math.min(1, rtp / target);
  const under = 1 - over;
  return { over: over > 0 ? rtp / over : 0, under: under > 0 ? rtp / under : 0 };
};

export const formatX = (value) => `${floor2(value).toFixed(2)}x`;

// The lowest auto cash-out a player may set in any crash game (the server checks it too).
export const MIN_AUTO_CASHOUT = 2;

// The bet amount's −/+ step grows with the amount: 20 up to 100, 50 up to 500, 100 up to
// 1,000, then 500 up to 5,000, 1,000 up to 10,000, 5,000 up to 50,000 and 10,000 beyond.
// Each press lands on the next round number of the band (10 → 20 → 40 … 100 → 150 …).
const BANDS = [
  [100, 20],
  [500, 50],
  [1000, 100],
  [5000, 500],
  [10000, 1000],
  [50000, 5000],
  [Infinity, 10000],
];
const stepAbove = (value) => BANDS.find(([top]) => value < top)[1];
const stepBelow = (value) => BANDS.find(([top]) => value <= top)[1];
export const amountUp = (value) => {
  const step = stepAbove(value);
  return Math.floor(value / step + 1e-9) * step + step;
};
export const amountDown = (value) => {
  const step = stepBelow(value);
  return Math.ceil(value / step - 1e-9) * step - step;
};

// The standard crash colours for a past multiplier: blue under 2x, purple to 10x, pink beyond.
export const multiplierTier = (value) => (value >= 10 ? "pink" : value >= 2 ? "purple" : "blue");
export const TIER_COLOUR = { blue: "#34b4ff", purple: "#a35cff", pink: "#e441d4" };

// An amount the way the bet slip's button shows it: "1,250.00 INR".
export const slipMoney = (value) => `${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} INR`;

// Auto cash-out steps: 0.10 under 3x, 0.50 under 10x, 1 under 100x, then 10.
const MULT_BANDS = [[3, 0.1], [10, 0.5], [100, 1], [Infinity, 10]];
const round2 = (v) => Math.round(v * 100) / 100;
/** One step up from multiplier `v`, landing on the step grid. */
export const multiplierUp = (v) => {
  const s = MULT_BANDS.find(([top]) => v < top)[1];
  return round2(Math.floor(v / s + 1e-9) * s + s);
};
/** One step down from multiplier `v`, never under `min`. */
export const multiplierDown = (v, min = MIN_AUTO_CASHOUT) => {
  const s = MULT_BANDS.find(([top]) => v <= top)[1];
  return Math.max(min, round2(Math.ceil(v / s - 1e-9) * s - s));
};
