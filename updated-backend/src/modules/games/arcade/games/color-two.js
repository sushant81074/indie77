const random = require("../../../../core/random");

// Color 2.0: three dice, each face one of six colours, are rolled. Pick one
// to six colours; the stake is split evenly between them. Each colour pays
// on how many dice show it: one die, two dice or all three, in the
// original's 2 : 3 : 12.4 proportions scaled so a colour returns exactly
// `rtp` (x1.94, x2.91 and x12.01 at 93%). Chances: 75, 15 and 1 in 216.
const COLOURS = ["yellow", "white", "pink", "blue", "orange", "green"];
const SHAPE = { 1: 2, 2: 3, 3: 12.4 };
const WAYS = { 1: 75, 2: 15, 3: 1 };
const scale = (rtp) => (rtp * 216) / (WAYS[1] * SHAPE[1] + WAYS[2] * SHAPE[2] + WAYS[3] * SHAPE[3]);
const pays = (rtp) => ({ 1: SHAPE[1] * scale(rtp), 2: SHAPE[2] * scale(rtp), 3: SHAPE[3] * scale(rtp) });

module.exports = {
  key: "colortwo",
  name: "Color 2.0",
  kind: "single",
  info: (rtp) => ({ colours: COLOURS, pays: pays(rtp) }),
  validate: (body) => {
    const list = Array.isArray(body.colours) ? body.colours.map(String) : [];
    if (!list.length || list.length > COLOURS.length || new Set(list).size !== list.length || !list.every((c) => COLOURS.includes(c))) return { error: "Choose one or more colours." };
    return { params: { colours: COLOURS.filter((c) => list.includes(c)) } };
  },
  maxMultiplier: (params, rtp) => pays(rtp)[3] / params.colours.length,
  draw: () => ({ dice: [0, 1, 2].map(() => COLOURS[random.integer(0, 5)]) }),
  settle: (params, result, rtp) => {
    const p = pays(rtp);
    const each = params.colours.map((c) => {
      const k = result.dice.filter((d) => d === c).length;
      return k ? p[k] : 0;
    });
    const multiplier = each.reduce((s, m) => s + m, 0) / params.colours.length;
    return { won: multiplier > 0, each, multiplier };
  },
  pays,
  COLOURS,
};
