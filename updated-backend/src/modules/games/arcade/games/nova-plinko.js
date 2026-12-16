const random = require("../../../../core/random");
const { choose } = require("../exact");

// Nova Plinko: drop 1, 3, 5 or 10 balls at once down 8 to 16 rows of pegs.
// Each ball bounces left or right with equal chance at every peg, so it
// lands in slot k (k bounces right) with chance C(rows, k) / 2^rows, and
// the bet is shared equally between the balls. One ball in twenty is a
// Nova ball, which pays double.
//
// Every board runs from its centre prize to its edge prize along a curve
// lo + (hi - lo) x^e (x: how far from the centre, 0 to 1). The curve's
// power e is solved for each board so that a drop returns exactly `rtp`,
// the Nova balls included.
const ROWS = [8, 10, 12, 14, 16];
const RISKS = ["low", "medium", "high"];
const BALLS = [1, 3, 5, 10];
const NOVA = { chance: 1 / 20, times: 2 };
const NOVA_FACTOR = 1 + NOVA.chance * (NOVA.times - 1);
const CENTRE = { low: 0.5, medium: 0.3, high: 0.2 };
const EDGE = {
  low: { 8: 5, 10: 8, 12: 10, 14: 13, 16: 16 },
  medium: { 8: 13, 10: 22, 12: 35, 14: 60, 16: 110 },
  high: { 8: 30, 10: 80, 12: 180, 14: 450, 16: 1000 },
};

const slotChance = (rows, slot) => choose(rows, slot) / 2 ** rows;

const build = (rows, risk, rtp) => {
  const lo = CENTRE[risk];
  const hi = EDGE[risk][rows];
  const half = rows / 2;
  const shape = (e) => Array.from({ length: rows + 1 }, (_, slot) => lo + (hi - lo) * (Math.abs(slot - half) / half) ** e);
  const returnOf = (table) => table.reduce((s, m, slot) => s + m * slotChance(rows, slot), 0) * NOVA_FACTOR;
  let low = 0.05;
  let high = 60;
  for (let i = 0; i < 200; i += 1) {
    const mid = (low + high) / 2;
    if (returnOf(shape(mid)) > rtp) low = mid;
    else high = mid;
  }
  // Exact: scale away the bisection's last rounding.
  const table = shape(low);
  const scale = rtp / returnOf(table);
  return table.map((m) => m * scale);
};

const cache = new Map();
/** The board's prizes, slot 0 to `rows`, at this RTP. */
const tableFor = (rows, risk, rtp) => {
  const id = `${rows}|${risk}|${rtp}`;
  if (!cache.has(id)) cache.set(id, build(rows, risk, rtp));
  return cache.get(id);
};

const validate = (body) => {
  const rows = Number(body.rows ?? 12);
  const risk = String(body.risk ?? "medium");
  const balls = Number(body.balls ?? 1);
  if (!ROWS.includes(rows)) return { error: `Rows: ${ROWS.join(", ")}.` };
  if (!RISKS.includes(risk)) return { error: "Risk: low, medium or high." };
  if (!BALLS.includes(balls)) return { error: `Balls: ${BALLS.join(", ")}.` };
  return { params: { rows, risk, balls } };
};

// Ten balls' worth of bounces and Nova draws; a drop uses the first `balls`.
const draw = () => ({
  balls: Array.from({ length: BALLS.at(-1) }, () => ({ bits: random.integer(0, 65535), nova: random.uniform() < NOVA.chance })),
});

const settle = (params, result, rtp) => {
  const table = tableFor(params.rows, params.risk, rtp);
  const balls = result.balls.slice(0, params.balls).map((ball) => {
    const path = Array.from({ length: params.rows }, (_, row) => (ball.bits >> row) & 1);
    const slot = path.reduce((s, bit) => s + bit, 0);
    return { path, slot, nova: ball.nova, multiplier: table[slot] * (ball.nova ? NOVA.times : 1) };
  });
  const multiplier = balls.reduce((s, ball) => s + ball.multiplier, 0) / params.balls;
  return { balls, multiplier, won: multiplier > 0 };
};

module.exports = {
  key: "novaplinko",
  name: "Nova Plinko",
  kind: "single",
  info: (rtp) => ({
    rows: ROWS,
    risks: RISKS,
    balls: BALLS,
    nova: NOVA,
    tables: Object.fromEntries(ROWS.map((rows) => [rows, Object.fromEntries(RISKS.map((risk) => [risk, tableFor(rows, risk, rtp)]))])),
  }),
  validate,
  maxMultiplier: (params, rtp) => Math.max(...tableFor(params.rows, params.risk, rtp)) * NOVA.times,
  draw,
  settle,
  expectedReturn: (rows, risk, rtp) => tableFor(rows, risk, rtp).reduce((s, m, slot) => s + m * slotChance(rows, slot), 0) * NOVA_FACTOR,
  tableFor,
  slotChance,
  ROWS,
  RISKS,
  BALLS,
  NOVA,
};
