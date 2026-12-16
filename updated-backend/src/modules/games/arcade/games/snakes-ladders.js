const random = require("../../../../core/random");

// Snakes & Ladders: a 36-square board. The bet buys the first roll of the
// die; after each roll the player rolls again or cashes out. A ladder's
// foot carries the piece up to its top; landing on a snake's head ends the
// run and the bet is lost; any roll reaching square 36 finishes the board
// and cashes out.
//
// The maths: V(s) is the chance of reaching 36 from square s by rolling
// every time. Square s pays rtp * V(s) / V(0). V is the average of V over
// the six squares a roll can reach (0 on a snake), so every roll keeps the
// expected payout unchanged: whenever a player stops, the bet has returned
// exactly `rtp` on average. Rolls come from the server only.
const SIZE = 36;
const SNAKES = { 6: 2, 11: 5, 16: 7, 19: 13, 23: 15, 26: 21, 29: 18, 33: 25, 35: 27 };
const LADDERS = { 4: 14, 9: 20, 17: 25, 24: 32 };
const isSnake = (s) => SNAKES[s] !== undefined;
const landOn = (s) => (s >= SIZE ? SIZE : LADDERS[s] ?? s);

// V(s) as exact fractions over 6^k is overkill; doubles carry 15+ digits.
const V = (() => {
  const v = Array(SIZE + 1).fill(0);
  v[SIZE] = 1;
  for (let s = SIZE - 1; s >= 0; s -= 1) {
    if (isSnake(s)) continue;
    let sum = 0;
    for (let d = 1; d <= 6; d += 1) {
      const t = landOn(s + d);
      sum += isSnake(t) ? 0 : v[t];
    }
    v[s] = sum / 6;
  }
  return v;
})();
const multiplierAt = (square, rtp) => (square === 0 || isSnake(square) ? 0 : (rtp * V[square]) / V[0]);
const bestNext = (square, rtp) => Math.max(...[1, 2, 3, 4, 5, 6].map((d) => multiplierAt(landOn(Math.min(SIZE, square + d)), rtp)));

module.exports = {
  key: "snakesladders",
  name: "Snakes & Ladders",
  kind: "steps",
  info: (rtp) => ({
    size: SIZE,
    snakes: SNAKES,
    ladders: LADDERS,
    // What each square pays when the piece stands on it (ladder feet show their tops).
    squares: Array.from({ length: SIZE + 1 }, (_, s) => (isSnake(s) ? 0 : multiplierAt(landOn(s), rtp))),
    finish_chance: V[0],
  }),
  start: () => ({ state: { square: 0, rolls: [], bitten: null } }),
  act: (state) => {
    if (state.square >= SIZE) return { error: "The board is finished; collect." };
    const roll = random.integer(1, 6);
    const reached = Math.min(SIZE, state.square + roll);
    const rolls = [...state.rolls, { roll, from: state.square, to: reached }];
    if (isSnake(reached)) return { state: { ...state, rolls, square: reached, bitten: reached }, lost: true };
    const square = landOn(reached);
    rolls[rolls.length - 1].to = square;
    if (square !== reached) rolls[rolls.length - 1].ladder = reached;
    return { state: { ...state, square, rolls }, done: square === SIZE };
  },
  multiplier: (state, rtp) => (state.bitten ? 0 : multiplierAt(state.square, rtp)),
  // The best square the next roll can reach (the maximum-win check uses it).
  nextMultiplier: (state, rtp) => (state.square < SIZE ? bestNext(state.square, rtp) : null),
  canCollect: (state) => state.square > 0 && !state.bitten,
  view: (state) => ({ square: state.square, rolls: state.rolls, bitten: state.bitten, size: SIZE }),
  stepCount: (state) => state.rolls.length,
  SIZE,
  SNAKES,
  LADDERS,
  V,
  landOn,
  isSnake,
  multiplierAt,
};
