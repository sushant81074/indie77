// Board layout in SVG units: `rows` rows of pegs (row i has i + 3 pegs) over
// `rows + 1` payout slots. The ball touches one peg per row; after i bounces
// with c of them to the right it is at column c - i / 2 from the centre.
export const WIDTH = 1000;
const TOP = 70;
const SLOT_HEIGHT = 56;

export const layout = (rows) => {
  const gap = WIDTH / (rows + 3);
  const rowGap = gap * 0.86;
  const pegRadius = Math.max(4, gap * 0.11);
  const ballRadius = pegRadius * 1.7;
  const xAt = (column) => WIDTH / 2 + column * gap;
  const pegs = [];
  for (let row = 0; row < rows; row += 1) {
    for (let j = 0; j < row + 3; j += 1) pegs.push({ x: xAt(j - (row + 2) / 2), y: TOP + row * rowGap });
  }
  const slotTop = TOP + rows * rowGap - rowGap * 0.35;
  const slots = Array.from({ length: rows + 1 }, (_, k) => ({ x: xAt(k - rows / 2), y: slotTop, width: gap * 0.92, height: SLOT_HEIGHT }));
  return { rows, gap, rowGap, pegRadius, ballRadius, pegs, slots, height: slotTop + SLOT_HEIGHT + 12, xAt, top: TOP };
};

/** The points a ball passes through for a server `path` (0 left / 1 right per row). */
export const ballPoints = (geometry, path) => {
  const { xAt, top, rowGap, pegRadius, ballRadius, slots } = geometry;
  const lift = pegRadius + ballRadius * 0.9;
  const points = [{ x: WIDTH / 2, y: top - rowGap * 0.9 }];
  let rights = 0;
  path.forEach((bit, row) => {
    points.push({ x: xAt(rights - row / 2), y: top + row * rowGap - lift });
    rights += bit;
  });
  const slot = slots[rights];
  points.push({ x: slot.x, y: slot.y + slot.height * 0.4 });
  return points;
};

// Slower, weightier fall (about 3.5 s over 16 rows): the ball eases out of
// each peg, arcs up a little and drops onto the next one.
export const SEGMENT_MS = 205;

/** Where a ball is `elapsed` ms into its fall: straight across, with a small hop between pegs. */
export const ballPosition = (points, elapsed) => {
  const segment = Math.min(points.length - 2, Math.floor(elapsed / SEGMENT_MS));
  const t = Math.min(1, (elapsed - segment * SEGMENT_MS) / SEGMENT_MS);
  const from = points[segment];
  const to = points[segment + 1];
  const edge = segment === 0 || segment === points.length - 2;
  const hop = edge ? 0 : Math.abs(to.x - from.x) * 0.55;
  // Sideways drift slows towards the next peg; the drop speeds up (gravity).
  const side = 1 - (1 - t) ** 1.6;
  return { x: from.x + (to.x - from.x) * side, y: from.y + (to.y - from.y) * t * t - hop * Math.sin(Math.PI * t) };
};

export const fallDuration = (points) => (points.length - 1) * SEGMENT_MS;

// Slot colour: warm gold at the centre, deep coral at the edges.
export const slotColour = (slot, rows) => {
  const t = Math.abs(slot - rows / 2) / (rows / 2);
  return `hsl(${42 - 34 * t} 88% ${58 - 8 * t}%)`;
};

// 939.62 → "940", 24.45 → "24.4", 1.30 → "1.3".
export const formatMultiplier = (value) => (value >= 100 ? Math.round(value) : value >= 10 ? value.toFixed(1) : value.toFixed(2).replace(/0$/, ""));
