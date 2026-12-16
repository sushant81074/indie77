// Lines: 1 to 3 lines, each with a target from 2 to 98. Each line draws a
// whole number from 1 to 100 and reaches its target with chance
// (101 - target) / 100. The bet wins only if every line does, and pays
// exactly rtp / P(all lines) times the stake (shown floored to cents, paid
// to the paisa), so every choice of targets returns exactly `rtp`.
const MIN_LINES = 1;
const MAX_LINES = 3;
const MIN_TARGET = 2;
const MAX_TARGET = 98;
const MIN_MULTIPLIER = 1.05;
const MAX_MULTIPLIER = 5000;

const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;
const lineChance = (target) => (101 - target) / 100;
const winChance = (targets) => targets.reduce((p, target) => p * lineChance(target), 1);
const multiplierFor = (rtp, targets) => rtp / winChance(targets);

/** Why a set of targets can't be bet on, or null. */
const targetsError = (targets, rtp) => {
  if (!Array.isArray(targets) || targets.length < MIN_LINES || targets.length > MAX_LINES) return `Play ${MIN_LINES} to ${MAX_LINES} lines.`;
  if (targets.some((t) => !Number.isInteger(t) || t < MIN_TARGET || t > MAX_TARGET)) return `Targets must be whole numbers from ${MIN_TARGET} to ${MAX_TARGET}.`;
  const multiplier = multiplierFor(rtp, targets);
  if (floor2(multiplier) < MIN_MULTIPLIER) return `The payout must be at least ${MIN_MULTIPLIER}x; raise a target.`;
  if (multiplier > MAX_MULTIPLIER) return `The payout can't pass ${MAX_MULTIPLIER}x; lower a target.`;
  return null;
};

module.exports = { MIN_LINES, MAX_LINES, MIN_TARGET, MAX_TARGET, MIN_MULTIPLIER, MAX_MULTIPLIER, floor2, lineChance, winChance, multiplierFor, targetsError };
