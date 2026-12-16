// Snakes & Ladders: the board and what a roll does. Pure functions, so the
// engine, the tests and the page all agree on them.
//
// 100 squares; everyone starts off the board (square 0). A roll moves the
// token that many squares; a ladder's foot carries it up to its top, a
// snake's head down to its tail. The last square must be reached exactly: a
// roll that would pass 100 is wasted. A 6 rolls again; a third 6 in a row
// loses the turn and is not moved.
const SIZE = 100;
const LADDERS = { 3: 22, 8: 30, 20: 41, 28: 55, 36: 57, 50: 69, 63: 81, 71: 92, 79: 98 };
const SNAKES = { 17: 4, 32: 10, 47: 26, 54: 34, 62: 19, 75: 45, 87: 58, 93: 73, 97: 78, 99: 80 };
const MAX_SIXES = 3;

/**
 * What rolling `die` from square `from` does, `sixes` being the 6s already
 * rolled in a row this turn: `{ from, to, end, via, wasted, again, lost }`.
 * `to` is where the token lands before a snake or ladder, `end` where it
 * finishes; `again` is another roll for the same player, `lost` a third 6.
 */
const applyRoll = (from, die, sixes = 0) => {
  if (die === 6 && sixes + 1 >= MAX_SIXES) return { from, to: from, end: from, via: null, wasted: true, again: false, lost: true };
  const to = from + die;
  if (to > SIZE) return { from, to: from, end: from, via: null, wasted: true, again: die === 6, lost: false };
  const end = LADDERS[to] ?? SNAKES[to] ?? to;
  const via = LADDERS[to] ? "ladder" : SNAKES[to] ? "snake" : null;
  return { from, to, end, via, wasted: false, again: die === 6 && end !== SIZE, lost: false };
};

module.exports = { SIZE, LADDERS, SNAKES, MAX_SIXES, applyRoll };
