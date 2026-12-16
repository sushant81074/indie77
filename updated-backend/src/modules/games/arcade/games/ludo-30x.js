const random = require("../../../../core/random");

// Ludo 30x: one token runs the Ludo board from its Start square, round the
// outside track and up the home column to the 30x centre. The bet buys the
// first roll of the die; after each roll the player rolls again or cashes
// out the multiplier on the tile the token stands on. A bomb tile ends the
// run and the bet is lost; any roll that reaches or passes the centre
// finishes the board and pays the centre's multiplier at once.
//
// The track is the original's: 55 tiles then the centre (position 56),
// laid out on a 15 x 15 Ludo grid (PATH gives each position's column and
// row). Bombs sit on 10 of the original's bomb tiles, spread over all four
// arms; with them a token reaches the centre from Start 1 time in 32.26.
//
// The maths: V(s) is the chance of reaching the centre from position s by
// rolling every time (0 on a bomb). Tile s pays rtp * V(s) / V(0). V(s) is
// the average of V over the six positions the next roll can reach, so every
// roll keeps the expected payout unchanged: whenever a player stops, the
// bet has returned exactly `rtp` on average. At 93% the centre pays 30.00x
// (29.9991x). Rolls come only from the server.
const CENTRE = 56;
const BOMBS = [8, 11, 18, 22, 26, 30, 38, 41, 48, 54];
const BOMB = new Set(BOMBS);
// [column, row] of Start (index 0) and positions 1..55 on the 15 x 15 grid; the centre is [7, 7].
const PATH = [
  [6, 13],
  [6, 12], [6, 11], [6, 10], [6, 9],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7],
  [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0],
  [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  [14, 7],
  [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14],
  [7, 13], [7, 12], [7, 11], [7, 10], [7, 9],
  [7, 7],
];
const isBomb = (p) => BOMB.has(p);
const reach = (from, roll) => Math.min(CENTRE, from + roll);

const V = (() => {
  const v = Array(CENTRE + 1).fill(0);
  v[CENTRE] = 1;
  for (let s = CENTRE - 1; s >= 0; s -= 1) {
    if (isBomb(s)) continue;
    let sum = 0;
    for (let d = 1; d <= 6; d += 1) {
      const t = reach(s, d);
      sum += isBomb(t) ? 0 : v[t];
    }
    v[s] = sum / 6;
  }
  return v;
})();
const multiplierAt = (p, rtp) => (p === 0 || isBomb(p) ? 0 : (rtp * V[p]) / V[0]);
const bestNext = (p, rtp) => Math.max(...[1, 2, 3, 4, 5, 6].map((d) => multiplierAt(reach(p, d), rtp)));

module.exports = {
  key: "ludo30x",
  name: "Ludo 30x",
  kind: "steps",
  info: (rtp) => ({
    centre: CENTRE,
    path: PATH,
    bombs: BOMBS,
    // What each position pays (0 for Start and bombs).
    tiles: Array.from({ length: CENTRE + 1 }, (_, p) => multiplierAt(p, rtp)),
    finish_chance: V[0],
  }),
  start: () => ({ state: { pos: 0, rolls: [], bombed: null } }),
  act: (state) => {
    if (state.pos >= CENTRE) return { error: "The token is home; collect." };
    const roll = random.integer(1, 6);
    const to = reach(state.pos, roll);
    const rolls = [...state.rolls, { roll, from: state.pos, to }];
    if (isBomb(to)) return { state: { ...state, rolls, pos: to, bombed: to }, lost: true };
    return { state: { ...state, pos: to, rolls }, done: to === CENTRE };
  },
  multiplier: (state, rtp) => (state.bombed ? 0 : multiplierAt(state.pos, rtp)),
  // The best tile the next roll can reach (the maximum-win check uses it).
  nextMultiplier: (state, rtp) => (state.pos < CENTRE ? bestNext(state.pos, rtp) : null),
  canCollect: (state) => state.pos > 0 && !state.bombed,
  view: (state) => ({ pos: state.pos, rolls: state.rolls, bombed: state.bombed, centre: CENTRE }),
  stepCount: (state) => state.rolls.length,
  CENTRE,
  BOMBS,
  PATH,
  V,
  isBomb,
  reach,
  multiplierAt,
};
