// Where things are on the board (an SVG 1000 wide; the board is the top
// 1000 x 1000, the start pad below it).
export const CELL = 100;
export const BOARD = 1000;
export const PAD_Y = 1048;
export const VIEW_H = 1100;

/** The middle of square n (1–100), numbered from the bottom left, snaking up row by row. */
export const centerOf = (n) => {
  const row = Math.floor((n - 1) / 10);
  const col = row % 2 ? 9 - ((n - 1) % 10) : (n - 1) % 10;
  return { x: col * CELL + CELL / 2, y: (9 - row) * CELL + CELL / 2 };
};
/** Square 0 is the start pad under the board, one spot per seat. */
export const startOf = (seat) => ({ x: 120 + seat * 120, y: PAD_Y });
export const pointOf = (pos, seat) => (pos <= 0 ? startOf(seat) : centerOf(pos));

// A snake's body: a cubic curve from its head to its tail, bowed to one side.
const bezier = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
};
export const snakeCurve = (head, tail, index) => {
  const h = centerOf(Number(head));
  const t = centerOf(Number(tail));
  const dx = t.x - h.x;
  const dy = t.y - h.y;
  const length = Math.hypot(dx, dy);
  const nx = -dy / length;
  const ny = dx / length;
  const bow = Math.min(150, length * 0.38) * (index % 2 ? 1 : -1);
  const c1 = { x: h.x + dx * 0.3 + nx * bow, y: h.y + dy * 0.3 + ny * bow };
  const c2 = { x: h.x + dx * 0.7 - nx * bow, y: h.y + dy * 0.7 - ny * bow };
  return { head: h, tail: t, at: (k) => bezier(h, c1, c2, t, k) };
};

/** A ladder's two rails and its rungs, from its foot square to its top square. */
export const ladderShape = (foot, top) => {
  const f = centerOf(Number(foot));
  const t = centerOf(Number(top));
  const dx = t.x - f.x;
  const dy = t.y - f.y;
  const length = Math.hypot(dx, dy);
  const ux = dx / length;
  const uy = dy / length;
  const nx = -uy * 20;
  const ny = ux * 20;
  const a = { x: f.x - ux * 24, y: f.y - uy * 24 };
  const b = { x: t.x + ux * 24, y: t.y + uy * 24 };
  const rails = [
    [
      { x: a.x + nx, y: a.y + ny },
      { x: b.x + nx, y: b.y + ny },
    ],
    [
      { x: a.x - nx, y: a.y - ny },
      { x: b.x - nx, y: b.y - ny },
    ],
  ];
  const count = Math.max(2, Math.floor((length + 48) / 44));
  const rungs = Array.from({ length: count }, (_, i) => {
    const k = (i + 0.5) / count;
    const x = a.x + (b.x - a.x) * k;
    const y = a.y + (b.y - a.y) * k;
    return [
      { x: x + nx, y: y + ny },
      { x: x - nx, y: y - ny },
    ];
  });
  return { foot: f, top: t, rails, rungs };
};

// The pawns' colours: light, body and edge.
export const PAWN = {
  red: ["#fecaca", "#ef4444", "#7f1d1d"],
  green: ["#bbf7d0", "#22c55e", "#14532d"],
  yellow: ["#fef9c3", "#facc15", "#854d0e"],
  blue: ["#bfdbfe", "#3b82f6", "#1e3a8a"],
  purple: ["#e9d5ff", "#a855f7", "#581c87"],
  orange: ["#fed7aa", "#f97316", "#7c2d12"],
};
// The die tumbles this long before the token sets off.
export const DICE_MS = 650;
