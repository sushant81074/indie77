// The crash game scenes (original artwork, drawn in code so it stays
// sharp at any size): a layered backdrop that scrolls with the flight, the
// craft (nose pointing +x, about 100 units long, centred on 0,0), its
// exhaust and its crash. The engine (engine.js) does the rest.
import { TAU, clamp, glowSprite, lerp, makeLayer, seeded, tile } from "./engine";
import { aeroScene, airjetScene, astronautScene, crimeScene, rocketQueenScene, trainScene, tropicanaScene } from "./scenes2";
import { marketScene, planeCrashScene } from "./scenes3";
import { aviatorX2Scene } from "./scenes-space";
import { brandWord } from "@/config/brand";

const poly = (ctx, points) => {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};
const vGradient = (ctx, y0, y1, stops) => {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  return g;
};
const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};
const glow = (ctx, color, x, y, radius) => ctx.drawImage(glowSprite(color), x - radius, y - radius, radius * 2, radius * 2);

const vignette = (ctx, { w, h }) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
};

// ---- Shared layer makers -------------------------------------------------

/** A puffy cloud: overlapping soft-edged circles with a flatter base. */
function cloud(g, x, y, width, color) {
  const puffs = [
    [-0.34, 0.04, 0.2],
    [-0.14, -0.1, 0.27],
    [0.1, -0.14, 0.3],
    [0.32, -0.02, 0.22],
    [0, 0.06, 0.3],
    [-0.24, 0.08, 0.2],
    [0.24, 0.08, 0.2],
  ];
  for (const [dx, dy, r] of puffs) {
    const cx = x + dx * width;
    const cy = y + dy * width;
    const rad = r * width;
    const grad = g.createRadialGradient(cx, cy - rad * 0.2, 0, cx, cy, rad);
    grad.addColorStop(0, color(1));
    grad.addColorStop(0.72, color(0.85));
    grad.addColorStop(1, color(0));
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, rad, 0, TAU);
    g.fill();
  }
}

function starsLayer(w, h, dpr, { count, seed, min, max, alpha = 1, tint = ["#ffffff", "#dbeafe", "#fef3c7"] }) {
  return makeLayer(w, h, dpr, (g) => {
    const r = seeded(seed);
    for (let i = 0; i < count; i += 1) {
      const x = r() * w;
      const y = r() * h;
      const size = min + r() * (max - min);
      g.globalAlpha = alpha * (0.35 + r() * 0.65);
      g.fillStyle = tint[Math.floor(r() * tint.length)];
      g.beginPath();
      g.arc(x, y, size, 0, TAU);
      g.fill();
      if (size > max * 0.8) {
        g.globalAlpha *= 0.35;
        g.beginPath();
        g.arc(x, y, size * 3, 0, TAU);
        g.fill();
      }
    }
  });
}

/** A hill / mesa silhouette whose ends meet, so it tiles. */
function ridgeLayer(width, height, dpr, { seed, top, bottom, mesa = 0, rough = 0.18, base = 0.55, stroke, decorate }) {
  return makeLayer(width, height, dpr, (g, W, H) => {
    const r = seeded(seed);
    const startY = H * base;
    g.beginPath();
    g.moveTo(0, H);
    g.lineTo(0, startY);
    let x = 0;
    let y = startY;
    while (x < W - 80) {
      if (r() < mesa) {
        const plateau = H * (0.08 + r() * 0.3);
        const span = 40 + r() * 110;
        g.lineTo(x + 10, plateau + 6);
        g.lineTo(x + 14, plateau);
        g.lineTo(x + 14 + span, plateau + r() * 4);
        g.lineTo(x + 20 + span, plateau + 8);
        x += 30 + span;
        g.lineTo(x, y);
      } else {
        x += 18 + r() * 50;
        y = clamp(y + (r() - 0.5) * H * rough * 2, H * 0.15, H * 0.85);
        g.lineTo(x, y);
      }
    }
    g.lineTo(W, startY);
    g.lineTo(W, H);
    g.closePath();
    g.fillStyle = vGradient(g, 0, H, [
      [0, top],
      [1, bottom],
    ]);
    g.fill();
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = 1.5;
      g.stroke();
    }
    if (decorate) decorate(g, W, H, r);
  });
}

function skylineLayer(width, height, dpr, { seed, color, lights, density, minW, maxW, antenna = 0.25 }) {
  return makeLayer(width, height, dpr, (g, W, H) => {
    const r = seeded(seed);
    let x = 0;
    while (x < W) {
      const bw = Math.min(minW + r() * (maxW - minW), W - x);
      const bh = H * (0.3 + r() * 0.68);
      g.fillStyle = color;
      g.fillRect(x, H - bh, bw, bh);
      if (r() < 0.3) g.fillRect(x + bw * 0.15, H - bh - 6, bw * 0.7, 6);
      if (r() < antenna) g.fillRect(x + bw / 2 - 1, H - bh - 18 - r() * 16, 2, 34);
      for (let wy = H - bh + 7; wy < H - 5; wy += 8) {
        for (let wx = x + 4; wx < x + bw - 5; wx += 7) {
          if (r() < density) {
            g.globalAlpha = 0.45 + r() * 0.55;
            g.fillStyle = lights[Math.floor(r() * lights.length)];
            g.fillRect(wx, wy, 3, 4);
            g.globalAlpha = 1;
          }
        }
      }
      x += bw + 2 + r() * 8;
    }
  });
}

// ---- Crafts ----------------------------------------------------------------

const engineOn = (e) => e.phase === "flying" || e.phase === "crashed";

function flame(ctx, e, x, length, half, stops) {
  const L = length * (1 + Math.sin(e.t * 47) * 0.12 + Math.sin(e.t * 29) * 0.08);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const g = ctx.createLinearGradient(x, 0, x - L, 0);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + 1, -half);
  ctx.quadraticCurveTo(x - L * 0.55, -half * 0.9, x - L, 0);
  ctx.quadraticCurveTo(x - L * 0.55, half * 0.9, x + 1, half);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawJet(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  // Far wing and tailplane.
  ctx.fillStyle = "#7c4a06";
  poly(ctx, [
    [6, -3],
    [-12, -26],
    [-21, -26],
    [-13, -3],
  ]);
  ctx.fill();
  poly(ctx, [
    [-30, -3],
    [-41, -13],
    [-47, -13],
    [-43, -3],
  ]);
  ctx.fill();
  if (engineOn(e)) {
    glow(ctx, "rgba(125,211,252,0.55)", -52, 0, 22);
    flame(ctx, e, -44, 38, 6, [
      [0, "rgba(255,255,255,1)"],
      [0.25, "rgba(186,230,253,0.95)"],
      [0.6, "rgba(56,189,248,0.55)"],
      [1, "rgba(37,99,235,0)"],
    ]);
  }
  // Nozzle.
  ctx.fillStyle = vGradient(ctx, -7, 7, [
    [0, "#94a3b8"],
    [0.5, "#334155"],
    [1, "#0f172a"],
  ]);
  poly(ctx, [
    [-38, -6.5],
    [-45, -5.5],
    [-45, 5.5],
    [-38, 6.5],
  ]);
  ctx.fill();
  // Fuselage.
  ctx.beginPath();
  ctx.moveTo(53, 0);
  ctx.bezierCurveTo(47, -6, 35, -9.5, 14, -9.5);
  ctx.lineTo(-30, -7.5);
  ctx.lineTo(-39, -6.5);
  ctx.lineTo(-39, 6.5);
  ctx.lineTo(-30, 7.5);
  ctx.lineTo(14, 8.8);
  ctx.bezierCurveTo(35, 8.8, 47, 5, 53, 0);
  ctx.closePath();
  ctx.fillStyle = vGradient(ctx, -10, 9, [
    [0, "#ffffff"],
    [0.22, "#fef9c3"],
    [0.55, "#facc15"],
    [1, "#a16207"],
  ]);
  ctx.fill();
  ctx.strokeStyle = "rgba(120,53,15,0.55)";
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // Racing stripe.
  ctx.fillStyle = "#dc2626";
  poly(ctx, [
    [46, 1.2],
    [-38, 2.2],
    [-38, 4.2],
    [44, 3.2],
  ]);
  ctx.fill();
  // Canopy.
  ctx.beginPath();
  ctx.ellipse(25, -7.6, 12.5, 5.2, -0.06, Math.PI, 0);
  ctx.closePath();
  const glass = ctx.createLinearGradient(14, -13, 32, -4);
  glass.addColorStop(0, "#f0f9ff");
  glass.addColorStop(0.45, "#38bdf8");
  glass.addColorStop(1, "#075985");
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(25, -7.6, 10, 3.8, -0.06, Math.PI * 1.1, Math.PI * 1.55);
  ctx.stroke();
  // Intake.
  ctx.fillStyle = "#1e293b";
  poly(ctx, [
    [9, 2.5],
    [-1, 3],
    [-1, 7.5],
    [7, 7.2],
  ]);
  ctx.fill();
  // Fin.
  ctx.fillStyle = vGradient(ctx, -28, -6, [
    [0, "#fde047"],
    [1, "#b45309"],
  ]);
  poly(ctx, [
    [-21, -8],
    [-36, -28],
    [-44, -28],
    [-40, -7],
  ]);
  ctx.fill();
  ctx.stroke();
  // Near wing and tailplane.
  const wing = ctx.createLinearGradient(0, 0, -12, 28);
  wing.addColorStop(0, "#fef08a");
  wing.addColorStop(1, "#b45309");
  ctx.fillStyle = wing;
  poly(ctx, [
    [9, 3],
    [-10, 28],
    [-22, 28],
    [-14, 4],
  ]);
  ctx.fill();
  ctx.stroke();
  poly(ctx, [
    [-30, 4],
    [-41, 15],
    [-47, 15],
    [-43, 4],
  ]);
  ctx.fill();
  // Panel lines and the wingtip light.
  ctx.strokeStyle = "rgba(120,53,15,0.35)";
  ctx.lineWidth = 0.6;
  for (const px of [36, 2, -16]) {
    ctx.beginPath();
    ctx.moveTo(px, -8);
    ctx.lineTo(px - 1, 8);
    ctx.stroke();
  }
  if (Math.sin(e.t * 7) > 0.2) glow(ctx, "rgba(248,113,113,0.95)", -16, 27, 6);
  ctx.restore();
}

function pentagon(ctx, cx, cy, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = rot + (i * TAU) / 5;
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
}

function drawBall(ctx, e, s) {
  const R = 26;
  ctx.save();
  ctx.scale(s, s);
  glow(ctx, "rgba(220,252,231,0.28)", 0, 0, R * 1.9);
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.rotate(e.travel * 0.05);
  ctx.fillStyle = "#111827";
  pentagon(ctx, 0, 0, 8.5, -Math.PI / 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(17,24,39,0.55)";
  ctx.lineWidth = 1.2;
  for (let k = 0; k < 5; k += 1) {
    const a = -Math.PI / 2 + (k * TAU) / 5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 8.5, Math.sin(a) * 8.5);
    ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
    ctx.stroke();
    const b = a + TAU / 10;
    pentagon(ctx, Math.cos(b) * 21, Math.sin(b) * 21, 8, b + Math.PI);
    ctx.fill();
  }
  ctx.restore();
  const shade = ctx.createRadialGradient(-9, -10, 2, 0, 0, R);
  shade.addColorStop(0, "rgba(255,255,255,0)");
  shade.addColorStop(0.55, "rgba(15,23,42,0.08)");
  shade.addColorStop(1, "rgba(15,23,42,0.62)");
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.beginPath();
  ctx.ellipse(-9, -11, 7, 3.8, -0.6, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(134,239,172,0.55)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, R - 0.8, 0.15, 1.5);
  ctx.stroke();
  ctx.restore();
}

function propeller(ctx, e, x, length, color) {
  const speed = engineOn(e) ? 60 : 14;
  const p = e.t * speed;
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.ellipse(x + 1, 0, 2.4, length, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x + 1, 0, 1.7, Math.max(0.6, Math.abs(Math.cos(p)) * length), 0, 0, TAU);
  ctx.fill();
}

function drawBiplane(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  const red = (y0, y1) =>
    vGradient(ctx, y0, y1, [
      [0, "#fecaca"],
      [0.35, "#ef4444"],
      [1, "#7f1d1d"],
    ]);
  // Far tailplane.
  ctx.fillStyle = "#991b1b";
  ctx.beginPath();
  ctx.ellipse(-40, -1, 9, 2.2, 0, 0, TAU);
  ctx.fill();
  // Fuselage.
  ctx.beginPath();
  ctx.moveTo(36, -9);
  ctx.lineTo(-36, -4);
  ctx.lineTo(-47, -2);
  ctx.lineTo(-47, 3);
  ctx.lineTo(-36, 5);
  ctx.lineTo(36, 10);
  ctx.closePath();
  ctx.fillStyle = vGradient(ctx, -10, 10, [
    [0, "#fffbeb"],
    [0.4, "#fde7c4"],
    [0.8, "#e5b385"],
    [1, "#8a5a36"],
  ]);
  ctx.fill();
  ctx.strokeStyle = "rgba(90,50,20,0.5)";
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = "#dc2626";
  poly(ctx, [
    [30, -0.5],
    [-42, 0.3],
    [-42, 2.2],
    [30, 2.4],
  ]);
  ctx.fill();
  // Roundel.
  for (const [r, c] of [
    [5, "#1d4ed8"],
    [3.4, "#ffffff"],
    [1.8, "#dc2626"],
  ]) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(-18, 1.2, r, 0, TAU);
    ctx.fill();
  }
  // Cowling.
  ctx.beginPath();
  ctx.moveTo(30, -9.6);
  ctx.lineTo(40, -9);
  ctx.quadraticCurveTo(46.5, 0.5, 40, 10);
  ctx.lineTo(30, 10.6);
  ctx.closePath();
  ctx.fillStyle = red(-10, 11);
  ctx.fill();
  // Tail fin.
  ctx.fillStyle = red(-19, -2);
  poly(ctx, [
    [-31, -4],
    [-42, -19],
    [-48, -19],
    [-47.5, -2],
  ]);
  ctx.fill();
  ctx.stroke();
  // Pilot.
  ctx.fillStyle = "#2b1a10";
  ctx.beginPath();
  ctx.ellipse(4, -8.6, 8, 2.2, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(1, -9.5);
  ctx.quadraticCurveTo(-8, -11 + Math.sin(e.t * 18) * 2, -17, -9 + Math.sin(e.t * 14) * 3);
  ctx.stroke();
  ctx.fillStyle = "#7c2d12";
  ctx.beginPath();
  ctx.arc(3.5, -12, 4.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#7dd3fc";
  roundRect(ctx, 5, -14, 3.6, 2.4, 1);
  ctx.fill();
  // Struts and wires.
  ctx.strokeStyle = "#5b3a1e";
  ctx.lineWidth = 1.6;
  for (const [x0, x1] of [
    [-5, -3],
    [23, 25],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, -17);
    ctx.lineTo(x1, 7);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(30,20,10,0.55)";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(-5, -17);
  ctx.lineTo(25, 7);
  ctx.moveTo(23, -17);
  ctx.lineTo(-3, 7);
  ctx.stroke();
  // Wings.
  ctx.fillStyle = red(-23, -17);
  roundRect(ctx, -14, -23.5, 46, 6.5, 3);
  ctx.fill();
  ctx.strokeStyle = "rgba(76,5,25,0.6)";
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = red(6, 12);
  roundRect(ctx, -10, 6, 42, 6, 3);
  ctx.fill();
  ctx.stroke();
  // Undercarriage.
  ctx.strokeStyle = "#3f2a1a";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(18, 11);
  ctx.lineTo(13, 19);
  ctx.moveTo(23, 11);
  ctx.lineTo(16, 19);
  ctx.stroke();
  ctx.fillStyle = "#1f2937";
  ctx.beginPath();
  ctx.arc(14, 20, 4.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#9ca3af";
  ctx.beginPath();
  ctx.arc(14, 20, 1.6, 0, TAU);
  ctx.fill();
  // Propeller.
  ctx.fillStyle = "#78350f";
  ctx.beginPath();
  ctx.arc(45.5, 0.5, 2.6, 0, TAU);
  ctx.fill();
  propeller(ctx, e, 46, 23, "#4a2c17");
  ctx.restore();
}

function drawRocket(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  if (engineOn(e)) {
    glow(ctx, "rgba(251,146,60,0.6)", -52, 0, 30);
    flame(ctx, e, -42, 48, 9, [
      [0, "rgba(255,255,255,1)"],
      [0.2, "rgba(254,240,138,0.95)"],
      [0.55, "rgba(251,146,60,0.7)"],
      [1, "rgba(239,68,68,0)"],
    ]);
  } else if (e.phase === "betting") {
    glow(ctx, "rgba(226,232,240,0.25)", -44, 0, 14 + Math.sin(e.t * 9) * 2);
  }
  const red = (y0, y1) =>
    vGradient(ctx, y0, y1, [
      [0, "#7f1d1d"],
      [0.3, "#f87171"],
      [0.6, "#dc2626"],
      [1, "#7f1d1d"],
    ]);
  // Fins (top and bottom).
  ctx.fillStyle = red(-26, 26);
  poly(ctx, [
    [-14, -11],
    [-33, -26],
    [-39, -24],
    [-36, -11],
  ]);
  ctx.fill();
  poly(ctx, [
    [-14, 11],
    [-33, 26],
    [-39, 24],
    [-36, 11],
  ]);
  ctx.fill();
  // Nozzle.
  ctx.fillStyle = vGradient(ctx, -11, 11, [
    [0, "#94a3b8"],
    [0.5, "#475569"],
    [1, "#1e293b"],
  ]);
  poly(ctx, [
    [-34, -8],
    [-43, -11],
    [-43, 11],
    [-34, 8],
  ]);
  ctx.fill();
  // Body.
  ctx.beginPath();
  ctx.moveTo(28, -12);
  ctx.lineTo(-34, -12);
  ctx.quadraticCurveTo(-37, 0, -34, 12);
  ctx.lineTo(28, 12);
  ctx.closePath();
  ctx.fillStyle = vGradient(ctx, -12, 12, [
    [0, "#64748b"],
    [0.28, "#f8fafc"],
    [0.55, "#e2e8f0"],
    [0.85, "#94a3b8"],
    [1, "#475569"],
  ]);
  ctx.fill();
  // Nose cone and band.
  ctx.beginPath();
  ctx.moveTo(28, -12);
  ctx.bezierCurveTo(40, -12, 50, -5, 55, 0);
  ctx.bezierCurveTo(50, 5, 40, 12, 28, 12);
  ctx.closePath();
  ctx.fillStyle = red(-12, 12);
  ctx.fill();
  ctx.fillRect(-26, -12, 4, 24);
  // Window.
  ctx.fillStyle = "#334155";
  ctx.beginPath();
  ctx.arc(8, 0, 7.4, 0, TAU);
  ctx.fill();
  const glass = ctx.createRadialGradient(6, -2.5, 0.5, 8, 0, 6);
  glass.addColorStop(0, "#e0f2fe");
  glass.addColorStop(0.5, "#0ea5e9");
  glass.addColorStop(1, "#0c4a6e");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(8, 0, 5.4, 0, TAU);
  ctx.fill();
  // Middle fin, facing us.
  ctx.fillStyle = "#991b1b";
  poly(ctx, [
    [-16, -2.2],
    [-35, -2.2],
    [-40, 2.2],
    [-16, 2.2],
  ]);
  ctx.fill();
  // Rivet lines.
  ctx.strokeStyle = "rgba(51,65,85,0.35)";
  ctx.lineWidth = 0.6;
  for (const x of [20, -8]) {
    ctx.beginPath();
    ctx.moveTo(x, -12);
    ctx.lineTo(x, 12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGem(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  const pulse = 1 + Math.sin(e.t * 4) * 0.06;
  glow(ctx, "rgba(232,121,249,0.5)", 0, 4, 62 * pulse);
  glow(ctx, "rgba(34,211,238,0.4)", 0, 2, 40 * pulse);
  const outline = [
    [-14, -18],
    [14, -18],
    [31, -5],
    [0, 31],
    [-31, -5],
  ];
  const facets = [
    [
      [
        [-14, -18],
        [14, -18],
        [22, -5],
        [-22, -5],
      ],
      "#ecfeff",
    ],
    [
      [
        [-14, -18],
        [-22, -5],
        [-31, -5],
      ],
      "#22d3ee",
    ],
    [
      [
        [14, -18],
        [31, -5],
        [22, -5],
      ],
      "#a5f3fc",
    ],
    [
      [
        [-31, -5],
        [-15, -5],
        [0, 31],
      ],
      "#0e7490",
    ],
    [
      [
        [-15, -5],
        [0, -5],
        [0, 31],
      ],
      "#c026d3",
    ],
    [
      [
        [0, -5],
        [15, -5],
        [0, 31],
      ],
      "#22d3ee",
    ],
    [
      [
        [15, -5],
        [31, -5],
        [0, 31],
      ],
      "#e879f9",
    ],
  ];
  for (const [points, color] of facets) {
    poly(ctx, points);
    ctx.fillStyle = color;
    ctx.fill();
  }
  // A light band sweeping across.
  ctx.save();
  poly(ctx, outline);
  ctx.clip();
  ctx.globalCompositeOperation = "lighter";
  const sweep = ((e.t * 45) % 130) - 65;
  const band = ctx.createLinearGradient(sweep - 12, 0, sweep + 12, 0);
  band.addColorStop(0, "rgba(255,255,255,0)");
  band.addColorStop(0.5, "rgba(255,255,255,0.55)");
  band.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = band;
  ctx.fillRect(-40, -30, 80, 70);
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 0.9;
  for (const [points] of facets) {
    poly(ctx, points);
    ctx.stroke();
  }
  // Twinkle.
  const tw = 0.6 + Math.sin(e.t * 6) * 0.4;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(15, -16);
  ctx.scale(tw, tw);
  ctx.fillStyle = "#ffffff";
  poly(ctx, [
    [0, -9],
    [1.5, -1.5],
    [9, 0],
    [1.5, 1.5],
    [0, 9],
    [-1.5, 1.5],
    [-9, 0],
    [-1.5, -1.5],
  ]);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawRacer(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  const red = (y0, y1) =>
    vGradient(ctx, y0, y1, [
      [0, "#ffe4e6"],
      [0.3, "#fb7185"],
      [0.62, "#e11d48"],
      [1, "#701a33"],
    ]);
  ctx.fillStyle = "#6b1028";
  poly(ctx, [
    [10, -2],
    [-2, -21],
    [-11, -21],
    [-8, -2],
  ]);
  ctx.fill();
  poly(ctx, [
    [-34, -2],
    [-42, -11],
    [-47, -11],
    [-45, -2],
  ]);
  ctx.fill();
  // Fuselage.
  ctx.beginPath();
  ctx.moveTo(44, -7.5);
  ctx.quadraticCurveTo(50, 0, 44, 7.5);
  ctx.lineTo(-34, 4.6);
  ctx.lineTo(-49, 1.6);
  ctx.lineTo(-49, -1.6);
  ctx.lineTo(-34, -5.2);
  ctx.closePath();
  ctx.fillStyle = red(-8, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(76,5,25,0.6)";
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  poly(ctx, [
    [42, 0.4],
    [-46, 0.6],
    [-46, 2],
    [42, 2.4],
  ]);
  ctx.fill();
  // Canopy.
  ctx.beginPath();
  ctx.ellipse(8, -6.6, 10.5, 5.2, 0, Math.PI, 0);
  ctx.closePath();
  const glass = ctx.createLinearGradient(0, -12, 16, -4);
  glass.addColorStop(0, "#f0f9ff");
  glass.addColorStop(0.5, "#7dd3fc");
  glass.addColorStop(1, "#0c4a6e");
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(8, -6.6, 8, 3.8, 0, Math.PI * 1.1, Math.PI * 1.5);
  ctx.stroke();
  // Tail fin with the 5X mark.
  ctx.fillStyle = red(-21, -2);
  poly(ctx, [
    [-28, -4.5],
    [-42, -21],
    [-49, -21],
    [-47, -1.5],
  ]);
  ctx.fill();
  ctx.strokeStyle = "rgba(76,5,25,0.6)";
  ctx.stroke();
  ctx.save();
  ctx.translate(-43.5, -10);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 7px Arial Black, Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("5X", 0, 0);
  ctx.restore();
  // Near wing and tailplane.
  const wing = ctx.createLinearGradient(0, 0, -10, 24);
  wing.addColorStop(0, "#fda4af");
  wing.addColorStop(1, "#9f1239");
  ctx.fillStyle = wing;
  poly(ctx, [
    [12, 3],
    [-4, 25],
    [-15, 25],
    [-10, 4],
  ]);
  ctx.fill();
  ctx.stroke();
  poly(ctx, [
    [-34, 3],
    [-42, 12],
    [-48, 12],
    [-45, 2],
  ]);
  ctx.fill();
  // Spinner and propeller.
  ctx.fillStyle = vGradient(ctx, -6, 6, [
    [0, "#ffffff"],
    [1, "#94a3b8"],
  ]);
  ctx.beginPath();
  ctx.moveTo(44, -5.5);
  ctx.quadraticCurveTo(55, 0, 44, 5.5);
  ctx.closePath();
  ctx.fill();
  propeller(ctx, e, 50, 21, "#1f2937");
  if (Math.sin(e.t * 6) > 0.3) glow(ctx, "rgba(134,239,172,0.95)", -10, 24, 5);
  ctx.restore();
}

// ---- Exhaust helpers ----------------------------------------------------------

const tail = (craft, distance) => ({
  x: craft.x - Math.cos(craft.angle) * distance,
  y: craft.y - Math.sin(craft.angle) * distance,
  back: craft.angle + Math.PI,
});

// ---- Scenes --------------------------------------------------------------------

function jetScene() {
  return {
    sizeRatio: 0.23,
    crash: "explode",
    curve: { stroke: ["#fef08a", "#facc15"], glow: "rgba(250,204,21,0.85)", fillTop: "rgba(250,204,21,0.32)", fillBottom: "rgba(250,204,21,0.02)", width: 4 },
    grid: { line: "rgba(148,163,184,0.12)", label: "rgba(203,213,225,0.65)" },
    layers: (w, h, dpr) => ({
      starsFar: starsLayer(w, h, dpr, { count: Math.round((w * h) / 2600), seed: 11, min: 0.3, max: 0.9, alpha: 0.8 }),
      starsNear: starsLayer(w, h * 0.7, dpr, { count: Math.round((w * h) / 9000), seed: 12, min: 0.6, max: 1.6 }),
      cityFar: skylineLayer(Math.max(w, 700) * 1.4, h * 0.34, dpr, {
        seed: 21,
        color: "#0c1a46",
        lights: ["#60a5fa", "#93c5fd", "#c4b5fd"],
        density: 0.18,
        minW: 18,
        maxW: 46,
      }),
      cityNear: skylineLayer(Math.max(w, 700) * 1.6, h * 0.26, dpr, {
        seed: 22,
        color: "#050a1f",
        lights: ["#fcd34d", "#fde68a", "#fef3c7", "#93c5fd"],
        density: 0.3,
        minW: 26,
        maxW: 70,
        antenna: 0.35,
      }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.62, y: e.plot.b - e.size * 0.2, angle: -0.04 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, t } = e;
      ctx.fillStyle = vGradient(ctx, 0, h, [
        [0, "#02041a"],
        [0.5, "#0a1640"],
        [1, "#1c3478"],
      ]);
      ctx.fillRect(0, 0, w, h);
      glow(ctx, "rgba(99,102,241,0.22)", w * 0.35, h * 0.25, w * 0.45);
      tile(ctx, L.starsFar, w, travel * 0.03, 0);
      tile(ctx, L.starsNear, w, travel * 0.08, 0);
      // Moon.
      const mx = w * 0.8;
      const my = h * 0.2;
      const mr = h * 0.095;
      glow(ctx, "rgba(253,230,138,0.3)", mx, my, mr * 4);
      const moon = ctx.createRadialGradient(mx - mr * 0.35, my - mr * 0.35, mr * 0.1, mx, my, mr);
      moon.addColorStop(0, "#fffbeb");
      moon.addColorStop(0.6, "#fde68a");
      moon.addColorStop(1, "#c79a45");
      ctx.fillStyle = moon;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(146,104,40,0.28)";
      for (const [dx, dy, r] of [
        [-0.3, 0.1, 0.22],
        [0.25, -0.25, 0.14],
        [0.2, 0.35, 0.18],
        [-0.15, -0.4, 0.1],
      ]) {
        ctx.beginPath();
        ctx.arc(mx + dx * mr, my + dy * mr, r * mr, 0, TAU);
        ctx.fill();
      }
      // Twinkling stars.
      for (let i = 0; i < 8; i += 1) {
        const a = 0.4 + 0.6 * Math.abs(Math.sin(t * (1.2 + i * 0.3) + i));
        glow(ctx, `rgba(255,255,255,${(a * 0.9).toFixed(2)})`, ((i * 211 + 40) % w) - ((travel * 0.05) % w), ((i * 97) % (h * 0.5)) + 10, 4 + (i % 3));
      }
      tile(ctx, L.cityFar, w, travel * 0.22, h - L.cityFar.cssHeight - h * 0.04);
      glow(ctx, "rgba(56,189,248,0.12)", w / 2, h, w * 0.6);
      tile(ctx, L.cityNear, w, travel * 0.55, h - L.cityNear.cssHeight);
      // Speed lines at high multipliers.
      const fast = clamp((e.speed - 200) / 200, 0, 0.6);
      if (fast > 0) {
        ctx.strokeStyle = `rgba(191,219,254,${fast * 0.5})`;
        ctx.lineWidth = 1;
        for (let i = 0; i < 14; i += 1) {
          const y = ((i * 53) % (h * 0.8)) + 10;
          const x = w - ((travel * (2 + (i % 3)) + i * 137) % (w + 200));
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 60 + (i % 4) * 20, y);
          ctx.stroke();
        }
      }
    },
    craft: drawJet,
    exhaust(r, e, c) {
      const s = e.size / 100;
      const { x, y, back } = tail(c, 47 * s);
      for (let i = 0; i < 2; i += 1) {
        const v = 120 + Math.random() * 140;
        r.emit({
          x,
          y,
          vx: Math.cos(back) * v,
          vy: Math.sin(back) * v + (Math.random() - 0.5) * 50,
          color: Math.random() < 0.5 ? "#7dd3fc" : "#e0f2fe",
          size: (6 + Math.random() * 6) * s,
          grow: -6 * s,
          life: 0.25 + Math.random() * 0.15,
          drag: 1,
        });
      }
      if (Math.random() < 0.85) {
        r.emit({
          x,
          y,
          vx: Math.cos(back) * 50,
          vy: Math.sin(back) * 50 + (Math.random() - 0.5) * 12,
          color: "rgba(226,232,240,0.2)",
          size: 6 * s,
          grow: 38 * s,
          life: 1.2,
          drag: 0.8,
          wind: 0.6,
          blend: "source-over",
        });
      }
    },
    foreground: vignette,
  };
}

function footballScene() {
  return {
    sizeRatio: 0.24,
    anchor: 0,
    fixedAngle: 0,
    crash: "flyaway",
    puffColors: ["rgba(255,255,255,0.7)", "rgba(187,247,208,0.6)"],
    curve: {
      stroke: ["#ffffff", "#bbf7d0"],
      glow: "rgba(134,239,172,0.8)",
      fillTop: "rgba(74,222,128,0.26)",
      fillBottom: "rgba(74,222,128,0.02)",
      width: 3.5,
      dash: [12, 8],
    },
    grid: { line: "rgba(255,255,255,0.1)", label: "rgba(220,252,231,0.75)" },
    layers: (w, h, dpr) => {
      const standsH = h * 0.33;
      return {
        stands: makeLayer(Math.max(w, 700) * 1.3, standsH, dpr, (g, W, H) => {
          const r = seeded(31);
          g.fillStyle = vGradient(g, 0, H, [
            [0, "#0b1730"],
            [1, "#13284a"],
          ]);
          g.fillRect(0, H * 0.12, W, H * 0.88);
          // Roof edge.
          g.fillStyle = "#1e3a5f";
          g.fillRect(0, H * 0.1, W, 3);
          const crowd = ["#ef4444", "#f8fafc", "#3b82f6", "#facc15", "#22c55e", "#f472b6", "#fb923c"];
          for (let row = 0; row < 16; row += 1) {
            const y = H * 0.16 + row * (H * 0.05);
            for (let x = 2; x < W; x += 3.4) {
              if (r() < 0.85) {
                g.globalAlpha = 0.35 + r() * 0.45;
                g.fillStyle = crowd[Math.floor(r() * crowd.length)];
                g.beginPath();
                g.arc(x + r() * 1.5, y + r() * 2, 1.1 + r() * 0.6, 0, TAU);
                g.fill();
              }
            }
            g.globalAlpha = 1;
            g.fillStyle = "rgba(0,0,0,0.25)";
            g.fillRect(0, y + H * 0.034, W, 1);
          }
          // Tier divider.
          g.fillStyle = "#0a1428";
          g.fillRect(0, H * 0.52, W, H * 0.03);
        }),
        boards: makeLayer(Math.max(w, 700) * 1.2, Math.max(14, h * 0.05), dpr, (g, W, H) => {
          const colors = ["#1d4ed8", "#be123c", "#047857", "#7c3aed", "#b45309"];
          const seg = 150;
          for (let i = 0; i * seg < W; i += 1) {
            g.fillStyle = colors[i % colors.length];
            g.fillRect(i * seg, 0, seg - 2, H);
            g.fillStyle = "rgba(255,255,255,0.92)";
            g.font = `900 ${Math.round(H * 0.62)}px Outfit, Inter, sans-serif`;
            g.textBaseline = "middle";
            g.fillText(i % 2 ? `${brandWord()} ★ PLAY` : brandWord(), i * seg + 14, H / 2 + 1);
          }
        }),
      };
    },
    home: (e) => ({ x: e.plot.l + e.size * 0.5, y: e.plot.b - e.size * 0.27, angle: 0 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, t } = e;
      const horizon = h * 0.58;
      ctx.fillStyle = vGradient(ctx, 0, horizon, [
        [0, "#030916"],
        [1, "#0d2547"],
      ]);
      ctx.fillRect(0, 0, w, horizon);
      // Floodlights.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const lx of [w * 0.1, w * 0.9]) {
        const beam = ctx.createLinearGradient(lx, h * 0.06, lx, h);
        beam.addColorStop(0, "rgba(219,234,254,0.22)");
        beam.addColorStop(1, "rgba(219,234,254,0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(lx - 10, h * 0.07);
        ctx.lineTo(lx + 10, h * 0.07);
        ctx.lineTo(lx + (lx < w / 2 ? w * 0.45 : -w * 0.05), h);
        ctx.lineTo(lx + (lx < w / 2 ? w * 0.05 : -w * 0.45), h);
        ctx.closePath();
        ctx.fill();
        glow(ctx, "rgba(255,255,255,0.9)", lx, h * 0.07, 26);
      }
      ctx.restore();
      for (const lx of [w * 0.1, w * 0.9]) {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(lx - 16, h * 0.045, 32, 12);
        ctx.fillStyle = "#f8fafc";
        for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2; j += 1) ctx.fillRect(lx - 14 + i * 7.5, h * 0.045 + 1.5 + j * 5, 5.5, 4);
      }
      tile(ctx, L.stands, w, travel * 0.12, h * 0.25);
      // Camera flashes in the crowd.
      for (let i = 0; i < 3; i += 1) {
        if (Math.random() < 0.35) glow(ctx, "rgba(255,255,255,0.9)", Math.random() * w, h * 0.3 + Math.random() * h * 0.25, 3 + Math.random() * 4);
      }
      tile(ctx, L.boards, w, travel * 0.5, horizon - L.boards.cssHeight);
      // Pitch: mown stripes in perspective.
      ctx.fillStyle = vGradient(ctx, horizon, h, [
        [0, "#0f5129"],
        [1, "#18803a"],
      ]);
      ctx.fillRect(0, horizon, w, h - horizon);
      const band = w / 7;
      const offset = (travel * 0.9) % (band * 2);
      const top = (x) => w / 2 + (x - w / 2) * 0.62;
      ctx.fillStyle = "rgba(255,255,255,0.055)";
      for (let i = -3; i < 10; i += 1) {
        const a = i * band * 2 - offset;
        const b = a + band;
        ctx.beginPath();
        ctx.moveTo(top(a), horizon);
        ctx.lineTo(top(b), horizon);
        ctx.lineTo(b, h);
        ctx.lineTo(a, h);
        ctx.closePath();
        ctx.fill();
      }
      // Touchline and a passing halfway line with its circle.
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, horizon + 3);
      ctx.lineTo(w, horizon + 3);
      ctx.stroke();
      const lap = w * 2.6;
      const hx = w * 1.3 - ((travel * 0.9) % lap);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(top(hx), horizon + 3);
      ctx.lineTo(hx, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse((top(hx) + hx) / 2, (horizon + h) / 2 + 6, w * 0.11, (h - horizon) * 0.22, 0, 0, TAU);
      ctx.stroke();
      // A goal frame with its net drifts past now and then.
      const goalLap = w * 3.4;
      const gx = w * 1.7 - ((travel * 0.9) % goalLap);
      if (gx > -w * 0.2 && gx < w * 1.2) {
        const gTop = horizon - h * 0.12;
        const gw = w * 0.16;
        ctx.save();
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.lineWidth = 0.8;
        for (let i = 0; i <= 10; i += 1) {
          ctx.beginPath();
          ctx.moveTo(gx + (gw * i) / 10, gTop);
          ctx.lineTo(gx + (gw * i) / 10 + 8, horizon + 3);
          ctx.stroke();
        }
        for (let j = 0; j <= 5; j += 1) {
          ctx.beginPath();
          ctx.moveTo(gx + (j * 8) / 5, gTop + ((horizon + 3 - gTop) * j) / 5);
          ctx.lineTo(gx + gw + (j * 8) / 5, gTop + ((horizon + 3 - gTop) * j) / 5);
          ctx.stroke();
        }
        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(gx, horizon + 3);
        ctx.lineTo(gx, gTop);
        ctx.lineTo(gx + gw, gTop);
        ctx.lineTo(gx + gw, horizon + 3);
        ctx.stroke();
        ctx.restore();
      }
      glow(ctx, `rgba(255,255,255,${0.05 + 0.03 * Math.sin(t)})`, w / 2, horizon, w * 0.5);
      // The ball's shadow on the grass, fading as it climbs.
      const craft = e.renderer.craft;
      if (craft.visible) {
        const height = clamp((h - craft.y) / h, 0, 1);
        ctx.fillStyle = `rgba(0,0,0,${(0.4 * (1 - height)).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(craft.x + height * 30, h - (h - horizon) * 0.18, e.size * 0.22 * (1 - height * 0.5), e.size * 0.05, 0, 0, TAU);
        ctx.fill();
      }
      const fast = clamp((e.speed - 180) / 220, 0, 0.6);
      if (fast > 0) {
        ctx.strokeStyle = `rgba(220,252,231,${fast * 0.5})`;
        ctx.lineWidth = 1;
        for (let i = 0; i < 12; i += 1) {
          const y = ((i * 59) % (horizon * 0.95)) + 8;
          const x = w - ((travel * (2 + (i % 3)) + i * 143) % (w + 200));
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 50 + (i % 4) * 20, y);
          ctx.stroke();
        }
      }
    },
    craft: drawBall,
    exhaust(r, e, c) {
      const s = e.size / 100;
      r.emit({ x: c.x, y: c.y, color: "rgba(255,255,255,0.14)", size: 24 * s, grow: -70 * s, life: 0.25, wind: 1.2, blend: "source-over" });
      if (Math.random() < 0.3) {
        r.emit({
          x: c.x,
          y: c.y + 20 * s,
          vx: -60,
          vy: 20,
          color: "rgba(187,247,208,0.7)",
          size: 2,
          life: 0.5,
          shape: "streak",
        });
      }
    },
    foreground: vignette,
  };
}

function biplaneScene() {
  return {
    sizeRatio: 0.24,
    crash: "flyaway",
    puffColors: ["rgba(255,237,213,0.7)", "rgba(254,215,170,0.6)"],
    curve: { stroke: ["#fed7aa", "#f97316"], glow: "rgba(251,146,60,0.85)", fillTop: "rgba(251,146,60,0.3)", fillBottom: "rgba(251,146,60,0.02)", width: 4 },
    grid: { line: "rgba(255,237,213,0.13)", label: "rgba(255,237,213,0.8)" },
    layers: (w, h, dpr) => {
      const W = Math.max(w, 700) * 1.5;
      return {
        clouds: makeLayer(W, h * 0.5, dpr, (g, LW, LH) => {
          const r = seeded(41);
          for (let i = 0; i < 7; i += 1) {
            const width = 70 + r() * 110;
            cloud(g, r() * (LW - width) + width / 2, LH * (0.2 + r() * 0.55), width, (a) => `rgba(255,205,192,${(0.42 * a).toFixed(3)})`);
          }
        }),
        far: ridgeLayer(W, h * 0.36, dpr, { seed: 42, top: "#a63d5f", bottom: "#6d2448", mesa: 0.45, base: 0.6 }),
        mid: ridgeLayer(W * 1.2, h * 0.3, dpr, { seed: 43, top: "#5b1a43", bottom: "#3a0f2e", mesa: 0.3, base: 0.55 }),
        near: ridgeLayer(W * 1.3, h * 0.2, dpr, {
          seed: 44,
          top: "#2a0b26",
          bottom: "#14040f",
          rough: 0.08,
          base: 0.45,
          decorate(g, LW, LH, r) {
            g.fillStyle = "#12030c";
            for (let i = 0; i < 9; i += 1) {
              const x = r() * LW;
              const ch = LH * (0.35 + r() * 0.3);
              const base = LH * 0.6;
              g.fillRect(x, base - ch, 5, ch);
              g.fillRect(x - 7, base - ch * 0.7, 4, ch * 0.35);
              g.fillRect(x - 7, base - ch * 0.38, 9, 3);
              g.fillRect(x + 8, base - ch * 0.8, 4, ch * 0.3);
              g.fillRect(x + 4, base - ch * 0.52, 8, 3);
            }
          },
        }),
      };
    },
    home: (e) => ({ x: e.plot.l + e.size * 0.62, y: e.plot.b - e.size * 0.22, angle: -0.03 }),
    background(ctx, e) {
      const { w, h, layers: L, travel } = e;
      ctx.fillStyle = vGradient(ctx, 0, h, [
        [0, "#1b0a38"],
        [0.32, "#5f1b5a"],
        [0.55, "#d7485f"],
        [0.72, "#f6995a"],
        [0.9, "#fcd58a"],
      ]);
      ctx.fillRect(0, 0, w, h);
      // Sun.
      const sx = w * 0.64;
      const sy = h * 0.6;
      const sr = h * 0.15;
      glow(ctx, "rgba(253,186,116,0.6)", sx, sy, sr * 4.5);
      const sun = ctx.createRadialGradient(sx, sy - sr * 0.3, 0, sx, sy, sr);
      sun.addColorStop(0, "#fffbe6");
      sun.addColorStop(0.55, "#fde68a");
      sun.addColorStop(1, "#fb923c");
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TAU);
      ctx.fill();
      tile(ctx, L.clouds, w, travel * 0.06 + e.t * 4, h * 0.02);
      tile(ctx, L.far, w, travel * 0.16, h - L.far.cssHeight - h * 0.18);
      tile(ctx, L.mid, w, travel * 0.36, h - L.mid.cssHeight - h * 0.07);
      tile(ctx, L.near, w, travel * 0.75, h - L.near.cssHeight);
    },
    craft: drawBiplane,
    exhaust(r, e, c) {
      const s = e.size / 100;
      const { x, y, back } = tail(c, 10 * s);
      if (Math.random() < 0.7) {
        r.emit({
          x: x + Math.cos(c.angle) * 30 * s,
          y: y + Math.sin(c.angle) * 30 * s + 6 * s,
          vx: Math.cos(back) * 70,
          vy: Math.sin(back) * 70 + (Math.random() - 0.5) * 16,
          color: "rgba(255,240,230,0.32)",
          size: 5 * s,
          grow: 32 * s,
          life: 1.3,
          drag: 0.8,
          wind: 0.5,
          blend: "source-over",
        });
      }
    },
    foreground: vignette,
  };
}

function rocketScene() {
  let sink = 0;
  return {
    sizeRatio: 0.25,
    maxTilt: 1.0,
    crash: "explode",
    curve: { stroke: ["#ddd6fe", "#a855f7"], glow: "rgba(168,85,247,0.9)", fillTop: "rgba(168,85,247,0.3)", fillBottom: "rgba(168,85,247,0.02)", width: 4 },
    grid: { line: "rgba(196,181,253,0.12)", label: "rgba(221,214,254,0.7)" },
    explosion: { ring: "rgba(216,180,254,0.9)" },
    layers: (w, h, dpr) => ({
      nebula: makeLayer(Math.max(w, 700) * 1.4, h, dpr, (g, W, H) => {
        const r = seeded(51);
        const colors = ["rgba(168,85,247,0.28)", "rgba(59,130,246,0.22)", "rgba(236,72,153,0.2)", "rgba(20,184,166,0.16)"];
        for (let i = 0; i < 10; i += 1) {
          const x = r() * W;
          const y = r() * H;
          const rad = H * (0.2 + r() * 0.45);
          const grad = g.createRadialGradient(x, y, 0, x, y, rad);
          grad.addColorStop(0, colors[i % colors.length]);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = grad;
          g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
          if (x + rad > W) g.fillRect(x - rad - W, y - rad, rad * 2, rad * 2);
        }
      }),
      starsFar: starsLayer(w, h, dpr, { count: Math.round((w * h) / 2200), seed: 52, min: 0.3, max: 0.9 }),
      starsNear: starsLayer(w, h, dpr, { count: Math.round((w * h) / 9000), seed: 53, min: 0.7, max: 1.8, tint: ["#ffffff", "#e9d5ff", "#bae6fd"] }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.5, y: e.plot.b - e.size * 0.5, angle: -Math.PI / 2 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, phase, elapsedS, dt } = e;
      ctx.fillStyle = vGradient(ctx, 0, h, [
        [0, "#04020d"],
        [1, "#120a2e"],
      ]);
      ctx.fillRect(0, 0, w, h);
      tile(ctx, L.nebula, w, travel * 0.03, 0);
      tile(ctx, L.starsFar, w, travel * 0.05, 0, h, -travel * 0.03);
      tile(ctx, L.starsNear, w, travel * 0.14, 0, h, -travel * 0.08);
      // A ringed planet that drops away as the rocket climbs.
      const target = phase === "flying" || phase === "crashed" ? Math.min(elapsedS * 16, h * 0.7) : 0;
      sink = lerp(sink, target, 1 - Math.exp(-dt * 2));
      const px = w * 0.83;
      const py = h * 0.95 + sink;
      const pr = h * 0.32;
      glow(ctx, "rgba(129,140,248,0.35)", px, py, pr * 1.7);
      const ring = (front) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.28);
        ctx.strokeStyle = "rgba(233,213,255,0.55)";
        ctx.lineWidth = pr * 0.07;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.55, pr * 0.32, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
        ctx.stroke();
        ctx.strokeStyle = "rgba(196,181,253,0.35)";
        ctx.lineWidth = pr * 0.03;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 1.75, pr * 0.37, 0, front ? 0 : Math.PI, front ? Math.PI : TAU);
        ctx.stroke();
        ctx.restore();
      };
      ring(false);
      const body = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.45, pr * 0.1, px, py, pr);
      body.addColorStop(0, "#c4b5fd");
      body.addColorStop(0.45, "#7c3aed");
      body.addColorStop(1, "#1e1b4b");
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = "#f5d0fe";
      for (let i = -3; i < 4; i += 1) ctx.fillRect(px - pr, py + i * pr * 0.22, pr * 2, pr * 0.07);
      ctx.restore();
      ring(true);
      // Launch tower, fading once airborne.
      const towerAlpha = phase === "betting" || phase === "waiting" ? 1 : Math.max(0, 1 - e.sincePhase * 1.6);
      if (towerAlpha > 0 && phase !== "crashed") {
        const s = e.size;
        const bx = e.plot.l + s * 0.5;
        const by = e.plot.b;
        ctx.save();
        ctx.globalAlpha = towerAlpha;
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 2;
        const tx = bx - s * 0.32;
        ctx.strokeRect(tx - 5, by - s * 1.05, 10, s * 1.05);
        ctx.lineWidth = 1;
        for (let y = by - s * 1.05; y < by; y += 10) {
          ctx.beginPath();
          ctx.moveTo(tx - 5, y);
          ctx.lineTo(tx + 5, y + 10);
          ctx.moveTo(tx + 5, y);
          ctx.lineTo(tx - 5, y + 10);
          ctx.stroke();
        }
        ctx.fillStyle = "#334155";
        ctx.fillRect(bx - s * 0.42, by - 4, s * 0.84, 6);
        if (Math.sin(e.t * 5) > 0) glow(ctx, "rgba(248,113,113,0.9)", tx, by - s * 1.05, 5);
        ctx.restore();
      }
    },
    craft: drawRocket,
    exhaust(r, e, c) {
      const s = e.size / 100;
      const { x, y, back } = tail(c, 46 * s);
      for (let i = 0; i < 3; i += 1) {
        const v = 140 + Math.random() * 160;
        const spread = (Math.random() - 0.5) * 0.5;
        r.emit({
          x,
          y,
          vx: Math.cos(back + spread) * v,
          vy: Math.sin(back + spread) * v,
          color: ["#fef08a", "#fb923c", "#f97316"][i],
          size: (8 + Math.random() * 7) * s,
          grow: -10 * s,
          life: 0.3 + Math.random() * 0.2,
          drag: 1.5,
        });
      }
      if (Math.random() < 0.9) {
        r.emit({
          x,
          y,
          vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
          vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
          color: "rgba(148,163,184,0.22)",
          size: 9 * s,
          grow: 46 * s,
          life: 1.6,
          drag: 0.9,
          wind: 0.4,
          blend: "source-over",
        });
      }
    },
    foreground: vignette,
  };
}

function neonScene() {
  return {
    sizeRatio: 0.2,
    anchor: 0,
    fixedAngle: 0,
    crash: "explode",
    flashColor: "#f5d0fe",
    explosion: {
      fire: ["#ffffff", "#67e8f9", "#f0abfc", "#a855f7"],
      sparks: ["#67e8f9", "#f0abfc", "#fde68a"],
      shards: ["#a5f3fc", "#e879f9", "#ffffff", "#22d3ee"],
      ring: "rgba(103,232,249,0.9)",
      smoke: "rgba(88,28,135,0.4)",
    },
    curve: {
      stroke: ["#22d3ee", "#e879f9"],
      glow: "rgba(232,121,249,0.95)",
      fillTop: "rgba(34,211,238,0.26)",
      fillBottom: "rgba(34,211,238,0.02)",
      width: 4.5,
    },
    grid: { line: "rgba(244,114,182,0.13)", label: "rgba(251,207,232,0.75)" },
    layers: (w, h, dpr) => {
      const sunR = h * 0.24;
      return {
        sun: makeLayer(sunR * 2, sunR * 2, dpr, (g, W, H) => {
          g.fillStyle = vGradient(g, 0, H, [
            [0, "#ffe66d"],
            [0.55, "#ff8a5b"],
            [1, "#ff2975"],
          ]);
          g.beginPath();
          g.arc(W / 2, H / 2, W / 2, 0, TAU);
          g.fill();
          g.globalCompositeOperation = "destination-out";
          for (let i = 0; i < 8; i += 1) {
            const y = H * 0.5 + i * H * 0.065;
            g.fillRect(0, y, W, 2 + i * 1.3);
          }
        }),
        hills: ridgeLayer(Math.max(w, 700) * 1.3, h * 0.16, dpr, {
          seed: 61,
          top: "#2a0a4a",
          bottom: "#14062b",
          rough: 0.35,
          base: 0.7,
          stroke: "rgba(255,41,117,0.75)",
        }),
        stars: starsLayer(w, h * 0.6, dpr, { count: Math.round((w * h) / 5000), seed: 62, min: 0.3, max: 1.1, tint: ["#ffffff", "#fbcfe8", "#a5f3fc"] }),
      };
    },
    home: (e) => ({ x: e.plot.l + e.size * 0.55, y: e.plot.b - e.size * 0.45, angle: 0 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, t } = e;
      const horizon = h * 0.62;
      ctx.fillStyle = vGradient(ctx, 0, horizon, [
        [0, "#0b0120"],
        [0.6, "#261447"],
        [1, "#5a1a63"],
      ]);
      ctx.fillRect(0, 0, w, horizon);
      tile(ctx, L.stars, w, travel * 0.03, 0);
      const sun = L.sun;
      glow(ctx, "rgba(255,41,117,0.35)", w / 2, horizon - sun.cssHeight * 0.18, sun.cssWidth * 1.3);
      ctx.drawImage(sun, w / 2 - sun.cssWidth / 2, horizon - sun.cssHeight * 0.68, sun.cssWidth, sun.cssHeight);
      tile(ctx, L.hills, w, travel * 0.12, horizon - L.hills.cssHeight + 2);
      // Grid floor.
      ctx.fillStyle = vGradient(ctx, horizon, h, [
        [0, "#1a0633"],
        [1, "#05010d"],
      ]);
      ctx.fillRect(0, horizon, w, h - horizon);
      ctx.save();
      ctx.strokeStyle = "rgba(255,43,214,0.6)";
      ctx.shadowColor = "rgba(255,43,214,0.9)";
      ctx.shadowBlur = 8;
      ctx.lineWidth = 1.2;
      const spacing = w / 9;
      const offset = (travel * 1.1) % spacing;
      ctx.beginPath();
      for (let i = -14; i <= 14; i += 1) {
        const xb = w / 2 + i * spacing - offset;
        ctx.moveTo(w / 2 + (xb - w / 2) * 0.06, horizon);
        ctx.lineTo(w / 2 + (xb - w / 2) * 1.6, h);
      }
      for (let z = 1; z <= 9; z += 1) {
        const y = horizon + (h - horizon) * (1 - 1 / (1 + z * z * 0.09));
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = `rgba(103,232,249,${0.55 + 0.25 * Math.sin(t * 3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      ctx.lineTo(w, horizon);
      ctx.stroke();
    },
    craft: drawGem,
    exhaust(r, e, c) {
      const s = e.size / 100;
      r.emit({ x: c.x, y: c.y, color: "rgba(34,211,238,0.45)", size: 30 * s, grow: -60 * s, life: 0.35, wind: 1 });
      for (let i = 0; i < 2; i += 1) {
        const a = Math.random() * TAU;
        r.emit({
          x: c.x + Math.cos(a) * 14 * s,
          y: c.y + Math.sin(a) * 14 * s,
          vx: Math.cos(a) * 40 - 60,
          vy: Math.sin(a) * 40,
          color: ["#67e8f9", "#f0abfc", "#fde68a"][Math.floor(Math.random() * 3)],
          size: (3 + Math.random() * 4) * s,
          life: 0.6 + Math.random() * 0.4,
          drag: 1,
        });
      }
    },
    foreground: vignette,
  };
}

function sunburstScene() {
  return {
    sizeRatio: 0.24,
    crash: "flyaway",
    puffColors: ["rgba(255,255,255,0.6)", "rgba(253,164,175,0.55)"],
    curve: { stroke: ["#fda4af", "#e11d48"], glow: "rgba(244,63,94,0.9)", fillTop: "rgba(225,29,72,0.34)", fillBottom: "rgba(225,29,72,0.02)", width: 4 },
    grid: { line: "rgba(254,205,211,0.1)", label: "rgba(254,205,211,0.72)" },
    layers: (w, h, dpr) => ({
      clouds: makeLayer(Math.max(w, 700) * 1.5, h * 0.7, dpr, (g, W, H) => {
        const r = seeded(71);
        for (let i = 0; i < 8; i += 1) {
          const width = 60 + r() * 100;
          cloud(g, r() * (W - width) + width / 2, H * (0.12 + r() * 0.75), width, (a) => `rgba(255,228,230,${(0.16 * a).toFixed(3)})`);
        }
      }),
      stars: starsLayer(w, h, dpr, { count: Math.round((w * h) / 6000), seed: 72, min: 0.3, max: 1, alpha: 0.7, tint: ["#ffffff", "#fecdd3"] }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.62, y: e.plot.b - e.size * 0.22, angle: -0.04 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, t, plot } = e;
      const base = ctx.createRadialGradient(plot.l, plot.b, 0, plot.l, plot.b, Math.max(w, h) * 1.1);
      base.addColorStop(0, "#5c1035");
      base.addColorStop(0.45, "#250a26");
      base.addColorStop(1, "#0b0410");
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      // Turning sun rays from the take-off corner.
      ctx.save();
      ctx.translate(plot.l, plot.b);
      ctx.rotate(t * 0.06);
      ctx.fillStyle = "rgba(255,255,255,0.035)";
      const reach = Math.hypot(w, h) * 1.2;
      for (let i = 0; i < 24; i += 2) {
        const a0 = (i * TAU) / 24;
        const a1 = ((i + 1) * TAU) / 24;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a0) * reach, Math.sin(a0) * reach);
        ctx.lineTo(Math.cos(a1) * reach, Math.sin(a1) * reach);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      tile(ctx, L.stars, w, travel * 0.04, 0);
      tile(ctx, L.clouds, w, travel * 0.12 + t * 3, h * 0.05);
      glow(ctx, "rgba(244,63,94,0.18)", plot.l, plot.b, w * 0.4);
    },
    craft: drawRacer,
    exhaust(r, e, c) {
      const s = e.size / 100;
      const { back } = tail(c, 0);
      for (const side of [-1, 1]) {
        if (Math.random() < 0.6) {
          const tipX = c.x + Math.cos(c.angle) * -10 * s - Math.sin(c.angle) * side * 22 * s;
          const tipY = c.y + Math.sin(c.angle) * -10 * s + Math.cos(c.angle) * side * 22 * s;
          r.emit({
            x: tipX,
            y: tipY,
            vx: Math.cos(back) * 90,
            vy: Math.sin(back) * 90,
            color: "rgba(255,255,255,0.22)",
            size: 2.5 * s,
            grow: 14 * s,
            life: 0.9,
            drag: 0.6,
            wind: 0.5,
            blend: "source-over",
          });
        }
      }
    },
    foreground: vignette,
  };
}

// ---- Rider: a neon motorbike on a synthwave highway --------------------------

function wheel(ctx, e, x, y, r, rim) {
  ctx.fillStyle = "#0b0b12";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#27272a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r - 2.5, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, TAU);
  ctx.stroke();
  const spin = e.travel * 0.09;
  ctx.lineWidth = 1.1;
  for (let k = 0; k < 6; k += 1) {
    const a = spin + (k * TAU) / 6;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 2.5, y + Math.sin(a) * 2.5);
    ctx.lineTo(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62);
    ctx.stroke();
  }
  ctx.fillStyle = "#e4e4e7";
  ctx.beginPath();
  ctx.arc(x, y, 2.8, 0, TAU);
  ctx.fill();
  glow(ctx, rim.replace(")", ",0.35)").replace("rgb", "rgba"), x, y, r * 0.9);
}

function drawBike(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  // Headlight beam.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const beam = ctx.createLinearGradient(40, 0, 130, 0);
  beam.addColorStop(0, "rgba(254,249,195,0.55)");
  beam.addColorStop(1, "rgba(254,249,195,0)");
  ctx.fillStyle = beam;
  poly(ctx, [
    [40, -8],
    [130, -26],
    [130, 18],
    [40, -2],
  ]);
  ctx.fill();
  ctx.restore();
  wheel(ctx, e, -31, 15, 16, "rgb(34,211,238)");
  wheel(ctx, e, 33, 15, 16, "rgb(244,114,182)");
  // Swingarm and fork.
  ctx.strokeStyle = "#a1a1aa";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-31, 15);
  ctx.lineTo(-6, 8);
  ctx.moveTo(33, 15);
  ctx.lineTo(22, -12);
  ctx.stroke();
  // Exhaust pipe.
  ctx.fillStyle = vGradient(ctx, 4, 12, [
    [0, "#e4e4e7"],
    [1, "#52525b"],
  ]);
  roundRect(ctx, -44, 5, 30, 7, 3.5);
  ctx.fill();
  // Body: tank, seat, tail and fairing.
  const body = ctx.createLinearGradient(-40, -20, 40, 10);
  body.addColorStop(0, "#7c3aed");
  body.addColorStop(0.5, "#db2777");
  body.addColorStop(1, "#f97316");
  ctx.fillStyle = body;
  poly(ctx, [
    [-44, -8],
    [-26, -12],
    [-4, -12],
    [8, -20],
    [26, -18],
    [38, -6],
    [30, 6],
    [10, 9],
    [-12, 8],
    [-26, 2],
  ]);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-40, -8);
  ctx.lineTo(-4, -10);
  ctx.lineTo(8, -17);
  ctx.lineTo(25, -16);
  ctx.stroke();
  // Seat.
  ctx.fillStyle = "#18181b";
  roundRect(ctx, -30, -16, 26, 6, 3);
  ctx.fill();
  // Engine block.
  ctx.fillStyle = "#3f3f46";
  roundRect(ctx, -10, -2, 20, 12, 3);
  ctx.fill();
  ctx.fillStyle = "#71717a";
  for (let i = 0; i < 3; i += 1) ctx.fillRect(-7 + i * 6, 0, 3, 8);
  // Rider: leg, torso leaning in, arm to the bars, helmet with a visor.
  ctx.lineCap = "round";
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-16, -14);
  ctx.lineTo(-2, -2);
  ctx.lineTo(-8, 8);
  ctx.stroke();
  const suit = vGradient(ctx, -40, -10, [
    [0, "#1e293b"],
    [1, "#0f172a"],
  ]);
  ctx.fillStyle = suit;
  poly(ctx, [
    [-25, -12],
    [-9, -16],
    [11, -32],
    [2, -43],
    [-17, -31],
  ]);
  ctx.fill();
  ctx.strokeStyle = "#22d3ee";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-19, -16);
  ctx.lineTo(2, -37);
  ctx.stroke();
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(2, -34);
  ctx.lineTo(16, -26);
  ctx.lineTo(23, -19);
  ctx.stroke();
  const helmet = ctx.createRadialGradient(7, -47, 1, 9, -43, 11);
  helmet.addColorStop(0, "#fdf4ff");
  helmet.addColorStop(0.4, "#e879f9");
  helmet.addColorStop(1, "#86198f");
  ctx.fillStyle = helmet;
  ctx.beginPath();
  ctx.arc(9, -43, 10, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(14,165,233,0.95)";
  ctx.beginPath();
  ctx.ellipse(14, -43, 5, 3.6, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.ellipse(13, -45, 2.4, 1, 0.2, 0, TAU);
  ctx.fill();
  // Lights.
  glow(ctx, "rgba(254,249,195,0.95)", 38, -6, 9);
  glow(ctx, "rgba(239,68,68,0.9)", -44, -7, 6 + (engineOn(e) ? Math.sin(e.t * 20) : 0));
  ctx.restore();
}

function riderScene() {
  return {
    sizeRatio: 0.26,
    maxTilt: 0.42,
    anchor: 0.18,
    crash: "explode",
    flashColor: "#fbcfe8",
    explosion: { fire: ["#ffffff", "#f0abfc", "#f472b6", "#a855f7"], sparks: ["#67e8f9", "#f0abfc"], ring: "rgba(244,114,182,0.9)" },
    curve: { stroke: ["#67e8f9", "#f472b6"], glow: "rgba(244,114,182,0.85)", fillTop: "rgba(236,72,153,0.28)", fillBottom: "rgba(34,211,238,0.02)", width: 4 },
    grid: { line: "rgba(244,114,182,0.12)", label: "rgba(251,207,232,0.75)" },
    layers: (w, h, dpr) => ({
      stars: starsLayer(w, h * 0.55, dpr, { count: Math.round((w * h) / 5200), seed: 41, min: 0.3, max: 1.1, alpha: 0.8, tint: ["#ffffff", "#f5d0fe", "#a5f3fc"] }),
      peaksFar: ridgeLayer(Math.max(w, 700) * 1.5, h * 0.24, dpr, { seed: 42, top: "#3b0764", bottom: "#1e0a3c", rough: 0.32, base: 0.6, stroke: "rgba(232,121,249,0.55)" }),
      peaksNear: ridgeLayer(Math.max(w, 700) * 1.7, h * 0.17, dpr, { seed: 43, top: "#1a0533", bottom: "#0c0220", rough: 0.24, base: 0.5, stroke: "rgba(34,211,238,0.6)" }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.62, y: e.plot.b - e.size * 0.2, angle: 0 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, t } = e;
      const horizon = h * 0.62;
      ctx.fillStyle = vGradient(ctx, 0, horizon, [
        [0, "#0b0326"],
        [0.55, "#3b0a5c"],
        [1, "#b4236e"],
      ]);
      ctx.fillRect(0, 0, w, horizon);
      tile(ctx, L.stars, w, travel * 0.02, 0);
      // The striped sun sinking behind the peaks.
      const sr = Math.min(w, h) * 0.24;
      const sx = w * 0.62;
      const sy = horizon - sr * 0.35;
      glow(ctx, "rgba(251,113,133,0.45)", sx, sy, sr * 2.2);
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TAU);
      ctx.clip();
      ctx.fillStyle = vGradient(ctx, sy - sr, sy + sr, [
        [0, "#fde68a"],
        [0.5, "#fb7185"],
        [1, "#c026d3"],
      ]);
      ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
      ctx.fillStyle = "#3b0a5c";
      for (let i = 0; i < 7; i += 1) {
        const y = sy + i * sr * 0.16 - ((t * 6) % (sr * 0.16));
        ctx.fillRect(sx - sr, y, sr * 2, 1.5 + i * 1.3);
      }
      ctx.restore();
      tile(ctx, L.peaksFar, w, travel * 0.08, horizon - L.peaksFar.cssHeight);
      tile(ctx, L.peaksNear, w, travel * 0.2, horizon - L.peaksNear.cssHeight);
      // Road grid in perspective, scrolling toward the viewer.
      ctx.fillStyle = vGradient(ctx, horizon, h, [
        [0, "#14022b"],
        [1, "#05010f"],
      ]);
      ctx.fillRect(0, horizon, w, h - horizon);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(236,72,153,0.55)";
      ctx.lineWidth = 1.2;
      const vx = w * 0.5;
      for (let i = -14; i <= 14; i += 1) {
        ctx.beginPath();
        ctx.moveTo(vx + i * w * 0.02, horizon);
        ctx.lineTo(vx + i * w * 0.16 - ((travel * 0.6) % (w * 0.16)), h);
        ctx.stroke();
      }
      const depth = h - horizon;
      const phase = ((travel * 0.004) % 1 + 1) % 1;
      for (let i = 0; i < 9; i += 1) {
        const k = (i + phase) / 9;
        const y = horizon + depth * k * k;
        ctx.globalAlpha = 0.25 + k * 0.6;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.restore();
      glow(ctx, "rgba(236,72,153,0.25)", w / 2, horizon, w * 0.5);
      ctx.strokeStyle = "rgba(103,232,249,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      ctx.lineTo(w, horizon);
      ctx.stroke();
      // Wind streaks once the bike is flying.
      const fast = clamp((e.speed - 160) / 220, 0, 0.7);
      if (fast > 0) {
        ctx.strokeStyle = `rgba(165,243,252,${fast * 0.55})`;
        ctx.lineWidth = 1;
        for (let i = 0; i < 12; i += 1) {
          const y = ((i * 61) % (h * 0.85)) + 8;
          const x = w - ((travel * (2.2 + (i % 3)) + i * 151) % (w + 200));
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 50 + (i % 4) * 22, y);
          ctx.stroke();
        }
      }
    },
    craft: drawBike,
    exhaust(r, e, c) {
      const s = e.size / 100;
      const { x, y, back } = tail(c, 44 * s);
      for (let i = 0; i < 2; i += 1) {
        const v = 90 + Math.random() * 120;
        r.emit({
          x,
          y: y + 6 * s,
          vx: Math.cos(back) * v,
          vy: Math.sin(back) * v + (Math.random() - 0.5) * 30,
          color: Math.random() < 0.5 ? "#f472b6" : "#67e8f9",
          size: (4 + Math.random() * 5) * s,
          grow: -5 * s,
          life: 0.3 + Math.random() * 0.2,
          drag: 1,
        });
      }
      if (Math.random() < 0.6) {
        r.emit({
          x,
          y: y + 8 * s,
          vx: Math.cos(back) * 40,
          vy: Math.sin(back) * 40,
          color: "rgba(216,180,254,0.18)",
          size: 5 * s,
          grow: 30 * s,
          life: 1,
          drag: 0.8,
          wind: 0.5,
          blend: "source-over",
        });
      }
    },
    foreground: vignette,
  };
}

// ---- Cricket X: a lofted shot sailing over a floodlit ground -----------------

function drawCricketBall(ctx, e, s) {
  const R = 22;
  ctx.save();
  ctx.scale(s, s);
  glow(ctx, "rgba(254,202,202,0.3)", 0, 0, R * 1.9);
  const leather = ctx.createRadialGradient(-7, -8, 2, 0, 0, R);
  leather.addColorStop(0, "#fca5a5");
  leather.addColorStop(0.35, "#dc2626");
  leather.addColorStop(1, "#5f0f0f");
  ctx.fillStyle = leather;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fill();
  // The seam, turning as the ball spins.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.clip();
  const turn = Math.sin(e.travel * 0.06) * R * 0.75;
  ctx.strokeStyle = "rgba(255,247,237,0.95)";
  ctx.lineWidth = 1.4;
  for (const off of [-2.6, 2.6]) {
    ctx.beginPath();
    ctx.ellipse(off, 0, Math.abs(turn) + 1, R + 2, 0, -Math.PI / 2, Math.PI / 2, turn < 0);
    ctx.stroke();
  }
  ctx.setLineDash([1.5, 2.6]);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.beginPath();
  ctx.ellipse(0, 0, Math.abs(turn) + 1, R + 2, 0, -Math.PI / 2, Math.PI / 2, turn < 0);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.beginPath();
  ctx.ellipse(-8, -9, 6, 3, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function cricketScene() {
  return {
    sizeRatio: 0.2,
    anchor: 0,
    fixedAngle: 0,
    crash: "flyaway",
    puffColors: ["rgba(255,255,255,0.75)", "rgba(254,215,170,0.6)"],
    curve: { stroke: ["#fff7ed", "#fdba74"], glow: "rgba(251,146,60,0.8)", fillTop: "rgba(251,146,60,0.24)", fillBottom: "rgba(251,146,60,0.02)", width: 3.5, dash: [10, 7] },
    grid: { line: "rgba(255,255,255,0.1)", label: "rgba(255,237,213,0.8)" },
    layers: (w, h, dpr) => {
      const standsH = h * 0.3;
      return {
        stands: makeLayer(Math.max(w, 700) * 1.3, standsH, dpr, (g, W, H) => {
          const r = seeded(51);
          g.fillStyle = vGradient(g, 0, H, [
            [0, "#1f2937"],
            [1, "#334155"],
          ]);
          g.fillRect(0, H * 0.18, W, H * 0.82);
          // A curved roof line with pylons.
          g.fillStyle = "#e2e8f0";
          for (let x = 0; x < W; x += 4) g.fillRect(x, H * 0.12 + Math.sin(x / 90) * 4, 4, 3);
          const crowd = ["#1d4ed8", "#facc15", "#f8fafc", "#16a34a", "#f97316", "#38bdf8", "#e11d48"];
          for (let row = 0; row < 14; row += 1) {
            const y = H * 0.22 + row * (H * 0.055);
            for (let x = 2; x < W; x += 3.2) {
              if (r() < 0.88) {
                g.globalAlpha = 0.45 + r() * 0.45;
                g.fillStyle = crowd[Math.floor(r() * crowd.length)];
                g.fillRect(x + r() * 1.2, y + r() * 1.5, 2, 2.4);
              }
            }
            g.globalAlpha = 1;
          }
          // Sightscreen.
          g.fillStyle = "rgba(226,232,240,0.7)";
          g.fillRect(W * 0.71, H * 0.42, W * 0.035, H * 0.58);
        }),
        boards: makeLayer(Math.max(w, 700) * 1.2, Math.max(12, h * 0.045), dpr, (g, W, H) => {
          const colors = ["#0369a1", "#b91c1c", "#15803d", "#7e22ce", "#c2410c"];
          const seg = 130;
          for (let i = 0; i * seg < W; i += 1) {
            g.fillStyle = colors[i % colors.length];
            g.fillRect(i * seg, 0, seg - 2, H);
            g.fillStyle = "rgba(255,255,255,0.95)";
            g.font = `900 ${Math.round(H * 0.62)}px Outfit, Inter, sans-serif`;
            g.textBaseline = "middle";
            g.fillText(i % 2 ? `SIX ★ ${brandWord()}` : brandWord(), i * seg + 12, H / 2 + 1);
          }
        }),
      };
    },
    home: (e) => ({ x: e.plot.l + e.size * 0.6, y: e.plot.b - e.size * 0.3, angle: 0 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, t } = e;
      const horizon = h * 0.6;
      // Dusk sky.
      ctx.fillStyle = vGradient(ctx, 0, horizon, [
        [0, "#0f1d3d"],
        [0.55, "#3d3f7a"],
        [1, "#f59e0b"],
      ]);
      ctx.fillRect(0, 0, w, horizon);
      glow(ctx, "rgba(253,186,116,0.35)", w * 0.3, horizon, w * 0.5);
      // Floodlight towers with their lamp grids.
      for (const lx of [w * 0.08, w * 0.92]) {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(lx - 2, h * 0.08, 4, horizon - h * 0.08);
        ctx.save();
        ctx.translate(lx, h * 0.07);
        ctx.rotate(lx < w / 2 ? 0.18 : -0.18);
        ctx.fillStyle = "#334155";
        ctx.fillRect(-22, -10, 44, 22);
        ctx.fillStyle = "#fefce8";
        for (let i = 0; i < 5; i += 1) for (let j = 0; j < 3; j += 1) ctx.fillRect(-20 + i * 8.4, -8 + j * 7, 6, 5);
        ctx.restore();
        glow(ctx, "rgba(254,252,232,0.85)", lx, h * 0.07, 40);
      }
      tile(ctx, L.stands, w, travel * 0.1, horizon - L.stands.cssHeight - L.boards.cssHeight + 2);
      tile(ctx, L.boards, w, travel * 0.45, horizon - L.boards.cssHeight);
      // Outfield with mowing rings around the square.
      ctx.fillStyle = vGradient(ctx, horizon, h, [
        [0, "#166534"],
        [1, "#22a24a"],
      ]);
      ctx.fillRect(0, horizon, w, h - horizon);
      const cx = w * 0.5 - ((travel * 0.7) % (w * 2.4)) + w * 1.2;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizon, w, h - horizon);
      ctx.clip();
      for (let i = 9; i >= 1; i -= 1) {
        ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)";
        ctx.beginPath();
        ctx.ellipse(cx, h * 0.9, w * 0.12 * i, (h - horizon) * 0.16 * i, 0, 0, TAU);
        ctx.fill();
      }
      // The pitch strip and creases.
      ctx.fillStyle = "#d6c08a";
      poly(ctx, [
        [cx - w * 0.03, horizon + (h - horizon) * 0.35],
        [cx + w * 0.03, horizon + (h - horizon) * 0.35],
        [cx + w * 0.07, h],
        [cx - w * 0.07, h],
      ]);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.8)";
      ctx.lineWidth = 1.5;
      const crease = horizon + (h - horizon) * 0.45;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.05, crease);
      ctx.lineTo(cx + w * 0.05, crease);
      ctx.stroke();
      // Stumps.
      ctx.fillStyle = "#fef3c7";
      for (let k = -1; k <= 1; k += 1) ctx.fillRect(cx + k * 4 - 1, crease - 16, 2.2, 16);
      ctx.restore();
      // The boundary rope.
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, horizon + 6);
      ctx.lineTo(w, horizon + 6);
      ctx.stroke();
      // Crowd flashes.
      for (let i = 0; i < 3; i += 1) {
        if (Math.random() < 0.3) glow(ctx, "rgba(255,255,255,0.9)", Math.random() * w, horizon - Math.random() * h * 0.2, 3 + Math.random() * 3);
      }
      glow(ctx, `rgba(255,237,213,${0.05 + 0.03 * Math.sin(t)})`, w / 2, horizon, w * 0.5);
    },
    craft: drawCricketBall,
    exhaust(r, e, c) {
      const s = e.size / 100;
      r.emit({ x: c.x, y: c.y, color: "rgba(254,226,226,0.14)", size: 18 * s, grow: -55 * s, life: 0.25, wind: 1.1, blend: "source-over" });
      if (Math.random() < 0.35) {
        r.emit({ x: c.x, y: c.y, vx: -80, vy: (Math.random() - 0.5) * 30, color: "rgba(255,237,213,0.7)", size: 2, life: 0.45, shape: "streak" });
      }
    },
    foreground: vignette,
  };
}

// ---- Balloon X: a glossy balloon swelling as it climbs, until it pops --------

const balloonScale = (m) => 1 + clamp(Math.log(Math.max(1, m)) / Math.log(30), 0, 1) * 0.75;

function drawBalloon(ctx, e, s) {
  const grow = e.phase === "flying" ? balloonScale(e.m) : 1;
  const R = 26 * grow;
  const wobble = Math.sin(e.t * 2.4) * 0.05;
  ctx.save();
  ctx.scale(s, s);
  ctx.rotate(wobble);
  // String, swaying.
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, R * 1.12);
  for (let i = 1; i <= 8; i += 1) ctx.lineTo(Math.sin(e.t * 3 + i * 0.9) * 3 * (i / 8), R * 1.12 + i * 6);
  ctx.stroke();
  // Knot.
  ctx.fillStyle = "#be123c";
  poly(ctx, [
    [-4, R * 1.16],
    [4, R * 1.16],
    [0, R * 1.02],
  ]);
  ctx.fill();
  // Tension: the skin reddens as it nears popping.
  const strain = clamp((grow - 1) / 0.75, 0, 1);
  glow(ctx, `rgba(244,63,94,${(0.25 + strain * 0.25).toFixed(2)})`, 0, 0, R * 1.9);
  const skin = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.08, 0, 0, R * 1.15);
  skin.addColorStop(0, "#fff1f2");
  skin.addColorStop(0.18, "#fb7185");
  skin.addColorStop(0.65, strain > 0.6 ? "#e11d48" : "#f43f5e");
  skin.addColorStop(1, "#881337");
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(0, R * 1.08);
  ctx.bezierCurveTo(R * 1.25, R * 0.75, R * 1.15, -R * 1.05, 0, -R * 1.05);
  ctx.bezierCurveTo(-R * 1.15, -R * 1.05, -R * 1.25, R * 0.75, 0, R * 1.08);
  ctx.fill();
  // Gloss.
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.ellipse(-R * 0.38, -R * 0.45, R * 0.18, R * 0.32, 0.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.ellipse(R * 0.42, R * 0.25, R * 0.07, R * 0.16, -0.4, 0, TAU);
  ctx.fill();
  // The brand print, stretching with the balloon.
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = `900 ${Math.round(R * 0.42)}px Outfit, Inter, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(brandWord(), 0, R * 0.05);
  ctx.textAlign = "start";
  ctx.restore();
}

function balloonScene() {
  return {
    sizeRatio: 0.2,
    anchor: 0,
    fixedAngle: 0,
    crash: "explode",
    flashColor: "#ffe4e6",
    explosion: { fire: ["#ffffff", "#fda4af", "#f43f5e", "#fde047"], sparks: ["#fde047", "#a5f3fc", "#f0abfc"], ring: "rgba(255,255,255,0.9)" },
    curve: { stroke: ["#ffffff", "#fda4af"], glow: "rgba(244,63,94,0.6)", fillTop: "rgba(255,255,255,0.22)", fillBottom: "rgba(255,255,255,0.02)", width: 3, dash: [3, 7] },
    grid: { line: "rgba(255,255,255,0.16)", label: "rgba(255,255,255,0.85)" },
    layers: (w, h, dpr) => ({
      cloudsFar: makeLayer(Math.max(w, 700) * 1.6, h * 0.6, dpr, (g, W, H) => {
        const r = seeded(61);
        for (let i = 0; i < 9; i += 1) cloud(g, (i + 0.5) * (W / 9) + r() * 30, H * (0.15 + r() * 0.6), 60 + r() * 70, (a) => `rgba(255,255,255,${(a * 0.55).toFixed(2)})`);
      }),
      cloudsNear: makeLayer(Math.max(w, 700) * 1.8, h * 0.5, dpr, (g, W, H) => {
        const r = seeded(62);
        for (let i = 0; i < 6; i += 1) cloud(g, (i + 0.5) * (W / 6) + r() * 40, H * (0.3 + r() * 0.5), 110 + r() * 90, (a) => `rgba(255,255,255,${(a * 0.9).toFixed(2)})`);
      }),
      hillsFar: ridgeLayer(Math.max(w, 700) * 1.5, h * 0.22, dpr, { seed: 63, top: "#7dd3fc", bottom: "#38bdf8", rough: 0.12, base: 0.55 }),
      hillsNear: ridgeLayer(Math.max(w, 700) * 1.7, h * 0.16, dpr, {
        seed: 64,
        top: "#4ade80",
        bottom: "#15803d",
        rough: 0.1,
        base: 0.5,
        decorate: (g, W, H, r) => {
          for (let i = 0; i < 40; i += 1) {
            const x = r() * W;
            const y = H * (0.55 + r() * 0.4);
            g.fillStyle = "#166534";
            g.beginPath();
            g.arc(x, y, 3 + r() * 4, 0, TAU);
            g.fill();
          }
        },
      }),
      friends: makeLayer(Math.max(w, 700) * 2, h * 0.5, dpr, (g, W, H) => {
        const r = seeded(65);
        const hues = ["#facc15", "#38bdf8", "#a78bfa", "#34d399", "#fb923c"];
        for (let i = 0; i < 7; i += 1) {
          const x = (i + 0.5) * (W / 7) + r() * 40;
          const y = H * (0.2 + r() * 0.6);
          const rad = 5 + r() * 5;
          g.globalAlpha = 0.55;
          g.strokeStyle = "rgba(255,255,255,0.6)";
          g.lineWidth = 0.8;
          g.beginPath();
          g.moveTo(x, y + rad);
          g.lineTo(x + 1, y + rad * 3);
          g.stroke();
          g.fillStyle = hues[i % hues.length];
          g.beginPath();
          g.ellipse(x, y, rad * 0.85, rad, 0, 0, TAU);
          g.fill();
          g.globalAlpha = 1;
        }
      }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.55, y: e.plot.b - e.size * 0.42, angle: 0 }),
    background(ctx, e) {
      const { w, h, layers: L, travel } = e;
      // Climbing: the sky deepens from morning blue toward the stratosphere.
      const high = clamp(Math.log(Math.max(1, e.m)) / Math.log(50), 0, 1) * (e.phase === "flying" || e.phase === "crashed" ? 1 : 0);
      ctx.fillStyle = vGradient(ctx, 0, h, [
        [0, high > 0.5 ? "#1e3a8a" : "#38bdf8"],
        [0.6, "#7dd3fc"],
        [1, "#e0f2fe"],
      ]);
      ctx.fillRect(0, 0, w, h);
      if (high > 0) {
        ctx.fillStyle = `rgba(30,27,75,${(high * 0.55).toFixed(2)})`;
        ctx.fillRect(0, 0, w, h);
      }
      glow(ctx, "rgba(255,251,235,0.6)", w * 0.82, h * 0.18, Math.min(w, h) * 0.26);
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(w * 0.82, h * 0.18, Math.min(w, h) * 0.07, 0, TAU);
      ctx.fill();
      const lift = e.phase === "flying" || e.phase === "crashed" ? Math.min(h * 0.6, travel * 0.12) : 0;
      tile(ctx, L.cloudsFar, w, travel * 0.05, h * 0.05 + lift * 0.3);
      tile(ctx, L.friends, w, travel * 0.09, h * 0.08 + lift * 0.5);
      tile(ctx, L.hillsFar, w, travel * 0.12, h - L.hillsFar.cssHeight - h * 0.08 + lift * 0.8);
      tile(ctx, L.hillsNear, w, travel * 0.25, h - L.hillsNear.cssHeight + lift);
      tile(ctx, L.cloudsNear, w, travel * 0.3, h * 0.35 + lift * 0.4);
    },
    craft: drawBalloon,
    exhaust(r, e, c) {
      if (Math.random() < 0.5) {
        const colors = ["#fde047", "#f0abfc", "#a5f3fc", "#ffffff"];
        r.emit({
          x: c.x + (Math.random() - 0.5) * 20,
          y: c.y + e.size * 0.3,
          vx: -30 - Math.random() * 40,
          vy: 30 + Math.random() * 30,
          color: colors[Math.floor(Math.random() * colors.length)],
          size: 2 + Math.random() * 2,
          life: 0.8,
          drag: 0.5,
        });
      }
    },
    foreground(ctx, e) {
      vignette(ctx, e);
    },
  };
}


// ---- Sugar Daddy: a pink supercar racing a neon sunset coast -------------------

function palm(g, x, base, h, lean, color) {
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = Math.max(2, h * 0.045);
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x, base);
  g.quadraticCurveTo(x + lean * 0.4, base - h * 0.55, x + lean, base - h);
  g.stroke();
  const tx = x + lean;
  const ty = base - h;
  for (let k = 0; k < 7; k += 1) {
    const a = -Math.PI / 2 + (k - 3) * 0.5;
    const len = h * (0.36 + (k % 2) * 0.08);
    g.beginPath();
    g.moveTo(tx, ty);
    g.quadraticCurveTo(tx + Math.cos(a) * len * 0.6, ty + Math.sin(a) * len * 0.6 - h * 0.08, tx + Math.cos(a) * len, ty + Math.sin(a) * len + h * 0.12);
    g.lineWidth = Math.max(1.5, h * 0.03);
    g.stroke();
  }
}

// The driver (slicked hair, shades, gold chain) and, beside him, a glamorous
// woman in a pink bikini top and sunglasses, hair streaming in the wind,
// one arm up waving. Drawn in car units (the car is about 110 long).
function drawRiders(ctx, e) {
  const wind = Math.sin(e.t * 9) * 1.2;
  const skin = "#f1c4a0";
  const skinDark = "#d79b74";
  // Seats.
  ctx.fillStyle = "#1f0412";
  roundRect(ctx, -30, -20, 9, 12, 3);
  ctx.fill();
  roundRect(ctx, -6, -20, 9, 12, 3);
  ctx.fill();
  // --- The woman (behind, left seat) ---
  ctx.save();
  // Long hair streaming back.
  const hair = ctx.createLinearGradient(-40, -40, -10, -30);
  hair.addColorStop(0, "#7c2d12");
  hair.addColorStop(1, "#f59e0b");
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.moveTo(-14, -40);
  ctx.quadraticCurveTo(-30, -44 + wind, -44, -36 + wind * 2);
  ctx.quadraticCurveTo(-34, -32, -38, -27 + wind);
  ctx.quadraticCurveTo(-26, -30, -18, -27);
  ctx.closePath();
  ctx.fill();
  // Waving arm.
  ctx.strokeStyle = skin;
  ctx.lineCap = "round";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, -24);
  ctx.quadraticCurveTo(-26, -34, -22 + Math.sin(e.t * 6) * 3, -44);
  ctx.stroke();
  // Torso: shoulders, waist and a curvy bust in a pink bikini top.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(-24, -10);
  ctx.quadraticCurveTo(-26, -20, -22, -26);
  ctx.lineTo(-12, -26);
  ctx.quadraticCurveTo(-8, -20, -10, -10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ec4899";
  ctx.beginPath();
  ctx.ellipse(-19.5, -19.5, 3.6, 3, 0, 0, Math.PI * 2);
  ctx.ellipse(-13.8, -19.5, 3.6, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ec4899";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-20, -22.5);
  ctx.lineTo(-18, -27);
  ctx.moveTo(-13.5, -22.5);
  ctx.lineTo(-15, -27);
  ctx.stroke();
  ctx.strokeStyle = skinDark;
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(-16.7, -21.5);
  ctx.lineTo(-16.6, -18.5);
  ctx.stroke();
  // Head: face, lips, big sunglasses, hair over the top.
  ctx.fillStyle = skin;
  ctx.fillRect(-18, -30, 3, 4);
  ctx.beginPath();
  ctx.ellipse(-16, -34, 4.4, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#111827";
  roundRect(ctx, -19.6, -36, 3.4, 2.2, 1);
  ctx.fill();
  roundRect(ctx, -15.6, -36, 3.4, 2.2, 1);
  ctx.fill();
  ctx.fillStyle = "#e11d48";
  ctx.beginPath();
  ctx.ellipse(-15.6, -31.4, 1.4, 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.ellipse(-16.4, -38, 5, 2.6, -0.1, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // --- The driver (front seat) ---
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.quadraticCurveTo(-2, -20, 2, -25);
  ctx.lineTo(11, -25);
  ctx.quadraticCurveTo(14, -18, 12, -10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(6.5, -24, 2.6, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.fillStyle = "#e0a47a";
  ctx.fillRect(5, -29, 3, 4);
  ctx.beginPath();
  ctx.ellipse(7, -33, 4.2, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1c1917";
  ctx.beginPath();
  ctx.ellipse(6.2, -36.6, 4.6, 2.4, 0.15, Math.PI, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, 5, -35, 6.6, 2, 1);
  ctx.fill();
  // Hands on the wheel.
  ctx.strokeStyle = "#1f2937";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(19, -16, 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#e0a47a";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(10, -18);
  ctx.lineTo(17, -18);
  ctx.stroke();
}

function drawSupercar(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  // Headlight beam.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const beam = ctx.createLinearGradient(46, 0, 150, 0);
  beam.addColorStop(0, "rgba(255,240,250,0.5)");
  beam.addColorStop(1, "rgba(255,240,250,0)");
  ctx.fillStyle = beam;
  poly(ctx, [
    [46, -2],
    [150, -22],
    [150, 20],
    [46, 4],
  ]);
  ctx.fill();
  ctx.restore();
  // Shadow under the car.
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 20, 52, 5, 0, 0, TAU);
  ctx.fill();
  // The driver and his companion, seated low in the open cockpit.
  drawRiders(ctx, e);
  // Body: a low wedge, candy pink to violet with a chrome line.
  const paint = ctx.createLinearGradient(0, -24, 0, 14);
  paint.addColorStop(0, "#ffd1ec");
  paint.addColorStop(0.25, "#ff4fa8");
  paint.addColorStop(0.7, "#c0136f");
  paint.addColorStop(1, "#5b0636");
  ctx.fillStyle = paint;
  poly(ctx, [
    [-52, 6],
    [-50, -6],
    [-40, -12],
    [-30, -12],
    [-26, -9],
    [12, -9],
    [24, -12],
    [40, -12],
    [54, -7],
    [56, 4],
    [48, 10],
    [-46, 10],
  ]);
  ctx.fill();
  // A convertible: the windscreen frame (the riders sit behind the doors).
  ctx.strokeStyle = "rgba(226,232,240,0.9)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(30, -14);
  ctx.lineTo(24, -26);
  ctx.stroke();
  ctx.fillStyle = "rgba(147,197,253,0.25)";
  poly(ctx, [
    [30, -14],
    [24, -26],
    [27, -26],
    [33, -14],
  ]);
  ctx.fill();
  // Chrome waist line and side vent.
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-48, -4);
  ctx.lineTo(50, -6);
  ctx.stroke();
  ctx.fillStyle = "#3b0322";
  poly(ctx, [
    [-22, -2],
    [-6, -3],
    [-10, 4],
    [-24, 4],
  ]);
  ctx.fill();
  // Spoiler.
  ctx.fillStyle = "#2a0218";
  roundRect(ctx, -56, -16, 16, 3, 1.5);
  ctx.fill();
  ctx.fillRect(-50, -14, 2, 6);
  // Wheels with gold rims.
  wheel(ctx, e, -32, 11, 11, "rgb(250,204,21)");
  wheel(ctx, e, 34, 11, 11, "rgb(250,204,21)");
  // Lights.
  glow(ctx, "rgba(255,245,250,0.95)", 54, -3, 8);
  glow(ctx, "rgba(244,63,94,0.95)", -52, -2, 6 + (engineOn(e) ? Math.sin(e.t * 18) : 0));
  ctx.restore();
}

function sugarScene() {
  const bills = [];
  return {
    sizeRatio: 0.33,
    maxTilt: 0.28,
    anchor: 0.2,
    crash: "explode",
    flashColor: "#fbcfe8",
    explosion: { fire: ["#ffffff", "#fde68a", "#f9a8d4", "#ec4899"], sparks: ["#fde047", "#f0abfc", "#86efac"], ring: "rgba(250,204,21,0.9)" },
    curve: { stroke: ["#fde047", "#f472b6"], glow: "rgba(244,114,182,0.85)", fillTop: "rgba(244,114,182,0.26)", fillBottom: "rgba(250,204,21,0.02)", width: 4 },
    grid: { line: "rgba(253,224,71,0.1)", label: "rgba(254,240,138,0.75)" },
    layers: (w, h, dpr) => ({
      skyline: skylineLayer(Math.max(w, 700) * 1.4, h * 0.2, dpr, { seed: 77, color: "#3b0a3f", lights: ["#fde047", "#f9a8d4", "#67e8f9"], density: 0.35, minW: 14, maxW: 40, antenna: 0.35 }),
      palmsFar: makeLayer(Math.max(w, 700) * 1.6, h * 0.34, dpr, (g, W, H) => {
        const r = seeded(78);
        for (let x = 20; x < W; x += 70 + r() * 90) palm(g, x, H, H * (0.55 + r() * 0.35), (r() - 0.3) * H * 0.25, "#4a0d3a");
      }),
      palmsNear: makeLayer(Math.max(w, 700) * 2, h * 0.55, dpr, (g, W, H) => {
        const r = seeded(79);
        for (let x = 60; x < W; x += 260 + r() * 220) palm(g, x, H, H * (0.75 + r() * 0.25), (r() - 0.3) * H * 0.3, "#16021a");
      }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.62, y: e.plot.b - e.size * 0.16, angle: 0 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, t } = e;
      const horizon = h * 0.6;
      // Sunset sky.
      ctx.fillStyle = vGradient(ctx, 0, horizon, [
        [0, "#1a0633"],
        [0.4, "#6b1a6e"],
        [0.75, "#ef5f8f"],
        [1, "#ffb36b"],
      ]);
      ctx.fillRect(0, 0, w, horizon);
      // The big sun with its stripes.
      const sr = Math.min(w, h) * 0.22;
      const sx = w * 0.7;
      const sy = horizon - sr * 0.2;
      glow(ctx, "rgba(255,179,107,0.5)", sx, sy, sr * 2.4);
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TAU);
      ctx.clip();
      ctx.fillStyle = vGradient(ctx, sy - sr, sy + sr, [
        [0, "#fff1a8"],
        [0.55, "#ff8fab"],
        [1, "#e0457b"],
      ]);
      ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
      ctx.fillStyle = "#c2306f";
      for (let i = 0; i < 6; i += 1) ctx.fillRect(sx - sr, sy + i * sr * 0.17 - ((t * 5) % (sr * 0.17)), sr * 2, 1.5 + i * 1.4);
      ctx.restore();
      tile(ctx, L.skyline, w, travel * 0.06, horizon - L.skyline.cssHeight);
      tile(ctx, L.palmsFar, w, travel * 0.16, horizon - L.palmsFar.cssHeight + 4);
      // Sea with the sun's shimmer.
      const sea = h * 0.72;
      ctx.fillStyle = vGradient(ctx, horizon, sea, [
        [0, "#7a2c74"],
        [1, "#2a0b3f"],
      ]);
      ctx.fillRect(0, horizon, w, sea - horizon);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 9; i += 1) {
        const y = horizon + 4 + i * ((sea - horizon) / 9);
        const half = sr * (0.9 - i * 0.07) * (0.8 + Math.sin(t * 2 + i) * 0.2);
        ctx.fillStyle = `rgba(255,190,140,${0.35 - i * 0.03})`;
        ctx.fillRect(sx - half, y, half * 2, 1.6);
      }
      ctx.restore();
      // The coast road: asphalt, glowing kerbs and dashes rushing past.
      ctx.fillStyle = vGradient(ctx, sea, h, [
        [0, "#1b0c22"],
        [1, "#07020b"],
      ]);
      ctx.fillRect(0, sea, w, h - sea);
      ctx.fillStyle = "#f472b6";
      ctx.fillRect(0, sea, w, 2);
      glow(ctx, "rgba(244,114,182,0.25)", w / 2, sea, w * 0.6);
      const lane = sea + (h - sea) * 0.55;
      ctx.fillStyle = "rgba(253,224,71,0.85)";
      const dash = 46;
      for (let x = -((travel * 1.4) % (dash * 2)); x < w; x += dash * 2) ctx.fillRect(x, lane, dash, 3);
      tile(ctx, L.palmsNear, w, travel * 0.9, h - L.palmsNear.cssHeight + 6);
      // Speed streaks once it is moving fast.
      const fast = clamp((e.speed - 140) / 240, 0, 0.75);
      if (fast > 0) {
        ctx.strokeStyle = `rgba(255,228,240,${fast * 0.5})`;
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 14; i += 1) {
          const y = ((i * 67) % (h * 0.9)) + 6;
          const x = w - ((travel * (2.4 + (i % 3)) + i * 137) % (w + 220));
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 60 + (i % 4) * 26, y);
          ctx.stroke();
        }
      }
    },
    craft: drawSupercar,
    exhaust(r, e, c) {
      const s = e.size / 100;
      const { x, y, back } = tail(c, 50 * s);
      for (let i = 0; i < 2; i += 1) {
        const v = 80 + Math.random() * 110;
        r.emit({
          x,
          y: y + 4 * s,
          vx: Math.cos(back) * v,
          vy: Math.sin(back) * v + (Math.random() - 0.5) * 40,
          color: ["#fde047", "#f9a8d4", "#ffffff"][Math.floor(Math.random() * 3)],
          size: (2.5 + Math.random() * 3.5) * s,
          grow: -3 * s,
          life: 0.35 + Math.random() * 0.25,
          drag: 1,
        });
      }
      if (Math.random() < 0.5) {
        r.emit({ x, y: y + 6 * s, vx: Math.cos(back) * 40, vy: Math.sin(back) * 40 - 10, color: "rgba(249,168,212,0.2)", size: 5 * s, grow: 28 * s, life: 1, drag: 0.8, wind: 0.5, blend: "source-over" });
      }
      // Banknotes thrown out of the car as the multiplier climbs.
      if (e.phase === "flying" && Math.random() < Math.min(0.45, 0.06 + (e.m - 1) * 0.04) && bills.length < 40) {
        bills.push({ x: c.x - 10 * s, y: c.y - 20 * s, vx: -60 - Math.random() * 120, vy: -60 - Math.random() * 80, a: Math.random() * TAU, va: (Math.random() - 0.5) * 9, flip: Math.random() * TAU, life: 2.2, s });
      }
    },
    foreground(ctx, e) {
      const dt = Math.min(0.05, e.dt);
      for (let i = bills.length - 1; i >= 0; i -= 1) {
        const b = bills[i];
        b.vy += 140 * dt;
        b.vx *= 1 - dt * 0.6;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.a += b.va * dt;
        b.flip += dt * 8;
        b.life -= dt;
        if (b.life <= 0 || b.y > e.h + 30) {
          bills.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, b.life);
        ctx.translate(b.x, b.y);
        ctx.rotate(b.a);
        ctx.scale(1, Math.cos(b.flip));
        const bw = 22 * b.s;
        const bh = 11 * b.s;
        ctx.fillStyle = "#22c55e";
        roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 2 * b.s);
        ctx.fill();
        ctx.strokeStyle = "#bbf7d0";
        ctx.lineWidth = 1;
        ctx.strokeRect(-bw / 2 + 2 * b.s, -bh / 2 + 2 * b.s, bw - 4 * b.s, bh - 4 * b.s);
        ctx.fillStyle = "#14532d";
        ctx.font = `900 ${8 * b.s}px Outfit, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("$", 0, 0.5);
        ctx.restore();
      }
      if (e.phase !== "flying" && e.phase !== "crashed") bills.length = 0;
      vignette(ctx, e);
    },
  };
}

const SCENES = { space: aviatorX2Scene, planecrash: planeCrashScene, jet: jetScene, ball: footballScene, biplane: biplaneScene, rocket: rocketScene, curve: neonScene, plane: sunburstScene, bike: riderScene, cricket: cricketScene, balloon: balloonScene, sugar: sugarScene, crime: crimeScene, astro: astronautScene, train: trainScene, tropic: tropicanaScene, airjet: airjetScene, aero: aeroScene, queen: rocketQueenScene, chart: marketScene };

export const createScene = (stage) => (SCENES[stage] ?? jetScene)();
