const random = require("../../../core/random");

// Crash maths. A flight's crash point is floor(100 * rtp / (1 - U)) / 100
// (at least 1.00) for U uniform in [0, 1), so for any multiplier m above 1
// (in cents) P(crash >= m) = rtp / m exactly: cashing out at any target
// returns `rtp` on average, and a share 1 - rtp of flights end at 1.00.
const MAX_CRASH = 10000;
// The lowest auto cash-out a player may set, in every crash game (Aviator too).
const MIN_AUTO_CASHOUT = 2;

const floor2 = (value) => Math.floor(value * 100 + 1e-9) / 100;

const crashPoint = (rtp, u = random.uniform(), max = MAX_CRASH) => Math.min(max, Math.max(1, floor2(rtp / (1 - u))));

/** Chance a flight reaches `m` (1 for m <= 1). */
const reachChance = (rtp, m) => (m <= 1 ? 1 : Math.min(1, rtp / m));

// The flight: the multiplier grows as e^(k t), t in seconds.
const GROWTH = 0.08;
const multiplierAt = (ms, k = GROWTH) => Math.max(1, floor2(Math.exp((k * ms) / 1000)));
/** Milliseconds after take-off at which the multiplier reaches `m`. */
const timeToReach = (m, k = GROWTH) => (m <= 1 ? 0 : (Math.log(m) / k) * 1000);

// 5X Aviator predictions on the same flight: "over T" wins if the crash
// point is at least T, "under T" if it is below. Each pays exactly
// rtp / chance (shown floored to cents, paid to the paisa), so both sides
// return exactly `rtp`; a side paying under 1.01x can't be bet on.
const MIN_TARGET = 1.01;
const MAX_TARGET = 100;
const MIN_ODDS = 1.01;
const predictionOdds = (rtp, target) => {
  const over = reachChance(rtp, target);
  const under = 1 - over;
  const odds = (chance) => (chance > 0 ? rtp / chance : 0);
  return { over: odds(over), under: odds(under) };
};

module.exports = { MAX_CRASH, MIN_AUTO_CASHOUT, GROWTH, MIN_TARGET, MAX_TARGET, MIN_ODDS, floor2, crashPoint, reachChance, multiplierAt, timeToReach, predictionOdds };
