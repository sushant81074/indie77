// Carrom physics: a shot simulated from where the striker sits, its angle and
// its power until everything stops. Deterministic (no randomness), so the
// server's result is the shot; the players' pages replay the frames.
//
// Units are centimetres and seconds. The playing surface is 74 x 74 with a
// pocket in each corner; coins have a 1.59 radius, the striker 2.06 and is
// about three times as heavy. Pieces slow down by sliding friction, bounce
// off each other (restitution 0.9) and off the cushions (0.75), and drop
// when their centre is within a pocket's mouth.
const SIZE = 74;
const POCKET_R = 2.25;
const POCKET_MOUTH = 2.7; // a centre this close to a pocket's centre drops
const COIN_R = 1.59;
const STRIKER_R = 2.06;
const COIN_M = 5.5;
const STRIKER_M = 15;
const FRICTION = 190; // cm/s² of deceleration
const E_PIECES = 0.9;
const E_WALL = 0.75;
const MAX_SPEED = 620;
const DT = 1 / 480;
const MAX_TIME = 10;
const FRAME_EVERY = 1 / 30;
const POCKETS = [
  [POCKET_R, POCKET_R],
  [SIZE - POCKET_R, POCKET_R],
  [POCKET_R, SIZE - POCKET_R],
  [SIZE - POCKET_R, SIZE - POCKET_R],
];
// The baselines: the striker sits between these x (bottom player) at this y.
const BASE_Y = SIZE - 10.15;
const BASE_MIN = 14.6;
const BASE_MAX = SIZE - 14.6;

/** The opening position: the queen in the centre, a ring of six and a ring of twelve, colours alternating. */
const startPieces = () => {
  const c = SIZE / 2;
  const d = COIN_R * 2 + 0.02;
  const pieces = [{ id: "Q", kind: "queen", x: c, y: c }];
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i;
    pieces.push({ id: `i${i}`, kind: i % 2 ? "black" : "white", x: c + d * Math.cos(a), y: c + d * Math.sin(a) });
  }
  for (let i = 0; i < 12; i += 1) {
    const a = (Math.PI / 6) * i;
    const r = i % 2 ? d * Math.sqrt(3) : d * 2;
    pieces.push({ id: `o${i}`, kind: i % 4 === 0 || i % 4 === 3 ? "black" : "white", x: c + r * Math.cos(a), y: c + r * Math.sin(a) });
  }
  // Nine of each colour.
  const whites = pieces.filter((p) => p.kind === "white").length;
  if (whites !== 9) {
    // Re-balance deterministically (the rings give 3+6 / 3+6 with this pattern).
    let flip = whites - 9;
    for (const p of pieces) {
      if (!flip) break;
      if (flip > 0 && p.kind === "white") {
        p.kind = "black";
        flip -= 1;
      } else if (flip < 0 && p.kind === "black") {
        p.kind = "white";
        flip += 1;
      }
    }
  }
  return pieces.map((p) => ({ ...p, x: round(p.x), y: round(p.y) }));
};
const round = (v) => Math.round(v * 100) / 100;

/** Rotates a point for a seat: seat 0 shoots from the bottom, seat 1 from the top (the board turned round). */
const forSeat = (seat, x, y) => (seat === 1 ? [SIZE - x, SIZE - y] : [x, y]);

/** Whether the striker can sit at x on this seat's baseline (not on top of a coin). */
const placeStriker = (pieces, seat, pos) => {
  const bx = BASE_MIN + Math.max(0, Math.min(1, pos)) * (BASE_MAX - BASE_MIN);
  const [x, y] = forSeat(seat, bx, BASE_Y);
  const clash = pieces.some((p) => !p.pocketed && Math.hypot(p.x - x, p.y - y) < COIN_R + STRIKER_R);
  return { x, y, ok: !clash };
};

/**
 * Simulates a shot. `pieces`: the coins on the board; `shot`: { pos (0-1 along
 * the baseline), angle (degrees: 90 straight ahead, 0..180), power (0-1) }.
 * Returns the pieces after (pocketed ones marked with the pocket and the
 * order they fell), whether the striker fell, the pieces it touched first,
 * and frames for replaying ([t, [[id, x, y], ...]]).
 */
const simulate = (pieces0, seat, shot) => {
  const place = placeStriker(pieces0, seat, shot.pos);
  if (!place.ok) return { error: "The striker can't sit on a coin there." };
  const angle = Math.max(0, Math.min(180, Number(shot.angle)));
  const power = Math.max(0.05, Math.min(1, Number(shot.power)));
  const rad = (angle * Math.PI) / 180;
  // Straight ahead is up the board for seat 0, down for seat 1.
  const dir = seat === 1 ? [-Math.cos(rad), Math.sin(rad)] : [Math.cos(rad), -Math.sin(rad)];
  const bodies = pieces0
    .filter((p) => !p.pocketed)
    .map((p) => ({ id: p.id, kind: p.kind, x: p.x, y: p.y, vx: 0, vy: 0, r: COIN_R, m: COIN_M, down: false }));
  const striker = { id: "S", kind: "striker", x: place.x, y: place.y, vx: dir[0] * MAX_SPEED * power, vy: dir[1] * MAX_SPEED * power, r: STRIKER_R, m: STRIKER_M, down: false };
  bodies.push(striker);
  const fallen = [];
  let firstTouch = null;
  const frames = [[0, bodies.map((b) => [b.id, round(b.x), round(b.y)])]];
  let t = 0;
  let nextFrame = FRAME_EVERY;
  while (t < MAX_TIME) {
    t += DT;
    let moving = false;
    for (const b of bodies) {
      if (b.down) continue;
      const v = Math.hypot(b.vx, b.vy);
      if (v > 0) {
        const nv = Math.max(0, v - FRICTION * DT);
        b.vx *= nv / v;
        b.vy *= nv / v;
      }
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      if (nv(b) > 0.3) moving = true;
      // Pockets.
      for (const [px, py] of POCKETS) {
        if (Math.hypot(b.x - px, b.y - py) < POCKET_MOUTH) {
          b.down = true;
          b.vx = 0;
          b.vy = 0;
          b.x = px;
          b.y = py;
          fallen.push({ id: b.id, kind: b.kind, t: round(t) });
          break;
        }
      }
      if (b.down) continue;
      // Cushions.
      if (b.x < b.r) {
        b.x = b.r;
        b.vx = -b.vx * E_WALL;
      } else if (b.x > SIZE - b.r) {
        b.x = SIZE - b.r;
        b.vx = -b.vx * E_WALL;
      }
      if (b.y < b.r) {
        b.y = b.r;
        b.vy = -b.vy * E_WALL;
      } else if (b.y > SIZE - b.r) {
        b.y = SIZE - b.r;
        b.vy = -b.vy * E_WALL;
      }
    }
    // Collisions between pieces.
    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      if (a.down) continue;
      for (let j = i + 1; j < bodies.length; j += 1) {
        const b = bodies[j];
        if (b.down) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = a.r + b.r;
        if (dist >= min || dist === 0) continue;
        const nx = dx / dist;
        const ny = dy / dist;
        // Separate the overlap in proportion to mass.
        const overlap = min - dist;
        const total = a.m + b.m;
        a.x -= nx * overlap * (b.m / total);
        a.y -= ny * overlap * (b.m / total);
        b.x += nx * overlap * (a.m / total);
        b.y += ny * overlap * (a.m / total);
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;
        const imp = ((1 + E_PIECES) * rel) / (1 / a.m + 1 / b.m);
        a.vx -= (imp / a.m) * nx;
        a.vy -= (imp / a.m) * ny;
        b.vx += (imp / b.m) * nx;
        b.vy += (imp / b.m) * ny;
        if (!firstTouch && (a.id === "S" || b.id === "S")) firstTouch = a.id === "S" ? b.kind : a.kind;
      }
    }
    if (t >= nextFrame) {
      nextFrame += FRAME_EVERY;
      frames.push([round(t), bodies.filter((b) => !b.down || fallen.some((f) => f.id === b.id && f.t >= t - FRAME_EVERY)).map((b) => [b.id, round(b.x), round(b.y)])]);
    }
    if (!moving) break;
  }
  frames.push([round(t), bodies.filter((b) => !b.down).map((b) => [b.id, round(b.x), round(b.y)])]);
  const after = pieces0.map((p) => {
    if (p.pocketed) return p;
    const b = bodies.find((x) => x.id === p.id);
    return b.down ? { ...p, pocketed: true } : { ...p, x: round(b.x), y: round(b.y) };
  });
  return { pieces: after, fallen: fallen.filter((f) => f.id !== "S"), strikerDown: striker.down, firstTouch, frames, duration: round(t) };
};
const nv = (b) => Math.hypot(b.vx, b.vy);

module.exports = { SIZE, POCKET_R, POCKET_MOUTH, COIN_R, STRIKER_R, BASE_Y, BASE_MIN, BASE_MAX, POCKETS, startPieces, placeStriker, simulate, forSeat };
