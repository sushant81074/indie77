const crypto = require("crypto");

// Plinko: the ball falls through `rows` rows of pegs, bouncing left or right
// with equal chance at each, and lands in one of `rows + 1` slots; slot k
// (k rights) has probability C(rows, k) / 2^rows. Each slot pays a fixed
// multiplier of the stake. The tables below are shaped like the usual
// low/medium/high risk boards and tuned so every board returns RTP (93%) on
// average: the house edge comes from the maths alone, the same for every
// player and every drop.
const RTP = 0.93;
const ROWS = [8, 9, 10, 11, 12, 13, 14, 15, 16];
const RISKS = ["low", "medium", "high"];
// The original boards were colours; they map onto the risk levels.
const RISK_ALIASES = { green: "low", yellow: "medium", red: "high" };

// Board shapes (centre to edge rises), scaled to RTP below.
const SHAPES = {
  8: { low: [5.6, 2.1, 1.1, 1, 0.5], medium: [13, 3, 1.3, 0.7, 0.4], high: [29, 4, 1.5, 0.3, 0.2] },
  9: { low: [5.6, 2, 1.6, 1, 0.7], medium: [18, 4, 1.7, 0.9, 0.5], high: [43, 7, 2, 0.6, 0.2] },
  10: { low: [8.9, 3, 1.4, 1.1, 1, 0.5], medium: [22, 5, 2, 1.4, 0.6, 0.4], high: [76, 10, 3, 0.9, 0.3, 0.2] },
  11: { low: [8.4, 3, 1.9, 1.3, 1, 0.7], medium: [24, 6, 3, 1.8, 0.7, 0.5], high: [120, 14, 5.2, 1.4, 0.4, 0.2] },
  12: { low: [10, 3, 1.6, 1.4, 1.1, 1, 0.5], medium: [33, 11, 4, 2, 1.1, 0.6, 0.3], high: [170, 24, 8.1, 2, 0.7, 0.2, 0.2] },
  13: { low: [8.1, 4, 3, 1.9, 1.2, 0.9, 0.7], medium: [43, 13, 6, 3, 1.3, 0.7, 0.4], high: [260, 37, 11, 4, 1, 0.2, 0.2] },
  14: { low: [7.1, 4, 1.9, 1.4, 1.3, 1.1, 1, 0.5], medium: [58, 15, 7, 4, 1.9, 1, 0.5, 0.2], high: [420, 56, 18, 5, 1.9, 0.3, 0.2, 0.2] },
  15: { low: [15, 8, 3, 2, 1.5, 1.1, 1, 0.7], medium: [88, 18, 11, 5, 3, 1.3, 0.5, 0.3], high: [620, 83, 27, 8, 3, 0.5, 0.2, 0.2] },
  16: {
    low: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5],
    medium: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3],
    high: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2],
  },
};

const STEP = 0.01;
const round2 = (value) => Math.round(value * 100) / 100;

// Probability of each slot for a board with `rows` rows.
const slotOdds = (rows) => {
  const odds = [1];
  for (let k = 1; k <= rows; k += 1) odds.push((odds[k - 1] * (rows - k + 1)) / k);
  const total = 2 ** rows;
  return odds.map((count) => count / total);
};

const rtpOf = (multipliers, odds) => multipliers.reduce((sum, multiplier, slot) => sum + multiplier * odds[slot], 0);

// A full, symmetric row of slots from an edge-to-centre shape.
const mirror = (half, rows) => {
  const slots = Array.from({ length: rows + 1 }, (_, slot) => half[Math.min(slot, rows - slot)]);
  return slots;
};

/**
 * One board's multipliers: the shape scaled to RTP and rounded to 0.01, then
 * nudged a cent at a time (keeping it symmetric and rising towards the
 * edges) until its exact return is as close to RTP as cents allow.
 */
const tune = (rows, shape) => {
  const odds = slotOdds(rows);
  const scale = RTP / rtpOf(mirror(shape, rows), odds);
  const half = shape.map((value) => Math.max(STEP, round2(value * scale)));
  // Probability of the pair of slots that share half[i] (the centre slot is alone).
  const pairOdds = half.map((_, i) => (i === rows - i ? odds[i] : odds[i] * 2));
  let rtp = rtpOf(mirror(half, rows), odds);
  for (let guard = 0; guard < 10000; guard += 1) {
    let best = null;
    for (let i = 0; i < half.length; i += 1) {
      for (const delta of [STEP, -STEP]) {
        const next = round2(half[i] + delta);
        // Keep each slot no lower than the one nearer the centre, and above zero.
        if (next < STEP || (i > 0 && next > half[i - 1]) || (i + 1 < half.length && next < half[i + 1])) continue;
        const candidate = rtp + delta * pairOdds[i];
        if (Math.abs(candidate - RTP) < Math.abs((best?.rtp ?? rtp) - RTP) - 1e-12) best = { i, next, rtp: candidate };
      }
    }
    if (!best) break;
    half[best.i] = best.next;
    rtp = best.rtp;
  }
  return mirror(half, rows);
};

/** multipliers[rows][risk] = [slot 0 .. slot rows]. */
const TABLES = Object.fromEntries(ROWS.map((rows) => [rows, Object.fromEntries(RISKS.map((risk) => [risk, tune(rows, SHAPES[rows][risk])]))]));

/** The exact expected return of each board, e.g. returnOf(16, "high") ≈ 0.93. */
const returnOf = (rows, risk) => rtpOf(TABLES[rows][risk], slotOdds(rows));

const normaliseRisk = (value) => {
  const risk = String(value ?? "").toLowerCase();
  return RISKS.includes(risk) ? risk : RISK_ALIASES[risk] ?? null;
};

// Random bits come from the OS CSPRNG, read in blocks for speed.
const POOL_SIZE = 64 * 1024;
let pool = Buffer.alloc(0);
let offset = 0;
const randomUint16 = () => {
  if (offset + 2 > pool.length) {
    pool = crypto.randomBytes(POOL_SIZE);
    offset = 0;
  }
  const value = pool.readUInt16LE(offset);
  offset += 2;
  return value;
};

/**
 * One drop: `path` lists each row's bounce (0 left, 1 right), `slot` is
 * where the ball lands (the number of rights) and `multiplier` what that
 * slot pays.
 */
const drop = (rows, risk) => {
  const bits = randomUint16();
  const path = Array.from({ length: rows }, (_, row) => (bits >> row) & 1);
  const slot = path.reduce((sum, bit) => sum + bit, 0);
  return { path, slot, multiplier: TABLES[rows][risk][slot] };
};

const maxMultiplier = (rows, risk) => Math.max(...TABLES[rows][risk]);

module.exports = { RTP, ROWS, RISKS, TABLES, drop, returnOf, slotOdds, normaliseRisk, maxMultiplier };
