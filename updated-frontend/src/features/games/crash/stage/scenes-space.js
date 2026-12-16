// Aviator X2.0: a red propeller racer climbing through deep space. Two star fields and four
// planets (a ringed giant, an ice world, a rust world and a moon) drift past at their own
// depths, faster as the multiplier climbs, and sink as the plane gains height. Everything is
// drawn in code at the screen's pixel density: no image files, sharp on every screen.
import { TAU, lerp, makeLayer, seeded, tile } from "./engine";

// ---- Star fields -----------------------------------------------------------------------

const STAR_TINTS = ["255,255,255", "255,255,255", "220,232,255", "255,244,220", "200,215,255"];

/** A tile of stars; `big` adds a few bright ones with a soft halo and four-point glints. */
const starField = (size, dpr, { seed, density, min, max, big }) =>
  makeLayer(size, size, dpr, (g, W, H) => {
    const rand = seeded(seed);
    const count = Math.round((W * H * density) / 10000);
    for (let i = 0; i < count; i += 1) {
      const x = rand() * W;
      const y = rand() * H;
      const r = lerp(min, max, rand() ** 2.2);
      const a = 0.35 + rand() * 0.65;
      g.fillStyle = `rgba(${STAR_TINTS[Math.floor(rand() * STAR_TINTS.length)]},${a})`;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    if (!big) return;
    for (let i = 0; i < big; i += 1) {
      const x = 12 + rand() * (W - 24);
      const y = 12 + rand() * (H - 24);
      const r = 1.1 + rand() * 0.9;
      const halo = g.createRadialGradient(x, y, 0, x, y, r * 6);
      halo.addColorStop(0, "rgba(255,255,255,0.55)");
      halo.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = halo;
      g.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      if (rand() < 0.45) {
        // A thin four-point glint.
        g.strokeStyle = "rgba(255,255,255,0.7)";
        g.lineWidth = 0.7;
        const arm = r * 5;
        g.beginPath();
        g.moveTo(x - arm, y);
        g.lineTo(x + arm, y);
        g.moveTo(x, y - arm);
        g.lineTo(x, y + arm);
        g.stroke();
      }
    }
  });

/** Faint coloured dust clouds, very large and soft, tiled far behind everything. */
const nebula = (size, dpr) =>
  makeLayer(size, size, dpr, (g, W, H) => {
    const rand = seeded(9127);
    const tints = ["88,60,190", "40,90,200", "150,50,140", "30,120,170"];
    for (let i = 0; i < 7; i += 1) {
      const x = rand() * W;
      const y = rand() * H;
      const r = (0.25 + rand() * 0.35) * W;
      const tint = tints[i % tints.length];
      // Drawn three times (wrapped) so the tile repeats without a seam.
      for (const [dx, dy] of [
        [0, 0],
        [-W, 0],
        [0, -H],
        [-W, -H],
        [W, 0],
        [0, H],
      ]) {
        const grad = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        grad.addColorStop(0, `rgba(${tint},0.10)`);
        grad.addColorStop(1, `rgba(${tint},0)`);
        g.fillStyle = grad;
        g.fillRect(0, 0, W, H);
      }
    }
  });

// ---- Planets ---------------------------------------------------------------------------

/** Light from the upper left: a soft highlight and a dark limb on the lower right. */
function shade(g, cx, cy, R, night = 0.82) {
  const lit = g.createRadialGradient(cx - R * 0.45, cy - R * 0.5, R * 0.05, cx - R * 0.2, cy - R * 0.2, R * 1.25);
  lit.addColorStop(0, "rgba(255,255,255,0.22)");
  lit.addColorStop(0.35, "rgba(255,255,255,0)");
  lit.addColorStop(0.7, "rgba(0,0,0,0.25)");
  lit.addColorStop(1, `rgba(0,0,0,${night})`);
  g.fillStyle = lit;
  g.fillRect(cx - R, cy - R, R * 2, R * 2);
}

function craters(g, cx, cy, R, rand, count, dark, light) {
  for (let i = 0; i < count; i += 1) {
    const a = rand() * TAU;
    const d = Math.sqrt(rand()) * R * 0.85;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    const r = R * (0.03 + rand() ** 2 * 0.13);
    g.fillStyle = dark;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    g.strokeStyle = light;
    g.lineWidth = Math.max(0.6, r * 0.18);
    g.beginPath();
    g.arc(x + r * 0.12, y + r * 0.12, r, Math.PI * 1.05, Math.PI * 1.85);
    g.stroke();
  }
}

const RING_BANDS = [
  [1.3, 0.05, "rgba(90,72,52,0.55)"],
  [1.38, 0.1, "rgba(160,136,104,0.75)"],
  [1.5, 0.12, "rgba(214,192,152,0.9)"],
  [1.62, 0.08, "rgba(236,220,186,0.95)"],
  [1.69, 0.03, "rgba(20,16,12,0.85)"],
  [1.74, 0.07, "rgba(200,176,136,0.88)"],
  [1.83, 0.09, "rgba(170,146,112,0.8)"],
  [1.93, 0.05, "rgba(226,208,170,0.75)"],
  [2.0, 0.04, "rgba(130,110,84,0.55)"],
];

function rings(g, R, tilt, front) {
  g.save();
  g.rotate(tilt);
  if (front) {
    g.beginPath();
    g.rect(-R * 3, 0, R * 6, R * 3);
    g.clip();
  }
  for (const [radius, width, colour] of RING_BANDS) {
    g.strokeStyle = colour;
    g.lineWidth = R * width;
    g.beginPath();
    g.ellipse(0, 0, R * radius, R * radius * 0.2, 0, 0, TAU);
    g.stroke();
  }
  // The planet's shadow falling across the rings behind it, on the far side from the light.
  if (!front) {
    g.fillStyle = "rgba(0,0,0,0.55)";
    g.beginPath();
    g.ellipse(R * 0.55, -R * 0.06, R * 0.7, R * 0.2, 0, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** The ringed giant: warm cloud belts, a storm, and tilted rings in front of and behind it. */
const ringedGiant = (R, dpr) =>
  makeLayer(R * 4.4, R * 4.4, dpr, (g, W, H) => {
    const cx = W / 2;
    const cy = H / 2;
    const tilt = -0.28;
    g.translate(cx, cy);
    rings(g, R, tilt, false);
    g.save();
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.clip();
    g.rotate(tilt * 0.75);
    const rand = seeded(5150);
    const belts = ["#f6e2b4", "#e7bf7c", "#cf9452", "#f2cf92", "#bd7c40", "#ebc684", "#fbe8c0", "#d8a15e", "#c48748", "#f0d39c"];
    g.fillStyle = "#e6bd7f";
    g.fillRect(-R, -R, R * 2, R * 2);
    let y = -R;
    let i = 0;
    while (y < R) {
      const band = R * (0.05 + rand() * 0.11);
      g.fillStyle = belts[i % belts.length];
      g.globalAlpha = 0.75;
      g.beginPath();
      g.moveTo(-R, y);
      for (let x = -R; x <= R; x += R / 12) g.lineTo(x, y + Math.sin(x / (R * 0.18) + i) * R * 0.012);
      g.lineTo(R, y + band);
      for (let x = R; x >= -R; x -= R / 12) g.lineTo(x, y + band + Math.sin(x / (R * 0.22) + i * 1.7) * R * 0.012);
      g.closePath();
      g.fill();
      y += band;
      i += 1;
    }
    // Fine streaks within the belts.
    g.globalAlpha = 0.18;
    g.lineWidth = Math.max(0.5, R * 0.006);
    for (let k = 0; k < 40; k += 1) {
      const yy = -R + rand() * R * 2;
      g.strokeStyle = rand() < 0.5 ? "#fff3d6" : "#8a5226";
      g.beginPath();
      for (let x = -R; x <= R; x += R / 20) g.lineTo(x, yy + Math.sin(x / (R * 0.1) + k) * R * 0.008);
      g.stroke();
    }
    // A storm, swirled.
    g.globalAlpha = 0.55;
    g.translate(R * 0.18, R * 0.12);
    for (let k = 4; k >= 1; k -= 1) {
      g.fillStyle = k % 2 ? "#c47a3e" : "#f4d7a6";
      g.beginPath();
      g.ellipse(0, 0, R * 0.05 * k, R * 0.022 * k, 0, 0, TAU);
      g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
    g.save();
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.clip();
    shade(g, 0, 0, R);
    g.restore();
    // A thin warm rim of atmosphere.
    g.strokeStyle = "rgba(255,226,170,0.25)";
    g.lineWidth = R * 0.02;
    g.beginPath();
    g.arc(0, 0, R * 0.99, Math.PI * 0.9, Math.PI * 1.6);
    g.stroke();
    rings(g, R, tilt, true);
  });

/** An ice world with soft white bands and a blue glow. */
const iceWorld = (R, dpr) =>
  makeLayer(R * 3, R * 3, dpr, (g, W, H) => {
    const cx = W / 2;
    const cy = H / 2;
    const halo = g.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.45);
    halo.addColorStop(0, "rgba(120,190,255,0.35)");
    halo.addColorStop(1, "rgba(120,190,255,0)");
    g.fillStyle = halo;
    g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, TAU);
    g.clip();
    const base = g.createLinearGradient(cx, cy - R, cx, cy + R);
    base.addColorStop(0, "#bfe6ff");
    base.addColorStop(0.5, "#5fa6e8");
    base.addColorStop(1, "#24508f");
    g.fillStyle = base;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    const rand = seeded(733);
    g.globalAlpha = 0.25;
    for (let k = 0; k < 9; k += 1) {
      const y = cy - R + rand() * R * 2;
      g.fillStyle = rand() < 0.6 ? "#ffffff" : "#1d3f78";
      g.beginPath();
      g.ellipse(cx + (rand() - 0.5) * R, y, R * (0.8 + rand()), R * (0.03 + rand() * 0.06), (rand() - 0.5) * 0.2, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    shade(g, cx, cy, R, 0.85);
    g.restore();
  });

/** A rust-red rocky world with dark plains and craters. */
const rustWorld = (R, dpr) =>
  makeLayer(R * 2.4, R * 2.4, dpr, (g, W, H) => {
    const cx = W / 2;
    const cy = H / 2;
    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, TAU);
    g.clip();
    const base = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 0, cx, cy, R);
    base.addColorStop(0, "#e2774a");
    base.addColorStop(1, "#8e3418");
    g.fillStyle = base;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    const rand = seeded(2207);
    g.globalAlpha = 0.35;
    for (let k = 0; k < 6; k += 1) {
      g.fillStyle = "#5e1f0c";
      g.beginPath();
      g.ellipse(cx + (rand() - 0.5) * R * 1.4, cy + (rand() - 0.5) * R * 1.4, R * (0.15 + rand() * 0.3), R * (0.08 + rand() * 0.15), rand() * TAU, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    craters(g, cx, cy, R, rand, 9, "rgba(90,28,10,0.45)", "rgba(255,190,150,0.35)");
    shade(g, cx, cy, R, 0.85);
    g.restore();
  });

/** A small grey moon. */
const moon = (R, dpr) =>
  makeLayer(R * 2.4, R * 2.4, dpr, (g, W, H) => {
    const cx = W / 2;
    const cy = H / 2;
    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, TAU);
    g.clip();
    const base = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 0, cx, cy, R);
    base.addColorStop(0, "#d9dbe2");
    base.addColorStop(1, "#7d808c");
    g.fillStyle = base;
    g.fillRect(cx - R, cy - R, R * 2, R * 2);
    craters(g, cx, cy, R, seeded(61), 12, "rgba(70,72,84,0.35)", "rgba(255,255,255,0.4)");
    shade(g, cx, cy, R, 0.9);
    g.restore();
  });

// Where each planet sits: its height on the stage, size (of the stage height), how fast it
// drifts (its depth), and how far apart its passes are.
const PLANETS = [
  { key: "giant", y: 0.34, r: 0.2, depth: 0.035, gap: 1.9, start: 0.52 },
  { key: "ice", y: 0.2, r: 0.075, depth: 0.06, gap: 2.6, start: 1.25 },
  { key: "rust", y: 0.68, r: 0.05, depth: 0.09, gap: 2.2, start: 0.12 },
  { key: "moon", y: 0.5, r: 0.03, depth: 0.13, gap: 1.7, start: 0.86 },
];
const PLANET_ART = { giant: ringedGiant, ice: iceWorld, rust: rustWorld, moon };

// ---- The plane -------------------------------------------------------------------------

const P = (d) => new Path2D(d);
const FUSELAGE = P("M30 -10 C14 -13 -12 -12 -32 -7 L-55 -4 L-56 2 C-32 6 0 10 30 10 Z");
const COWL = P("M28 -11.5 C36 -13.5 43 -12 46.5 -8.5 L46.5 8.5 C43 12 36 13.5 28 12 Z");
const SPINNER = P("M46.5 -6.5 C52 -5.5 55.5 -2 56 0 C55.5 2 52 5.5 46.5 6.5 Z");
const FIN = P("M-34 -8 C-40 -18 -45 -30 -51 -31 C-57 -32 -58.5 -24 -56 -4 Z");
const RUDDER = P("M-51 -31 C-57 -32 -58.5 -24 -56 -4 L-50 -5 C-51.5 -16 -50 -25 -51 -31 Z");
const WING = P("M22 4 L-14 5 C-19 9 -17 15 -10 16 L24 13 C29 12 29 6 22 4 Z");
const TAILPLANE = P("M-38 0 L-54 -1 C-58 1 -57 5 -52 5 L-37 4 Z");
const CANOPY = P("M0 -11 C3 -21 17 -22 24 -11.5 Z");

function drawRacer(ctx, e, s, craft) {
  const flying = e.phase === "flying" || e.phase === "crashed";
  craft.prop = (craft.prop ?? 0) + e.dt * (flying ? 46 : 9);
  ctx.save();
  ctx.scale(s, s);
  ctx.translate(-2, -4);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const ink = "#4a0805";
  const body = ctx.createLinearGradient(0, -13, 0, 11);
  body.addColorStop(0, "#ff5a45");
  body.addColorStop(0.45, "#ec2a1d");
  body.addColorStop(1, "#b3130b");
  const dark = ctx.createLinearGradient(0, -13, 0, 13);
  dark.addColorStop(0, "#e2261a");
  dark.addColorStop(1, "#9c0f08");

  // Far tailplane and wing first (behind the body).
  ctx.fillStyle = "#a8110a";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.fill(TAILPLANE);
  ctx.stroke(TAILPLANE);
  ctx.fillStyle = body;
  ctx.fill(FIN);
  ctx.stroke(FIN);
  ctx.fillStyle = "#c8170e";
  ctx.fill(RUDDER);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-50, -5);
  ctx.bezierCurveTo(-51.5, -16, -50, -25, -51, -31);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.fillStyle = body;
  ctx.fill(FUSELAGE);
  ctx.stroke(FUSELAGE);
  // Speed lines along the body.
  ctx.strokeStyle = "rgba(255,210,200,0.55)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(26, -8.5);
  ctx.bezierCurveTo(10, -11, -12, -10.5, -40, -5.5);
  ctx.stroke();
  ctx.strokeStyle = "rgba(90,8,5,0.55)";
  ctx.lineWidth = 0.8;
  for (const y of [1, 4.5]) {
    ctx.beginPath();
    ctx.moveTo(26, y);
    ctx.bezierCurveTo(6, y + 1, -20, y, -44, y - 2.5);
    ctx.stroke();
  }

  // Exhaust stubs.
  ctx.fillStyle = "#3a0604";
  for (const x of [22, 25.5]) ctx.fillRect(x, -3, 2.2, 6);

  // The canopy: tinted glass with frames and a glint.
  const glass = ctx.createLinearGradient(0, -21, 0, -11);
  glass.addColorStop(0, "#ffe9e4");
  glass.addColorStop(1, "#ff8a7a");
  ctx.fillStyle = glass;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.fill(CANOPY);
  ctx.stroke(CANOPY);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(8, -18.5);
  ctx.lineTo(8.5, -11.2);
  ctx.moveTo(16, -19);
  ctx.lineTo(16.5, -11.4);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(3.5, -14);
  ctx.quadraticCurveTo(5, -18, 7, -18.6);
  ctx.stroke();

  // Near wing, with panel lines.
  ctx.fillStyle = dark;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.5;
  ctx.fill(WING);
  ctx.stroke(WING);
  ctx.strokeStyle = "rgba(255,190,180,0.5)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(20, 6.5);
  ctx.lineTo(-12, 7.5);
  ctx.stroke();
  ctx.strokeStyle = "rgba(80,6,4,0.6)";
  for (const x of [-4, 6, 15]) {
    ctx.beginPath();
    ctx.moveTo(x, 5.2);
    ctx.lineTo(x + 0.8, 14.5);
    ctx.stroke();
  }

  // Engine cowling and its cooling rings.
  ctx.fillStyle = body;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.fill(COWL);
  ctx.stroke(COWL);
  ctx.strokeStyle = "rgba(80,6,4,0.75)";
  ctx.lineWidth = 0.9;
  for (const x of [33, 37.5, 42]) {
    ctx.beginPath();
    ctx.moveTo(x, -12 + (x - 33) * 0.12);
    ctx.quadraticCurveTo(x + 1.6, 0, x, 12 - (x - 33) * 0.12);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,215,205,0.6)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(30, -10.5);
  ctx.quadraticCurveTo(38, -12.5, 44.5, -8.5);
  ctx.stroke();

  // Propeller: two blades turning about the nose, seen side-on, over a faint blur disc.
  const fast = flying ? 1 : 0;
  if (fast) {
    const disc = ctx.createLinearGradient(54, -27, 54, 27);
    disc.addColorStop(0, "rgba(255,230,225,0)");
    disc.addColorStop(0.5, "rgba(255,230,225,0.16)");
    disc.addColorStop(1, "rgba(255,230,225,0)");
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.ellipse(55, 0, 3.2, 27, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = fast ? 0.85 : 1;
  for (let b = 0; b < 2; b += 1) {
    const a = craft.prop + b * Math.PI;
    const reach = Math.cos(a) * 26;
    const twist = 1.4 + Math.abs(Math.sin(a)) * 2.6;
    ctx.fillStyle = Math.sin(a) > 0 ? "#c9160d" : "#8f0d07";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(54, 0);
    ctx.quadraticCurveTo(54 + twist, reach * 0.5, 54.5, reach);
    ctx.quadraticCurveTo(54 - twist, reach * 0.5, 54, 0);
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = body;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.fill(SPINNER);
  ctx.stroke(SPINNER);
  ctx.restore();
}

// ---- The scene -------------------------------------------------------------------------

export function aviatorX2Scene() {
  let lift = 0;
  return {
    sizeRatio: 0.31,
    maxTilt: 0.4,
    anchor: 0.52,
    crash: "flyaway",
    hideParked: true,
    grid: false,
    // A tight camera, so the plane reaches the right of the stage within a few seconds.
    camMinX: 3.2,
    camMinY: 1.35,
    flashColor: "#ffd9d4",
    puffColors: ["rgba(255,255,255,0.45)", "rgba(255,180,170,0.4)"],
    // The curve starts in the bottom-left corner and leaves room for the plane on the right.
    plot: (w, h, size) => ({ l: 0, t: h * 0.16 + size * 0.35, r: w - size * 1.15, b: h - Math.max(6, h * 0.045) }),
    curve: {
      stroke: ["#ff2b1c", "#ff3524"],
      glow: "rgba(255,43,28,0.35)",
      fillTop: "rgba(112,10,14,0.86)",
      fillBottom: "rgba(84,7,11,0.82)",
      width: 3,
    },
    layers: (w, h, dpr) => {
      const tileSize = Math.ceil(Math.max(w, h) * 1.1);
      return {
        nebula: nebula(tileSize, dpr),
        far: starField(tileSize, dpr, { seed: 101, density: 4.2, min: 0.35, max: 0.95 }),
        near: starField(tileSize, dpr, { seed: 202, density: 0.9, min: 0.7, max: 1.5, big: 7 }),
        planets: Object.fromEntries(PLANETS.map((p) => [p.key, PLANET_ART[p.key](Math.max(6, p.r * h), dpr)])),
        tileSize,
      };
    },
    background(ctx, e) {
      const { w, h, layers: L, travel, phase, m, t, dt } = e;
      // The sky sinks as the plane climbs, and settles back between rounds.
      const climbing = phase === "flying" || phase === "crashed";
      const targetLift = climbing ? Math.min(h * 0.6, Math.log(Math.max(1, m)) * h * 0.22) : 0;
      lift = lerp(lift, targetLift, 1 - Math.exp(-dt * (climbing ? 2 : 1.2)));

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#0b1526");
      sky.addColorStop(0.55, "#060b16");
      sky.addColorStop(1, "#020306");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      tile(ctx, L.nebula, w, travel * 0.01, 0, h, -lift * 0.05);
      tile(ctx, L.far, w, travel * 0.025, 0, h, -lift * 0.1);
      ctx.save();
      ctx.globalAlpha = 0.85 + Math.sin(t * 1.3) * 0.15;
      tile(ctx, L.near, w, travel * 0.07, 0, h, -lift * 0.22);
      ctx.restore();

      // Planets, deepest first.
      for (const p of PLANETS) {
        const art = L.planets[p.key];
        const half = art.cssWidth / 2;
        const lap = w + half * 2 + w * (p.gap - 1);
        const x = ((((p.start * w - travel * p.depth) % lap) + lap) % lap) - half;
        const y = p.y * h + lift * p.depth * 3.2 + Math.sin(t * 0.25 + p.start * 7) * h * 0.004;
        if (x < -half || x > w + half) continue;
        ctx.drawImage(art, x - half, y - art.cssHeight / 2, art.cssWidth, art.cssHeight);
      }
    },
    craft: drawRacer,
    // A faint white trail from the exhaust in flight.
    exhaust(renderer, e, craft) {
      if (e.phase !== "flying" && e.phase !== "crashed") return;
      if (Math.random() > 0.55) return;
      const s = e.size / 100;
      const back = craft.angle + Math.PI;
      const x = craft.x + Math.cos(craft.angle) * 20 * s - Math.sin(craft.angle) * 2 * s;
      const y = craft.y + Math.sin(craft.angle) * 20 * s + Math.cos(craft.angle) * 2 * s;
      renderer.emit({
        x,
        y,
        vx: Math.cos(back) * 40 + (Math.random() - 0.5) * 10,
        vy: Math.sin(back) * 40 + (Math.random() - 0.5) * 10,
        color: "rgba(235,235,255,0.16)",
        size: 2 * s,
        grow: 10 * s,
        life: 0.9,
        drag: 0.8,
        blend: "source-over",
        shape: "puff",
      });
    },
    foreground(ctx, { w, h }) {
      const g = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.8);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.4)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
  };
}
