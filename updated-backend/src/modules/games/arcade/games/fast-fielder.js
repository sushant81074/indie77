const random = require("../../../../core/random");

// Fast Fielder: set the line anywhere from 5.0 to 95.0 (steps of 0.1) and
// bet Under (blue) or Over (green). A number from 0.00 to 99.99 is hit
// round the field. Under L wins below L (chance L/100), Over L wins at L or
// above (chance (100-L)/100), so both sides cover the field exactly. Each
// pays rtp / chance. One click per bet.
const MIN = 5;
const MAX = 95;
const chance = (side, line) => (side === "under" ? line / 100 : (100 - line) / 100);

module.exports = {
  key: "fastfielder",
  name: "Fast Fielder",
  kind: "single",
  info: () => ({ min: MIN, max: MAX, step: 0.1 }),
  validate: (body) => {
    const side = String(body.side ?? "");
    const tenths = Math.round(Number(body.line) * 10);
    if (!["under", "over"].includes(side)) return { error: "Choose Under or Over." };
    if (!Number.isFinite(tenths) || Math.abs(tenths - Number(body.line) * 10) > 1e-6 || tenths < MIN * 10 || tenths > MAX * 10) return { error: "Set the line from 5.0 to 95.0." };
    return { params: { side, line: tenths / 10 } };
  },
  maxMultiplier: (params, rtp) => rtp / chance(params.side, params.line),
  draw: () => ({ hit: random.integer(0, 9999) / 100 }),
  settle: (params, result, rtp) => {
    const won = params.side === "under" ? result.hit < params.line : result.hit >= params.line;
    return { won, multiplier: won ? rtp / chance(params.side, params.line) : 0 };
  },
  chance,
};
