// Where things are on the Ludo board: a 15 x 15 grid of 64px cells (an SVG
// 960 square). Yards in the corners (red top left, then clockwise green,
// yellow, blue), the shared track round the cross, each colour's home column
// up the middle of its arm, and home in the centre. The numbers match the
// server's rules (ludo.rules.js): a token's progress is 0 in its yard, 1 on
// its start square … 51 round the track, 52–56 up its home column, 57 home.
export const LC = 64;
export const LBOARD = 15 * LC;
export const HOME = 57;
export const LUDO_COLORS = ["red", "green", "yellow", "blue"];

/** The 52 track squares as [row, col], from red's start square, clockwise. */
export const TRACK = [
  ...[1, 2, 3, 4, 5].map((c) => [6, c]),
  ...[5, 4, 3, 2, 1, 0].map((r) => [r, 6]),
  [0, 7],
  ...[0, 1, 2, 3, 4, 5].map((r) => [r, 8]),
  ...[9, 10, 11, 12, 13, 14].map((c) => [6, c]),
  [7, 14],
  ...[14, 13, 12, 11, 10, 9].map((c) => [8, c]),
  ...[9, 10, 11, 12, 13, 14].map((r) => [r, 8]),
  [14, 7],
  ...[14, 13, 12, 11, 10, 9].map((r) => [r, 6]),
  ...[5, 4, 3, 2, 1, 0].map((c) => [8, c]),
  [7, 0],
  [6, 0],
];
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const startOf = (color) => LUDO_COLORS.indexOf(color) * 13;
/** The track square of a token, or null off the track. */
export const squareOf = (color, progress) => (progress >= 1 && progress <= 51 ? (startOf(color) + progress - 1) % 52 : null);

// Each colour's home column, k = 1 … 5 from the track inwards.
const HOME_COLUMN = {
  red: (k) => [7, k],
  green: (k) => [k, 7],
  yellow: (k) => [7, 14 - k],
  blue: (k) => [14 - k, 7],
};
export const homeColumnCells = (color) => [1, 2, 3, 4, 5].map((k) => HOME_COLUMN[color](k));

/** Each yard's top-left cell. */
export const YARD = { red: [0, 0], green: [0, 9], yellow: [9, 9], blue: [9, 0] };
const SPOTS = [
  [1.75, 1.75],
  [1.75, 4.25],
  [4.25, 1.75],
  [4.25, 4.25],
];
export const yardSpot = (color, token) => {
  const [r, c] = YARD[color];
  const [dr, dc] = SPOTS[token % 4];
  return { x: (c + dc) * LC, y: (r + dr) * LC };
};

// Home: each colour's triangle of the centre, tokens side by side in it.
const TOWARD = { red: [-1, 0], green: [0, -1], yellow: [1, 0], blue: [0, 1] };
const homeSpot = (color, token, count) => {
  const [dx, dy] = TOWARD[color];
  const centre = 7.5 * LC;
  const spread = (token - (count - 1) / 2) * 0.36 * LC;
  return { x: centre + dx * 0.95 * LC + (dx ? 0 : spread), y: centre + dy * 0.95 * LC + (dy ? 0 : spread) };
};

export const cellCentre = ([r, c]) => ({ x: c * LC + LC / 2, y: r * LC + LC / 2 });

/** Where a token stands. */
export const tokenPoint = (color, progress, token, count = 4) => {
  if (progress <= 0) return yardSpot(color, token);
  if (progress >= HOME) return homeSpot(color, token, count);
  if (progress <= 51) return cellCentre(TRACK[squareOf(color, progress)]);
  return cellCentre(HOME_COLUMN[color](progress - 51));
};
