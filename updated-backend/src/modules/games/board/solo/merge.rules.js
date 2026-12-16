const { stream } = require("./seeded");

// Twin Tiles: a sliding-merge puzzle on a 4 x 4 board, for same-seed
// contests (every player starts from the same board and draws new tiles
// from the same random stream).
//
// - Slide everything up, down, left or right as far as it goes. Two equal
//   tiles that meet merge into one of double the value (each tile merges at
//   most once per slide); the merged value is added to the score.
// - After every slide that changes the board a new tile appears in an empty
//   square: a 2 (nine times in ten) or a 4.
// - The run ends when no slide changes the board (or the contest's time is
//   up); the score stands.
const SIZE = 4;
const rule = (message) => Object.assign(new Error(message), { rule: true });
const VARIANTS = { standard: { name: "4 x 4" } };
const DIRS = ["up", "down", "left", "right"];

const spawn = (s) => {
  const empty = [];
  s.grid.forEach((v, i) => !v && empty.push(i));
  if (!empty.length) return;
  const r = stream(`${s.seed}:tiles`, s.at);
  const cell = empty[r.integer(0, empty.length - 1)];
  s.grid[cell] = r.integer(1, 10) === 10 ? 4 : 2;
  s.at = r.position();
};

const newRun = (seed) => {
  const s = { variant: "standard", seed, at: 0, grid: Array(SIZE * SIZE).fill(0), score: 0, moves: 0, best: 0, done: false, won: false };
  spawn(s);
  spawn(s);
  s.best = Math.max(...s.grid);
  return s;
};

/** One line slid towards its start: the new line and the points merged. */
const slideLine = (line) => {
  const tiles = line.filter(Boolean);
  const out = [];
  let points = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    if (tiles[i] === tiles[i + 1]) {
      out.push(tiles[i] * 2);
      points += tiles[i] * 2;
      i += 1;
    } else out.push(tiles[i]);
  }
  while (out.length < SIZE) out.push(0);
  return { line: out, points };
};

/** The indexes of each line, in the order its tiles slide (towards index 0 of the line). */
const linesFor = (dir) => {
  const lines = [];
  for (let k = 0; k < SIZE; k += 1) {
    const line = [];
    for (let j = 0; j < SIZE; j += 1) {
      if (dir === "left") line.push(k * SIZE + j);
      else if (dir === "right") line.push(k * SIZE + (SIZE - 1 - j));
      else if (dir === "up") line.push(j * SIZE + k);
      else line.push((SIZE - 1 - j) * SIZE + k);
    }
    lines.push(line);
  }
  return lines;
};

const slide = (grid, dir) => {
  const next = [...grid];
  let points = 0;
  for (const idx of linesFor(dir)) {
    const { line, points: p } = slideLine(idx.map((i) => grid[i]));
    idx.forEach((i, k) => (next[i] = line[k]));
    points += p;
  }
  return { grid: next, points, changed: next.some((v, i) => v !== grid[i]) };
};
const canMove = (grid) => DIRS.some((d) => slide(grid, d).changed);

const act = (state, action) => {
  const s = structuredClone(state);
  if (s.done) throw rule("This game is over.");
  if (action.type === "end") {
    s.done = true;
    return s;
  }
  if (action.type !== "slide" || !DIRS.includes(action.dir)) throw rule("Slide up, down, left or right.");
  const r = slide(s.grid, action.dir);
  if (!r.changed) throw rule("Nothing moves that way.");
  s.grid = r.grid;
  s.score += r.points;
  s.moves += 1;
  spawn(s);
  s.best = Math.max(...s.grid);
  if (!canMove(s.grid)) s.done = true;
  return s;
};

const viewOf = (s) => ({ variant: s.variant, size: SIZE, grid: s.grid, score: s.score, moves: s.moves, best: s.best, done: s.done });
const parse = (body) => {
  const type = String(body.type ?? "");
  if (type === "end") return { type };
  if (type === "slide") return { type, dir: String(body.dir ?? "") };
  throw rule("Slide up, down, left or right.");
};

module.exports = { VARIANTS, SIZE, newRun, act, viewOf, parse, slide, slideLine, canMove };
