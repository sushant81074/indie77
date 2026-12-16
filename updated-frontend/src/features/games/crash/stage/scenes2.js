// More crash scenes (original artwork drawn in code): Crime Empire,
// Astronaut, Train Rush, Tropicana, Air Jet and Aero. Same contract as
// scenes.js: a scrolling backdrop, the craft (nose +x, about 100 units long,
// centred on 0,0), its exhaust and its crash.
import { TAU, clamp, glowSprite, lerp, makeLayer, seeded, tile } from "./engine";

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
const tail = (craft, distance) => ({ x: craft.x - Math.cos(craft.angle) * distance, y: craft.y - Math.sin(craft.angle) * distance, back: craft.angle + Math.PI });
const engineOn = (e) => e.phase === "flying" || e.phase === "crashed";
const flying = (e) => e.phase === "flying";

function flame(ctx, e, x, y, length, half, stops, angle = Math.PI) {
  const L = length * (1 + Math.sin(e.t * 47) * 0.12 + Math.sin(e.t * 29) * 0.08);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle - Math.PI);
  ctx.globalCompositeOperation = "lighter";
  const g = ctx.createLinearGradient(0, 0, -L, 0);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(1, -half);
  ctx.quadraticCurveTo(-L * 0.55, -half * 0.9, -L, 0);
  ctx.quadraticCurveTo(-L * 0.55, half * 0.9, 1, half);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function cloud(g, x, y, width, color) {
  const puffs = [
    [0, 0, 0.32],
    [0.28, -0.16, 0.36],
    [0.58, -0.05, 0.3],
    [0.82, 0.06, 0.22],
    [-0.22, 0.08, 0.22],
  ];
  g.fillStyle = color;
  for (const [dx, dy, r] of puffs) {
    g.beginPath();
    g.arc(x + dx * width, y + dy * width, r * width, 0, TAU);
    g.fill();
  }
  g.fillRect(x - 0.22 * width, y + 0.02 * width, 1.04 * width, 0.2 * width);
}
const cloudLayer = (w, h, dpr, { seed, count, color, min, max }) =>
  makeLayer(Math.max(w, 700) * 1.6, h, dpr, (g, W, H) => {
    const r = seeded(seed);
    for (let i = 0; i < count; i += 1) cloud(g, r() * W, H * (0.15 + r() * 0.7), min + r() * (max - min), color);
  });
const starsLayer = (w, h, dpr, { seed, count, min, max, tint = ["#ffffff", "#dbeafe", "#fef3c7"] }) =>
  makeLayer(w, h, dpr, (g, W, H) => {
    const r = seeded(seed);
    for (let i = 0; i < count; i += 1) {
      g.fillStyle = tint[i % tint.length];
      g.globalAlpha = 0.4 + r() * 0.6;
      g.beginPath();
      g.arc(r() * W, r() * H, min + r() * (max - min), 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  });
const ridgeLayer = (w, h, dpr, { seed, colorTop, colorBottom, base, rough, snow }) =>
  makeLayer(Math.max(w, 700) * 1.5, h, dpr, (g, W, H) => {
    const r = seeded(seed);
    const pts = [];
    let y = H * base;
    for (let x = 0; x <= W; x += W / 18) {
      y = clamp(y + (r() - 0.5) * H * rough * 2, H * 0.08, H * 0.85);
      pts.push([x, y]);
    }
    pts[pts.length - 1][1] = pts[0][1];
    g.fillStyle = vGradient(g, 0, H, [
      [0, colorTop],
      [1, colorBottom],
    ]);
    g.beginPath();
    g.moveTo(0, H);
    pts.forEach(([x, py]) => g.lineTo(x, py));
    g.lineTo(W, H);
    g.closePath();
    g.fill();
    if (snow) {
      g.fillStyle = snow;
      pts.forEach(([x, py], i) => {
        if (i === 0 || i === pts.length - 1) return;
        const [px, pyPrev] = pts[i - 1];
        const [nx, pyNext] = pts[i + 1];
        if (py < pyPrev && py < pyNext && py < H * 0.45) {
          poly(g, [
            [x, py],
            [x - (x - px) * 0.3, py + (pyPrev - py) * 0.3],
            [x + (nx - x) * 0.3, py + (pyNext - py) * 0.3],
          ]);
          g.fill();
        }
      });
    }
  });
const skylineLayer = (w, h, dpr, { seed, color, lights, density }) =>
  makeLayer(Math.max(w, 700) * 1.4, h, dpr, (g, W, H) => {
    const r = seeded(seed);
    for (let x = 0; x < W; ) {
      const bw = 18 + r() * 46;
      const bh = H * (0.3 + r() * 0.7);
      g.fillStyle = color;
      g.fillRect(x, H - bh, bw - 2, bh);
      if (r() < 0.3) g.fillRect(x + bw / 2 - 1, H - bh - 10, 2, 10);
      for (let wy = H - bh + 6; wy < H - 4; wy += 7)
        for (let wx = x + 4; wx < x + bw - 6; wx += 6) {
          if (r() < density) {
            g.fillStyle = lights[Math.floor(r() * lights.length)];
            g.fillRect(wx, wy, 2.5, 3);
          }
        }
      x += bw;
    }
  });

// A banknote drawn at (0, 0).
function note(ctx, s, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#22c55e";
  roundRect(ctx, -11 * s, -5.5 * s, 22 * s, 11 * s, 2 * s);
  ctx.fill();
  ctx.strokeStyle = "#bbf7d0";
  ctx.lineWidth = 1;
  ctx.strokeRect(-9 * s, -3.5 * s, 18 * s, 7 * s);
  ctx.fillStyle = "#14532d";
  ctx.font = `900 ${8 * s}px Outfit, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("$", 0, 0.5);
  ctx.globalAlpha = 1;
}

// Loose things falling or flying off the craft (banknotes, drops, sparks).
function debris() {
  const list = [];
  return {
    add: (p) => list.length < 60 && list.push(p),
    step(ctx, e, draw) {
      const dt = Math.min(0.05, e.dt);
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const b = list[i];
        b.vy += (b.g ?? 140) * dt;
        b.vx *= 1 - dt * 0.6;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.a += (b.va ?? 0) * dt;
        b.flip = (b.flip ?? 0) + dt * 8;
        b.life -= dt;
        if (b.life <= 0 || b.y > e.h + 30) {
          list.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.a);
        draw(ctx, b);
        ctx.restore();
      }
      if (e.phase !== "flying" && e.phase !== "crashed") list.length = 0;
    },
  };
}

// ---- Crime Empire: a masked robber on a jetpack, over the city at night ----

function drawRobber(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  // Jetpack on his back with its flame.
  if (engineOn(e))
    flame(ctx, e, -30, -16, 34, 7, [
      [0, "rgba(255,255,255,0.95)"],
      [0.3, "rgba(253,224,71,0.9)"],
      [0.7, "rgba(249,115,22,0.55)"],
      [1, "rgba(239,68,68,0)"],
    ]);
  ctx.fillStyle = "#475569";
  roundRect(ctx, -34, -24, 26, 16, 5);
  ctx.fill();
  ctx.fillStyle = "#94a3b8";
  roundRect(ctx, -32, -22, 22, 4, 2);
  ctx.fill();
  // Legs trailing (black trousers, boots).
  ctx.strokeStyle = "#111827";
  ctx.lineCap = "round";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-14, 2);
  ctx.lineTo(-40, 6 + Math.sin(e.t * 6) * 2);
  ctx.moveTo(-14, 6);
  ctx.lineTo(-38, 14 + Math.cos(e.t * 6) * 2);
  ctx.stroke();
  ctx.fillStyle = "#3f1d06";
  ctx.beginPath();
  ctx.ellipse(-44, 6, 6, 4, 0, 0, TAU);
  ctx.ellipse(-42, 15, 6, 4, 0, 0, TAU);
  ctx.fill();
  // Striped shirt.
  ctx.save();
  roundRect(ctx, -16, -12, 34, 22, 9);
  ctx.clip();
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(-16, -12, 34, 22);
  ctx.fillStyle = "#111827";
  for (let x = -16; x < 18; x += 7) ctx.fillRect(x, -12, 3.5, 22);
  ctx.restore();
  // Arm reaching forward and the money bag hanging from the other hand.
  ctx.strokeStyle = "#f1f5f9";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(12, -6);
  ctx.lineTo(32, -10);
  ctx.stroke();
  ctx.strokeStyle = "#e5e7eb";
  ctx.beginPath();
  ctx.moveTo(4, 6);
  ctx.lineTo(8, 20);
  ctx.stroke();
  const swing = Math.sin(e.t * 4) * 0.15;
  ctx.save();
  ctx.translate(8, 22);
  ctx.rotate(swing);
  const bag = ctx.createRadialGradient(-3, 8, 2, 0, 12, 16);
  bag.addColorStop(0, "#d6b98c");
  bag.addColorStop(1, "#8a6a3c");
  ctx.fillStyle = bag;
  ctx.beginPath();
  ctx.moveTo(-5, 0);
  ctx.quadraticCurveTo(-18, 10, -12, 24);
  ctx.quadraticCurveTo(0, 30, 12, 24);
  ctx.quadraticCurveTo(18, 10, 5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#5b3b14";
  ctx.fillRect(-6, -2, 12, 4);
  ctx.fillStyle = "#14532d";
  ctx.font = "900 14px Outfit, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("$", 0, 15);
  ctx.restore();
  // Head: skin, black beanie and the eye mask.
  ctx.fillStyle = "#f1c27d";
  ctx.beginPath();
  ctx.arc(26, -12, 9, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.arc(26, -14, 9.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  roundRect(ctx, 18, -15, 18, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(30, -12.5, 1.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#b91c1c";
  ctx.beginPath();
  ctx.arc(34, -7, 1.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function crimeScene() {
  const cash = debris();
  return {
    sizeRatio: 0.26,
    maxTilt: 0.7,
    anchor: 0.25,
    crash: "flyaway",
    puffColors: ["rgba(148,163,184,0.6)", "rgba(34,197,94,0.5)"],
    curve: { stroke: ["#ef4444", "#3b82f6"], glow: "rgba(239,68,68,0.75)", fillTop: "rgba(59,130,246,0.22)", fillBottom: "rgba(239,68,68,0.02)", width: 4 },
    grid: { line: "rgba(148,163,184,0.1)", label: "rgba(203,213,225,0.7)" },
    layers: (w, h, dpr) => ({
      stars: starsLayer(w, h * 0.6, dpr, { seed: 91, count: Math.round((w * h) / 9000), min: 0.3, max: 1.1 }),
      far: skylineLayer(w, h * 0.42, dpr, { seed: 92, color: "#1e1b4b", lights: ["#fde68a", "#93c5fd", "#fca5a5"], density: 0.18 }),
      near: skylineLayer(w, h * 0.3, dpr, { seed: 93, color: "#0b0b1e", lights: ["#fbbf24", "#f8fafc"], density: 0.26 }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.6, y: e.plot.b - e.size * 0.3, angle: -0.1 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, t, m } = e;
      ctx.fillStyle = vGradient(ctx, 0, h, [
        [0, "#05060f"],
        [0.6, "#14112e"],
        [1, "#241640"],
      ]);
      ctx.fillRect(0, 0, w, h);
      tile(ctx, L.stars, w, travel * 0.02, 0);
      // Moon.
      glow(ctx, "rgba(226,232,240,0.35)", w * 0.8, h * 0.18, h * 0.16);
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(w * 0.8, h * 0.18, h * 0.06, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#14112e";
      ctx.beginPath();
      ctx.arc(w * 0.8 + h * 0.025, h * 0.17, h * 0.055, 0, TAU);
      ctx.fill();
      // Police searchlights sweeping the sky.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      [
        [0.25, 0.9, 0],
        [0.68, 1.3, 2],
      ].forEach(([bx, speed, phase]) => {
        const a = -Math.PI / 2 + Math.sin(t * speed + phase) * 0.55;
        const ox = w * bx;
        const oy = h;
        const len = h * 1.2;
        const spread = 0.09;
        const g = ctx.createLinearGradient(ox, oy, ox + Math.cos(a) * len, oy + Math.sin(a) * len);
        g.addColorStop(0, "rgba(219,234,254,0.32)");
        g.addColorStop(1, "rgba(219,234,254,0)");
        ctx.fillStyle = g;
        poly(ctx, [
          [ox, oy],
          [ox + Math.cos(a - spread) * len, oy + Math.sin(a - spread) * len],
          [ox + Math.cos(a + spread) * len, oy + Math.sin(a + spread) * len],
        ]);
        ctx.fill();
      });
      ctx.restore();
      tile(ctx, L.far, w, travel * 0.1, h - L.far.cssHeight);
      tile(ctx, L.near, w, travel * 0.3, h - L.near.cssHeight);
      // Sirens at the foot of the screen, brighter the higher it goes.
      if (flying(e)) {
        const k = clamp(0.25 + Math.log(m) * 0.25, 0.25, 0.8);
        const on = Math.sin(t * 9) > 0;
        glow(ctx, `rgba(239,68,68,${on ? k : k * 0.25})`, w * 0.05, h, h * 0.45);
        glow(ctx, `rgba(59,130,246,${on ? k * 0.25 : k})`, w * 0.95, h, h * 0.45);
      }
    },
    craft: drawRobber,
    exhaust(r, e, c) {
      const s = e.size / 100;
      const { x, y, back } = tail(c, 32 * s);
      for (let i = 0; i < 2; i += 1) {
        const v = 90 + Math.random() * 120;
        r.emit({ x, y: y - 16 * s, vx: Math.cos(back) * v, vy: Math.sin(back) * v + 30, color: ["#fde047", "#f97316"][i], size: (5 + Math.random() * 4) * s, grow: -6 * s, life: 0.3, drag: 1.4 });
      }
      if (flying(e) && Math.random() < Math.min(0.35, 0.05 + (e.m - 1) * 0.03))
        cash.add({ x: c.x, y: c.y + 20 * s, vx: -40 - Math.random() * 80, vy: -20 - Math.random() * 60, a: Math.random() * TAU, va: (Math.random() - 0.5) * 8, life: 2, s });
    },
    foreground(ctx, e) {
      cash.step(ctx, e, (g, b) => {
        g.scale(1, Math.cos(b.flip));
        note(g, b.s, Math.min(1, b.life));
      });
      vignette(ctx, e);
    },
  };
}

// ---- Astronaut: a spacewalker with a jetpack, leaving Earth behind ----

function drawAstronaut(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  if (engineOn(e))
    flame(ctx, e, -30, 4, 40, 8, [
      [0, "rgba(255,255,255,0.95)"],
      [0.25, "rgba(125,211,252,0.95)"],
      [0.7, "rgba(59,130,246,0.5)"],
      [1, "rgba(30,64,175,0)"],
    ]);
  // Backpack.
  const pack = ctx.createLinearGradient(0, -14, 0, 18);
  pack.addColorStop(0, "#e2e8f0");
  pack.addColorStop(1, "#64748b");
  ctx.fillStyle = pack;
  roundRect(ctx, -32, -14, 18, 30, 6);
  ctx.fill();
  ctx.fillStyle = "#f97316";
  ctx.fillRect(-30, -6, 3, 10);
  // Suit: body and limbs.
  const suit = ctx.createLinearGradient(0, -20, 0, 20);
  suit.addColorStop(0, "#ffffff");
  suit.addColorStop(1, "#cbd5e1");
  ctx.strokeStyle = suit;
  ctx.lineCap = "round";
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-14, 8);
  ctx.lineTo(-40, 14 + Math.sin(e.t * 2) * 3);
  ctx.moveTo(-14, 14);
  ctx.lineTo(-36, 24 + Math.cos(e.t * 2) * 3);
  ctx.moveTo(8, -6);
  ctx.lineTo(30, -14);
  ctx.moveTo(6, 4);
  ctx.lineTo(28, 6);
  ctx.stroke();
  ctx.fillStyle = suit;
  roundRect(ctx, -20, -14, 34, 32, 12);
  ctx.fill();
  ctx.fillStyle = "#e11d48";
  roundRect(ctx, -10, -6, 10, 7, 2);
  ctx.fill();
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.arc(4, 8, 2.5, 0, TAU);
  ctx.fill();
  // Gloves and boots.
  ctx.fillStyle = "#f97316";
  [
    [31, -14],
    [29, 6],
  ].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, TAU);
    ctx.fill();
  });
  ctx.fillStyle = "#475569";
  [
    [-42, 14],
    [-38, 25],
  ].forEach(([x, y]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, 6, 4.5, 0, 0, TAU);
    ctx.fill();
  });
  // Helmet with a gold visor and its reflection.
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath();
  ctx.arc(18, -22, 14, 0, TAU);
  ctx.fill();
  const visor = ctx.createLinearGradient(14, -32, 30, -14);
  visor.addColorStop(0, "#fde68a");
  visor.addColorStop(0.5, "#d97706");
  visor.addColorStop(1, "#7c2d12");
  ctx.fillStyle = visor;
  ctx.beginPath();
  ctx.ellipse(22, -22, 9, 10, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.beginPath();
  ctx.ellipse(19, -26, 3, 1.6, -0.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function astronautScene() {
  let sink = 0;
  const sat = { x: -100, y: 0, on: false };
  return {
    sizeRatio: 0.26,
    maxTilt: 0.85,
    anchor: 0.3,
    crash: "flyaway",
    puffColors: ["rgba(186,230,253,0.6)", "rgba(255,255,255,0.5)"],
    curve: { stroke: ["#67e8f9", "#818cf8"], glow: "rgba(103,232,249,0.8)", fillTop: "rgba(129,140,248,0.25)", fillBottom: "rgba(103,232,249,0.02)", width: 4 },
    grid: { line: "rgba(165,180,252,0.12)", label: "rgba(199,210,254,0.75)" },
    layers: (w, h, dpr) => ({
      nebula: makeLayer(Math.max(w, 700) * 1.4, h, dpr, (g, W, H) => {
        const r = seeded(61);
        const colors = ["rgba(56,189,248,0.22)", "rgba(168,85,247,0.24)", "rgba(244,114,182,0.16)"];
        for (let i = 0; i < 9; i += 1) {
          const x = r() * W;
          const y = r() * H;
          const rad = H * (0.2 + r() * 0.45);
          const grad = g.createRadialGradient(x, y, 0, x, y, rad);
          grad.addColorStop(0, colors[i % colors.length]);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = grad;
          g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
        }
      }),
      starsFar: starsLayer(w, h, dpr, { seed: 62, count: Math.round((w * h) / 2000), min: 0.3, max: 0.9 }),
      starsNear: starsLayer(w, h, dpr, { seed: 63, count: Math.round((w * h) / 8000), min: 0.8, max: 1.8, tint: ["#ffffff", "#bae6fd", "#ddd6fe"] }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.6, y: e.plot.b - e.size * 0.45, angle: -0.2 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, phase, elapsedS, dt, t } = e;
      ctx.fillStyle = vGradient(ctx, 0, h, [
        [0, "#020617"],
        [1, "#0c1445"],
      ]);
      ctx.fillRect(0, 0, w, h);
      tile(ctx, L.nebula, w, travel * 0.03, 0);
      tile(ctx, L.starsFar, w, travel * 0.05, 0, h, -travel * 0.02);
      tile(ctx, L.starsNear, w, travel * 0.15, 0, h, -travel * 0.06);
      // The Moon, far off.
      glow(ctx, "rgba(226,232,240,0.25)", w * 0.84, h * 0.2, h * 0.14);
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath();
      ctx.arc(w * 0.84, h * 0.2, h * 0.055, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(100,116,139,0.6)";
      [
        [-0.015, -0.01, 0.012],
        [0.02, 0.015, 0.009],
        [0.005, 0.025, 0.006],
      ].forEach(([dx, dy, r]) => {
        ctx.beginPath();
        ctx.arc(w * 0.84 + h * dx, h * 0.2 + h * dy, h * r, 0, TAU);
        ctx.fill();
      });
      // Earth below, dropping away as the flight goes on.
      const target = phase === "flying" || phase === "crashed" ? Math.min(elapsedS * 14, h * 0.6) : 0;
      sink = lerp(sink, target, 1 - Math.exp(-dt * 2));
      const ex = w * 0.2;
      const ey = h * 1.1 + sink;
      const er = h * 0.45;
      glow(ctx, "rgba(56,189,248,0.45)", ex, ey, er * 1.35);
      const ocean = ctx.createRadialGradient(ex - er * 0.3, ey - er * 0.4, er * 0.1, ex, ey, er);
      ocean.addColorStop(0, "#60a5fa");
      ocean.addColorStop(0.6, "#1d4ed8");
      ocean.addColorStop(1, "#172554");
      ctx.fillStyle = ocean;
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "#22c55e";
      const spin = (t * 6) % (er * 4);
      for (let i = -1; i < 3; i += 1) {
        const cx = ex - er * 1.5 + ((i * er * 1.4 + spin) % (er * 4));
        ctx.beginPath();
        ctx.ellipse(cx, ey - er * 0.55, er * 0.35, er * 0.16, 0.3, 0, TAU);
        ctx.ellipse(cx + er * 0.3, ey - er * 0.3, er * 0.2, er * 0.12, -0.4, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      for (let i = 0; i < 4; i += 1) {
        const cx = ex - er + ((i * er * 0.7 + spin * 1.3) % (er * 2.4));
        ctx.beginPath();
        ctx.ellipse(cx, ey - er * (0.7 - i * 0.08), er * 0.25, er * 0.04, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // A satellite drifts across now and then.
      if (!sat.on && Math.random() < dt * 0.08) Object.assign(sat, { on: true, x: w + 40, y: h * (0.15 + Math.random() * 0.4) });
      if (sat.on) {
        sat.x -= (40 + e.speed * 0.15) * dt;
        ctx.save();
        ctx.translate(sat.x, sat.y);
        ctx.rotate(t * 0.3);
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(-5, -4, 10, 8);
        ctx.fillStyle = "#1d4ed8";
        ctx.fillRect(-22, -3, 15, 6);
        ctx.fillRect(7, -3, 15, 6);
        ctx.restore();
        if (Math.sin(t * 6) > 0) glow(ctx, "rgba(248,113,113,0.9)", sat.x, sat.y - 6, 4);
        if (sat.x < -40) sat.on = false;
      }
    },
    craft: drawAstronaut,
    exhaust(r, e, c) {
      const s = e.size / 100;
      const { x, y, back } = tail(c, 34 * s);
      for (let i = 0; i < 2; i += 1) {
        const v = 110 + Math.random() * 140;
        const spread = (Math.random() - 0.5) * 0.4;
        r.emit({ x, y: y + 4 * s, vx: Math.cos(back + spread) * v, vy: Math.sin(back + spread) * v, color: ["#bae6fd", "#60a5fa"][i], size: (6 + Math.random() * 4) * s, grow: -8 * s, life: 0.35, drag: 1.4 });
      }
    },
    foreground: vignette,
  };
}

// ---- Train Rush: a bullet train rushing up the line past the mountains ----

function bogie(ctx, e, x, y) {
  const spin = e.travel * 0.25;
  [x - 7, x + 7].forEach((wx) => {
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(wx, y, 5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#9ca3af";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(spin) * 4, y + Math.sin(spin) * 4);
    ctx.lineTo(wx - Math.cos(spin) * 4, y - Math.sin(spin) * 4);
    ctx.stroke();
  });
}

function drawTrain(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  // Rails under the train.
  ctx.fillStyle = "#475569";
  ctx.fillRect(-70, 19, 140, 3);
  // Coach behind.
  const paint = ctx.createLinearGradient(0, -20, 0, 16);
  paint.addColorStop(0, "#ffffff");
  paint.addColorStop(1, "#cbd5e1");
  ctx.fillStyle = paint;
  roundRect(ctx, -66, -18, 56, 32, 6);
  ctx.fill();
  ctx.fillStyle = "#dc2626";
  ctx.fillRect(-66, 4, 56, 4);
  ctx.fillStyle = "#1e3a8a";
  for (let x = -62; x < -16; x += 11) {
    roundRect(ctx, x, -12, 8, 9, 2);
    ctx.fill();
  }
  bogie(ctx, e, -50, 15);
  bogie(ctx, e, -24, 15);
  // Locomotive: long tapered nose.
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(-8, -18);
  ctx.lineTo(26, -18);
  ctx.quadraticCurveTo(54, -14, 62, 4);
  ctx.lineTo(62, 14);
  ctx.lineTo(-8, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(-8, 4);
  ctx.lineTo(60, 4);
  ctx.lineTo(62, 8);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  // Cab window.
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.moveTo(30, -15);
  ctx.quadraticCurveTo(46, -12, 52, -4);
  ctx.lineTo(32, -4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillRect(36, -12, 6, 2);
  ctx.fillStyle = "#1e3a8a";
  for (let x = -4; x < 24; x += 11) {
    roundRect(ctx, x, -12, 8, 9, 2);
    ctx.fill();
  }
  // Pantograph and its spark.
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(4, -18);
  ctx.lineTo(10, -28);
  ctx.lineTo(16, -18);
  ctx.moveTo(4, -28);
  ctx.lineTo(18, -28);
  ctx.stroke();
  if (engineOn(e) && Math.random() < 0.3) glow(ctx, "rgba(186,230,253,0.95)", 11, -29, 6);
  bogie(ctx, e, 6, 15);
  bogie(ctx, e, 40, 15);
  glow(ctx, "rgba(254,249,195,0.95)", 60, 9, 7);
  ctx.restore();
}

export function trainScene() {
  return {
    sizeRatio: 0.24,
    maxTilt: 0.32,
    anchor: 0.2,
    crash: "explode",
    flashColor: "#fff7ed",
    explosion: { fire: ["#ffffff", "#fde68a", "#f97316", "#64748b"], sparks: ["#fde047", "#e2e8f0"], ring: "rgba(255,237,213,0.9)" },
    curve: { stroke: ["#fde047", "#f97316"], glow: "rgba(249,115,22,0.75)", fillTop: "rgba(249,115,22,0.24)", fillBottom: "rgba(253,224,71,0.02)", width: 4 },
    grid: { line: "rgba(30,41,59,0.12)", label: "rgba(30,41,59,0.6)" },
    layers: (w, h, dpr) => ({
      clouds: cloudLayer(w, h * 0.45, dpr, { seed: 71, count: 7, color: "rgba(255,255,255,0.85)", min: 40, max: 90 }),
      mountains: ridgeLayer(w, h * 0.45, dpr, { seed: 72, colorTop: "#7c93b8", colorBottom: "#4b6286", base: 0.4, rough: 0.2, snow: "#f1f5f9" }),
      hills: ridgeLayer(w, h * 0.3, dpr, { seed: 73, colorTop: "#4ade80", colorBottom: "#15803d", base: 0.45, rough: 0.12 }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.72, y: e.plot.b - e.size * 0.22, angle: 0 }),
    background(ctx, e) {
      const { w, h, layers: L, travel } = e;
      ctx.fillStyle = vGradient(ctx, 0, h, [
        [0, "#38bdf8"],
        [0.6, "#bae6fd"],
        [1, "#fef3c7"],
      ]);
      ctx.fillRect(0, 0, w, h);
      glow(ctx, "rgba(254,240,138,0.6)", w * 0.18, h * 0.2, h * 0.22);
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(w * 0.18, h * 0.2, h * 0.06, 0, TAU);
      ctx.fill();
      tile(ctx, L.clouds, w, travel * 0.05, h * 0.02);
      tile(ctx, L.mountains, w, travel * 0.1, h * 0.75 - L.mountains.cssHeight);
      tile(ctx, L.hills, w, travel * 0.3, h * 0.9 - L.hills.cssHeight);
      // Ground with telegraph poles flashing by.
      ctx.fillStyle = vGradient(ctx, h * 0.88, h, [
        [0, "#65a30d"],
        [1, "#3f6212"],
      ]);
      ctx.fillRect(0, h * 0.88, w, h * 0.12);
      ctx.strokeStyle = "#57534e";
      ctx.lineWidth = 3;
      const gap = 160;
      for (let x = -((travel * 1.6) % gap); x < w + gap; x += gap) {
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x, h * 0.7);
        ctx.moveTo(x - 10, h * 0.72);
        ctx.lineTo(x + 10, h * 0.72);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(68,64,60,0.6)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72);
      ctx.lineTo(w, h * 0.72);
      ctx.stroke();
      // Speed lines when it is fast.
      const fast = clamp((e.speed - 140) / 240, 0, 0.7);
      if (fast > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${fast * 0.6})`;
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 12; i += 1) {
          const y = ((i * 71) % (h * 0.8)) + 8;
          const x = w - ((travel * (2.2 + (i % 3)) + i * 131) % (w + 200));
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 50 + (i % 4) * 24, y);
          ctx.stroke();
        }
      }
    },
    craft: drawTrain,
    exhaust(r, e, c) {
      const s = e.size / 100;
      if (Math.random() < 0.5) {
        const { x, y } = tail(c, 66 * s);
        r.emit({ x, y: y + 14 * s, vx: -80 - Math.random() * 60, vy: -10 - Math.random() * 20, color: "rgba(214,211,209,0.35)", size: 4 * s, grow: 22 * s, life: 0.9, drag: 1, blend: "source-over" });
      }
    },
    foreground: vignette,
  };
}

// ---- Tropicana: a surfer riding a breaking wave by a palm island ----

function drawSurfer(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  const sway = Math.sin(e.t * 3) * 1.5;
  const crouch = flying(e) ? 3 : 0;
  // Board: a long gun with a stripe, rails and a fin, riding a sheet of spray.
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.ellipse(-8, 27, 48, 4, 0, 0, TAU);
  ctx.fill();
  const board = ctx.createLinearGradient(-52, 0, 52, 0);
  board.addColorStop(0, "#f472b6");
  board.addColorStop(0.5, "#fde047");
  board.addColorStop(1, "#22d3ee");
  ctx.fillStyle = board;
  ctx.beginPath();
  ctx.moveTo(-50, 22);
  ctx.quadraticCurveTo(-46, 16, 0, 16);
  ctx.quadraticCurveTo(46, 16, 56, 21);
  ctx.quadraticCurveTo(44, 27, 0, 27);
  ctx.quadraticCurveTo(-46, 27, -50, 22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-44, 21.5);
  ctx.quadraticCurveTo(0, 19, 50, 21);
  ctx.stroke();
  ctx.fillStyle = "#0e7490";
  poly(ctx, [
    [-40, 26],
    [-46, 33],
    [-36, 27],
  ]);
  ctx.fill();
  // The surfer: a curvy woman in a two-piece bikini, side-on in a surf
  // stance (knees bent, hips out, arms out for balance), long hair streaming.
  const c = crouch;
  const wave = Math.sin(e.t * 8);
  const skin = ctx.createLinearGradient(-10, -40, 10, 16);
  skin.addColorStop(0, "#f6cfae");
  skin.addColorStop(1, "#d9946a");
  const shade = "#c47f57";
  const pink = "#ec1f74";
  // Long hair flowing back behind everything.
  const hair = ctx.createLinearGradient(-34, -44, 6, -30);
  hair.addColorStop(0, "#fde68a");
  hair.addColorStop(0.5, "#d97706");
  hair.addColorStop(1, "#7c2d12");
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.moveTo(6, -41 + sway);
  ctx.quadraticCurveTo(-10, -46 + sway + wave * 2, -30, -38 + wave * 4);
  ctx.quadraticCurveTo(-22, -36 + wave * 3, -32, -29 + wave * 5);
  ctx.quadraticCurveTo(-18, -31 + wave * 2, -10, -27 + sway);
  ctx.quadraticCurveTo(-4, -30 + sway, -2, -33 + sway);
  ctx.closePath();
  ctx.fill();
  // Back arm out behind for balance.
  ctx.strokeStyle = shade;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-3, -27 + sway);
  ctx.quadraticCurveTo(-15, -27 + sway, -27, -21 + sway * 2);
  ctx.stroke();
  // Legs: thighs, bent knees, calves to the feet on the board.
  const leg = (hx, kx, ky, fx, w) => {
    ctx.strokeStyle = skin;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(hx, -6 + c);
    ctx.lineTo(kx, ky + c);
    ctx.stroke();
    ctx.lineWidth = w * 0.72;
    ctx.beginPath();
    ctx.moveTo(kx, ky + c);
    ctx.lineTo(fx, 15);
    ctx.stroke();
  };
  leg(-3, -14, 4, -19, 7.2);
  leg(4, 13, 3, 15, 7.6);
  // Torso: hips, a slim waist, a full bust, leaning into the ride.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(-8, -4 + c);
  ctx.quadraticCurveTo(-9, -9 + c, -5, -13);
  ctx.quadraticCurveTo(-7.5, -20 + sway, -5, -28 + sway);
  ctx.quadraticCurveTo(-1, -31 + sway, 4, -29 + sway);
  ctx.quadraticCurveTo(10.5, -26 + sway, 10, -21 + sway);
  ctx.quadraticCurveTo(9.5, -17 + sway, 6, -16);
  ctx.quadraticCurveTo(5, -12, 7, -8 + c);
  ctx.quadraticCurveTo(9.5, -5 + c, 7, -2 + c);
  ctx.lineTo(-7, -1 + c);
  ctx.closePath();
  ctx.fill();
  // Navel and a touch of waist shadow.
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.ellipse(4.2, -10, 0.55, 0.9, 0, 0, TAU);
  ctx.fill();
  // Bikini top: two cups with a gold ring and ties.
  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.ellipse(7.2, -21.6 + sway, 3.8, 3.3, -0.35, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(3.2, -22.2 + sway, 3.2, 2.9, -0.15, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = pink;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-5.5, -22 + sway);
  ctx.lineTo(0.5, -22.5 + sway);
  ctx.moveTo(4.5, -24.5 + sway);
  ctx.lineTo(2, -30 + sway);
  ctx.stroke();
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(5.3, -21.9 + sway, 0.9, 0, TAU);
  ctx.fill();
  // Bikini bottom with side ties.
  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.moveTo(-8, -4.5 + c);
  ctx.lineTo(8.2, -4.5 + c);
  ctx.quadraticCurveTo(5, 0.5 + c, 1, 1.5 + c);
  ctx.quadraticCurveTo(-5, 0.5 + c, -8, -4.5 + c);
  ctx.fill();
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-8, -4.5 + c);
  ctx.lineTo(8.2, -4.5 + c);
  ctx.stroke();
  // Front arm reaching forward and up.
  ctx.strokeStyle = skin;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(4, -27 + sway);
  ctx.quadraticCurveTo(15, -32, 27, -33 - sway);
  ctx.stroke();
  // Neck and head in profile, facing the way she rides.
  ctx.fillStyle = skin;
  ctx.fillRect(0.5, -34 + sway, 3.4, 5);
  ctx.beginPath();
  ctx.ellipse(3, -37.5 + sway, 5.4, 6.2, 0.1, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(7.6, -38.5 + sway);
  ctx.lineTo(9.2, -36 + sway);
  ctx.lineTo(7.6, -35.6 + sway);
  ctx.fill();
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.ellipse(7.3, -33.6 + sway, 1.3, 0.7, 0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.moveTo(3.4, -40 + sway);
  ctx.lineTo(9, -40.2 + sway);
  ctx.lineTo(8.4, -37.6 + sway);
  ctx.lineTo(4, -37.6 + sway);
  ctx.closePath();
  ctx.fill();
  // Hair over the top of the head, with a hibiscus.
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.ellipse(1.6, -41.5 + sway, 6.4, 4, -0.2, Math.PI * 0.85, Math.PI * 2.05);
  ctx.fill();
  ctx.fillStyle = "#f43f5e";
  for (let i = 0; i < 5; i += 1) {
    const a2 = (i / 5) * TAU;
    ctx.beginPath();
    ctx.arc(-1.5 + Math.cos(a2) * 1.6, -42.5 + sway + Math.sin(a2) * 1.6, 1.3, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.arc(-1.5, -42.5 + sway, 0.8, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function tropicanaScene() {
  // How far the main wave is pushed up under the surfer (eased frame to frame).
  let lift = 0;
  return {
    sizeRatio: 0.32,
    maxTilt: 0.45,
    anchor: 0.25,
    crash: "explode",
    flashColor: "#e0f2fe",
    explosion: { fire: ["#ffffff", "#e0f2fe", "#7dd3fc", "#22d3ee"], sparks: ["#ffffff", "#a5f3fc"], ring: "rgba(224,242,254,0.95)" },
    curve: { stroke: ["#22d3ee", "#f472b6"], glow: "rgba(34,211,238,0.8)", fillTop: "rgba(34,211,238,0.25)", fillBottom: "rgba(244,114,182,0.02)", width: 4 },
    grid: { line: "rgba(12,74,110,0.12)", label: "rgba(12,74,110,0.65)" },
    layers: (w, h, dpr) => ({
      clouds: cloudLayer(w, h * 0.35, dpr, { seed: 81, count: 6, color: "rgba(255,255,255,0.9)", min: 36, max: 80 }),
      island: makeLayer(Math.max(w, 700) * 1.8, h * 0.26, dpr, (g, W, H) => {
        // Sand, bush and three palms, all scaled to the layer's height.
        const r = seeded(82);
        for (let x = 80; x < W; x += 420 + r() * 300) {
          g.fillStyle = "#fcd34d";
          g.beginPath();
          g.ellipse(x, H, H * 1.4, H * 0.22, 0, Math.PI, TAU);
          g.fill();
          g.fillStyle = "#15803d";
          g.beginPath();
          g.ellipse(x - H * 0.1, H - H * 0.08, H * 1.0, H * 0.24, 0, Math.PI, TAU);
          g.fill();
          for (let k = 0; k < 3; k += 1) {
            const px = x - H * 0.55 + k * H * 0.5;
            const top = H * (0.18 + (k % 2) * 0.1);
            const lean = H * 0.12 * (k - 1);
            g.strokeStyle = "#78350f";
            g.lineWidth = Math.max(2, H * 0.05);
            g.lineCap = "round";
            g.beginPath();
            g.moveTo(px, H - H * 0.12);
            g.quadraticCurveTo(px + lean * 0.3, H * 0.55, px + lean, top);
            g.stroke();
            g.fillStyle = k === 1 ? "#16a34a" : "#15803d";
            for (let f = 0; f < 7; f += 1) {
              const a = -Math.PI / 2 + (f - 3) * 0.5;
              const len = H * 0.26;
              g.beginPath();
              g.ellipse(px + lean + Math.cos(a) * len * 0.55, top + Math.sin(a) * len * 0.3 + len * 0.18, len * 0.55, H * 0.045, a, 0, TAU);
              g.fill();
            }
          }
        }
      }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.6, y: e.plot.b - e.size * 0.22, angle: -0.05 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, t, dt } = e;
      const sea = h * 0.55;
      ctx.fillStyle = vGradient(ctx, 0, sea, [
        [0, "#0ea5e9"],
        [0.7, "#7dd3fc"],
        [1, "#e0f2fe"],
      ]);
      ctx.fillRect(0, 0, w, sea);
      glow(ctx, "rgba(254,240,138,0.8)", w * 0.78, h * 0.18, h * 0.2);
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(w * 0.78, h * 0.18, h * 0.06, 0, TAU);
      ctx.fill();
      tile(ctx, L.clouds, w, travel * 0.04, h * 0.02);
      tile(ctx, L.island, w, travel * 0.08, sea - L.island.cssHeight + 2);
      // The sea, with sparkles.
      ctx.fillStyle = vGradient(ctx, sea, h, [
        [0, "#06b6d4"],
        [0.5, "#0891b2"],
        [1, "#0e7490"],
      ]);
      ctx.fillRect(0, sea, w, h - sea);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      for (let i = 0; i < 30; i += 1) {
        const x = (i * 97 - travel * (0.5 + (i % 3) * 0.2)) % w;
        const y = sea + ((i * 53) % (h - sea));
        const k = (Math.sin(t * 3 + i) + 1) / 2;
        ctx.fillRect((x + w) % w, y, 6 + k * 8, 1.4);
      }
      ctx.restore();
      // A sailboat far out, gulls overhead.
      const boatX = w - ((travel * 0.12 + w * 0.3) % (w + 120));
      ctx.fillStyle = "#f8fafc";
      poly(ctx, [
        [boatX, sea - 4],
        [boatX + 12, sea - 30],
        [boatX + 12, sea - 4],
      ]);
      ctx.fill();
      ctx.fillStyle = "#fb7185";
      poly(ctx, [
        [boatX + 14, sea - 26],
        [boatX + 24, sea - 6],
        [boatX + 14, sea - 6],
      ]);
      ctx.fill();
      ctx.fillStyle = "#334155";
      ctx.fillRect(boatX - 4, sea - 4, 32, 3);
      ctx.strokeStyle = "rgba(30,41,59,0.75)";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i += 1) {
        const gx = w - ((travel * (0.4 + i * 0.1) + i * 230) % (w + 60));
        const gy = h * (0.14 + i * 0.07) + Math.sin(t * 2 + i) * 4;
        const flap = Math.sin(t * 7 + i) * 3;
        ctx.beginPath();
        ctx.moveTo(gx - 8, gy - flap);
        ctx.quadraticCurveTo(gx - 4, gy - 4, gx, gy);
        ctx.quadraticCurveTo(gx + 4, gy - 4, gx + 8, gy - flap);
        ctx.stroke();
      }
      // Now and then a dolphin leaps out of the sea.
      const leap = (t % 9) / 1.4;
      if (leap < 1) {
        const dx = w * 0.62 - (Math.floor(t / 9) % 3) * w * 0.18;
        const dy = sea + (h - sea) * 0.35 - Math.sin(leap * Math.PI) * h * 0.12;
        ctx.save();
        ctx.translate(dx + leap * 60, dy);
        ctx.rotate(-Math.PI / 4 + leap * (Math.PI / 2));
        ctx.fillStyle = "#64748b";
        ctx.beginPath();
        ctx.ellipse(0, 0, 16, 5, 0, 0, TAU);
        ctx.fill();
        poly(ctx, [
          [-2, -4],
          [4, -11],
          [5, -4],
        ]);
        ctx.fill();
        poly(ctx, [
          [-15, 0],
          [-22, -5],
          [-21, 5],
        ]);
        ctx.fill();
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.ellipse(2, 2.5, 10, 2, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      // The swell: a deep back wave, then the main wave with its curling lip and foam.
      const swellY = (x, k) => h * k + Math.sin((x + travel * 1.2) * 0.011) * 16 + Math.sin((x + travel) * 0.029 + t) * 6;
      // She rides the wave: as she climbs, the main wave rises into a big face
      // under her board (its crest just behind her), so she is always surfing.
      const rider = e.renderer?.craft;
      const s = e.size / 100;
      const riding = rider && (e.phase === "flying" || (e.phase === "crashed" && e.sincePhase < 1.2));
      const cx = rider ? rider.x - Math.sin(rider.angle) * 28 * s : w * 0.3;
      const boardY = rider ? rider.y + Math.cos(rider.angle) * 28 * s : h;
      const want = riding ? Math.max(0, swellY(cx, 0.8) - boardY) : 0;
      lift = lerp(lift, want, 1 - Math.exp(-dt * (riding ? 18 : 2.5)));
      const shape = (x) => {
        const d = x - (cx - w * 0.05);
        return d < 0 ? Math.exp(-((d / (w * 0.42)) ** 2)) : Math.exp(-((d / (w * 0.16)) ** 2));
      };
      const atRider = shape(cx) || 1;
      const faceY = (x) => swellY(x, 0.8) - (lift / atRider) * shape(x);
      ctx.fillStyle = vGradient(ctx, h * 0.68, h, [
        [0, "#0e7490"],
        [1, "#164e63"],
      ]);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 20; x += 18) ctx.lineTo(x, swellY(x + 140, 0.72));
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = vGradient(ctx, Math.min(h * 0.76, faceY(cx)), h, [
        [0, "#a5f3fc"],
        [0.25, "#22d3ee"],
        [0.7, "#0891b2"],
        [1, "#155e75"],
      ]);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 20; x += 16) ctx.lineTo(x, faceY(x));
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      // The lip curling over at each crest, with foam and spray.
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let x = 0; x <= w; x += 12) {
        const y = faceY(x);
        const slope = faceY(x + 6) - y;
        if (slope > 1.2) {
          ctx.fillStyle = "rgba(255,255,255,0.55)";
          ctx.beginPath();
          ctx.arc(x, y + 2, 3 + slope, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let x = 0; x <= w + 16; x += 16) {
        const y = faceY(x);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      if (lift > 20) {
        const lipX = cx - w * 0.05;
        const lipY = faceY(lipX);
        ctx.save();
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.beginPath();
        ctx.moveTo(lipX - 40 * s, lipY + 6);
        ctx.quadraticCurveTo(lipX + 10 * s, lipY - 26 * s, lipX + 42 * s, lipY + 14 * s);
        ctx.quadraticCurveTo(lipX + 12 * s, lipY - 4 * s, lipX - 40 * s, lipY + 6);
        ctx.fill();
        for (let i = 0; i < 10; i += 1) {
          ctx.globalAlpha = 0.5;
          ctx.beginPath();
          ctx.arc(lipX + (Math.sin(t * 9 + i) * 30 - 10) * s, lipY - (8 + ((i * 7 + t * 40) % 30)) * s, (2 + (i % 3)) * s, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      for (let i = 0; i < 26; i += 1) {
        const x = (i * 61 - travel * 1.3) % (w + 40);
        const xx = x < 0 ? x + w + 40 : x;
        ctx.beginPath();
        ctx.arc(xx, faceY(xx) + 8 + (i % 4) * 6, 1.5 + (i % 3), 0, TAU);
        ctx.fill();
      }
    },
    craft: drawSurfer,
    exhaust(r, e, c) {
      const s = e.size / 100;
      const { x, y, back } = tail(c, 46 * s);
      for (let i = 0; i < 3; i += 1) {
        const v = 60 + Math.random() * 120;
        r.emit({ x, y: y + 22 * s, vx: Math.cos(back) * v, vy: -40 - Math.random() * 80, color: ["#ffffff", "#e0f2fe", "#a5f3fc"][i], size: (3 + Math.random() * 3) * s, grow: -2 * s, life: 0.6, drag: 1, wind: -0.3, blend: "source-over" });
      }
    },
    foreground: vignette,
  };
}

// ---- Air Jet: an airliner climbing above the clouds ----

function drawAirliner(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  // Far wing and engine.
  ctx.fillStyle = "#94a3b8";
  poly(ctx, [
    [6, -4],
    [-14, -30],
    [-22, -30],
    [-8, -4],
  ]);
  ctx.fill();
  // Fuselage.
  const body = ctx.createLinearGradient(0, -12, 0, 12);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.6, "#e2e8f0");
  body.addColorStop(1, "#94a3b8");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-50, -6);
  ctx.lineTo(36, -9);
  ctx.quadraticCurveTo(54, -7, 56, 0);
  ctx.quadraticCurveTo(54, 7, 36, 9);
  ctx.lineTo(-44, 7);
  ctx.closePath();
  ctx.fill();
  // Livery stripe and windows.
  ctx.fillStyle = "#2563eb";
  ctx.fillRect(-46, 1, 86, 3);
  ctx.fillStyle = "#1e293b";
  for (let x = -36; x < 34; x += 6) {
    ctx.beginPath();
    ctx.arc(x, -3, 1.4, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = "#0f172a";
  poly(ctx, [
    [42, -7],
    [50, -5],
    [50, -2],
    [42, -3],
  ]);
  ctx.fill();
  // Tail fin with a logo.
  ctx.fillStyle = "#1d4ed8";
  poly(ctx, [
    [-50, -6],
    [-62, -30],
    [-52, -30],
    [-34, -7],
  ]);
  ctx.fill();
  ctx.fillStyle = "#fde047";
  ctx.beginPath();
  ctx.arc(-52, -20, 3.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#1e40af";
  poly(ctx, [
    [-46, 2],
    [-58, 10],
    [-52, 10],
    [-40, 3],
  ]);
  ctx.fill();
  // Near wing and engine.
  ctx.fillStyle = "#cbd5e1";
  poly(ctx, [
    [8, 4],
    [-14, 32],
    [-24, 32],
    [-6, 4],
  ]);
  ctx.fill();
  ctx.fillStyle = "#64748b";
  roundRect(ctx, -10, 13, 18, 7, 3.5);
  ctx.fill();
  if (engineOn(e)) glow(ctx, "rgba(186,230,253,0.6)", -12, 16.5, 6);
  ctx.restore();
}

export function airjetScene() {
  return {
    sizeRatio: 0.24,
    maxTilt: 0.6,
    anchor: 0.3,
    crash: "flyaway",
    puffColors: ["rgba(255,255,255,0.7)"],
    curve: { stroke: ["#ffffff", "#60a5fa"], glow: "rgba(147,197,253,0.85)", fillTop: "rgba(96,165,250,0.28)", fillBottom: "rgba(96,165,250,0.02)", width: 4 },
    grid: { line: "rgba(255,255,255,0.14)", label: "rgba(239,246,255,0.8)" },
    layers: (w, h, dpr) => ({
      high: cloudLayer(w, h * 0.5, dpr, { seed: 101, count: 5, color: "rgba(255,255,255,0.35)", min: 50, max: 110 }),
      deck: makeLayer(Math.max(w, 700) * 1.6, h * 0.35, dpr, (g, W, H) => {
        const r = seeded(102);
        for (let x = -40; x < W + 40; x += 34 + r() * 30) cloud(g, x, H * (0.4 + r() * 0.3), 50 + r() * 50, "rgba(255,255,255,0.95)");
        g.fillStyle = "rgba(255,255,255,0.95)";
        g.fillRect(0, H * 0.7, W, H * 0.3);
      }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.6, y: e.plot.b - e.size * 0.35, angle: -0.08 }),
    background(ctx, e) {
      const { w, h, layers: L, travel } = e;
      ctx.fillStyle = vGradient(ctx, 0, h, [
        [0, "#1e3a8a"],
        [0.45, "#2563eb"],
        [1, "#93c5fd"],
      ]);
      ctx.fillRect(0, 0, w, h);
      glow(ctx, "rgba(255,255,255,0.55)", w * 0.85, h * 0.15, h * 0.25);
      tile(ctx, L.high, w, travel * 0.06, h * 0.05);
      tile(ctx, L.deck, w, travel * 0.25, h - L.deck.cssHeight);
    },
    craft: drawAirliner,
    exhaust(r, e, c) {
      const s = e.size / 100;
      if (!flying(e) && e.phase !== "crashed") return;
      const { x, y, back } = tail(c, 14 * s);
      r.emit({ x: x + Math.cos(c.angle + Math.PI / 2) * 16 * s, y: y + Math.sin(c.angle + Math.PI / 2) * 16 * s, vx: Math.cos(back) * 30, vy: Math.sin(back) * 30, color: "rgba(255,255,255,0.55)", size: 3 * s, grow: 10 * s, life: 1.4, drag: 0.6, blend: "source-over" });
    },
    foreground: vignette,
  };
}

// ---- Aero: a light prop plane over pink sunset mountains and a lake ----

function drawPropPlane(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  // Fuselage.
  const body = ctx.createLinearGradient(0, -12, 0, 12);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(1, "#cbd5e1");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-46, -3);
  ctx.lineTo(18, -10);
  ctx.quadraticCurveTo(36, -10, 40, 0);
  ctx.quadraticCurveTo(36, 10, 18, 10);
  ctx.lineTo(-44, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#e11d48";
  poly(ctx, [
    [-44, 0],
    [36, -2],
    [38, 3],
    [-44, 3],
  ]);
  ctx.fill();
  // High wing (seen edge on) with its strut.
  ctx.fillStyle = "#e11d48";
  roundRect(ctx, -10, -16, 34, 5, 2.5);
  ctx.fill();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(6, -11);
  ctx.lineTo(0, 6);
  ctx.stroke();
  // Cockpit glass.
  ctx.fillStyle = "#0f172a";
  poly(ctx, [
    [12, -10],
    [24, -10],
    [30, -3],
    [12, -3],
  ]);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.fillRect(15, -8, 4, 1.6);
  // Tail.
  ctx.fillStyle = "#e11d48";
  poly(ctx, [
    [-46, -3],
    [-54, -20],
    [-46, -20],
    [-34, -5],
  ]);
  ctx.fill();
  ctx.fillRect(-52, 0, 14, 3);
  // Wheels.
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(10, 9);
  ctx.lineTo(8, 16);
  ctx.stroke();
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.arc(8, 17, 3.2, 0, TAU);
  ctx.fill();
  // Spinner and the propeller blur.
  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.ellipse(41, 0, 4, 5, 0, 0, TAU);
  ctx.fill();
  const spin = engineOn(e) ? e.t * 60 : e.t * 3;
  ctx.fillStyle = "rgba(30,41,59,0.6)";
  ctx.beginPath();
  ctx.ellipse(44, 0, 2, 20 * Math.abs(Math.cos(spin)), 0, 0, TAU);
  ctx.fill();
  if (engineOn(e)) {
    ctx.fillStyle = "rgba(226,232,240,0.25)";
    ctx.beginPath();
    ctx.ellipse(44, 0, 2.5, 20, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function aeroScene() {
  const birds = Array.from({ length: 5 }, (_, i) => ({ x: i * 90, y: 0.2 + (i % 3) * 0.08, k: i }));
  return {
    sizeRatio: 0.24,
    maxTilt: 0.6,
    anchor: 0.3,
    crash: "flyaway",
    puffColors: ["rgba(255,255,255,0.6)", "rgba(251,207,232,0.6)"],
    curve: { stroke: ["#fbcfe8", "#e11d48"], glow: "rgba(244,114,182,0.8)", fillTop: "rgba(244,114,182,0.25)", fillBottom: "rgba(244,114,182,0.02)", width: 4 },
    grid: { line: "rgba(255,255,255,0.12)", label: "rgba(255,241,242,0.8)" },
    layers: (w, h, dpr) => ({
      far: ridgeLayer(w, h * 0.4, dpr, { seed: 111, colorTop: "#a78bfa", colorBottom: "#7c3aed", base: 0.35, rough: 0.2, snow: "#fdf4ff" }),
      near: ridgeLayer(w, h * 0.32, dpr, { seed: 112, colorTop: "#6d28d9", colorBottom: "#3b0764", base: 0.4, rough: 0.16 }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.6, y: e.plot.b - e.size * 0.3, angle: -0.06 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, t, dt } = e;
      const horizon = h * 0.72;
      ctx.fillStyle = vGradient(ctx, 0, horizon, [
        [0, "#7c3aed"],
        [0.45, "#db2777"],
        [0.8, "#fb923c"],
        [1, "#fde68a"],
      ]);
      ctx.fillRect(0, 0, w, horizon);
      const sx = w * 0.5;
      const sy = horizon - h * 0.08;
      glow(ctx, "rgba(254,215,170,0.7)", sx, sy, h * 0.4);
      ctx.fillStyle = "#fff7ed";
      ctx.beginPath();
      ctx.arc(sx, sy, h * 0.1, 0, TAU);
      ctx.fill();
      tile(ctx, L.far, w, travel * 0.06, horizon - L.far.cssHeight);
      tile(ctx, L.near, w, travel * 0.16, horizon - L.near.cssHeight + 4);
      // A lake reflecting the sky.
      ctx.fillStyle = vGradient(ctx, horizon, h, [
        [0, "#f9a8d4"],
        [1, "#4c1d95"],
      ]);
      ctx.fillRect(0, horizon, w, h - horizon);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 8; i += 1) {
        const y = horizon + 6 + i * ((h - horizon) / 8);
        const half = h * (0.12 - i * 0.012) * (0.8 + Math.sin(t * 2 + i) * 0.2);
        ctx.fillStyle = `rgba(255,237,213,${0.3 - i * 0.03})`;
        ctx.fillRect(sx - half, y, half * 2, 1.6);
      }
      ctx.restore();
      // Birds gliding across.
      ctx.strokeStyle = "rgba(59,7,100,0.7)";
      ctx.lineWidth = 1.6;
      birds.forEach((b) => {
        b.x -= (12 + e.speed * 0.05) * dt;
        if (b.x < -30) b.x = w + 30;
        const y = h * b.y + Math.sin(t + b.k) * 4;
        const flap = Math.sin(t * 6 + b.k) * 3;
        ctx.beginPath();
        ctx.moveTo(b.x - 7, y - flap);
        ctx.quadraticCurveTo(b.x - 3, y - 3, b.x, y);
        ctx.quadraticCurveTo(b.x + 3, y - 3, b.x + 7, y - flap);
        ctx.stroke();
      });
    },
    craft: drawPropPlane,
    exhaust(r, e, c) {
      const s = e.size / 100;
      if (Math.random() < 0.6) {
        const { x, y, back } = tail(c, 44 * s);
        r.emit({ x, y, vx: Math.cos(back) * 40, vy: Math.sin(back) * 40, color: "rgba(255,255,255,0.4)", size: 3 * s, grow: 14 * s, life: 1.2, drag: 0.7, blend: "source-over" });
      }
    },
    foreground: vignette,
  };
}

// ---- Rocket Queen: a glamorous queen in a gold-trimmed magenta bikini rides
// a pink rocket astride, hair streaming, waving, through a neon dusk sky ----

function drawQueen(ctx, e) {
  const wind = Math.sin(e.t * 8) * 1.4;
  const skin = "#f3c6a3";
  const skinShade = "#d99a73";
  const bikini = "#e11d74";
  const gold = "#fbbf24";
  // Long hair streaming back in the wind (behind everything).
  const hair = ctx.createLinearGradient(-40, -46, 0, -30);
  hair.addColorStop(0, "#3b0a0a");
  hair.addColorStop(0.6, "#7c2d12");
  hair.addColorStop(1, "#b45309");
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.moveTo(2, -46);
  ctx.quadraticCurveTo(-18, -52 + wind, -40, -42 + wind * 2);
  ctx.quadraticCurveTo(-30, -38 + wind, -44, -30 + wind * 2.5);
  ctx.quadraticCurveTo(-26, -30, -16, -24);
  ctx.quadraticCurveTo(-6, -30, -4, -36);
  ctx.closePath();
  ctx.fill();
  // Back leg, tucked along the far side of the rocket.
  ctx.strokeStyle = skinShade;
  ctx.lineCap = "round";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-8, -14);
  ctx.quadraticCurveTo(4, -12, 6, -6);
  ctx.stroke();
  // Waving arm (behind the body).
  ctx.strokeStyle = skinShade;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-6, -32);
  ctx.quadraticCurveTo(-14, -42, -12 + Math.sin(e.t * 6) * 3, -54);
  ctx.stroke();
  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.arc(-12 + Math.sin(e.t * 6) * 3, -55, 2.6, 0, TAU);
  ctx.fill();
  // Torso: hips, a slim waist and a curvy bust, leaning forward a little.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(-12, -12);
  ctx.quadraticCurveTo(-13, -20, -9, -24);
  ctx.quadraticCurveTo(-11, -30, -8, -36);
  ctx.lineTo(-1, -37);
  ctx.quadraticCurveTo(5, -33, 5, -28);
  ctx.quadraticCurveTo(4, -23, 0, -22);
  ctx.quadraticCurveTo(1, -16, 2, -12);
  ctx.closePath();
  ctx.fill();
  // Navel and a soft waist shadow.
  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.ellipse(-1.2, -17, 0.6, 0.9, 0, 0, TAU);
  ctx.fill();
  // Bikini top: two cups with gold trim and strings.
  ctx.fillStyle = bikini;
  ctx.beginPath();
  ctx.ellipse(1.6, -28.4, 4, 3.3, -0.25, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-2.6, -28.8, 3.4, 3, -0.1, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = gold;
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-8.5, -29);
  ctx.lineTo(-5.8, -29);
  ctx.moveTo(0, -31.5);
  ctx.lineTo(-2, -36);
  ctx.stroke();
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.arc(-0.6, -28.2, 0.9, 0, TAU);
  ctx.fill();
  // Bikini bottom.
  ctx.fillStyle = bikini;
  ctx.beginPath();
  ctx.moveTo(-12.5, -14);
  ctx.lineTo(1.5, -14);
  ctx.quadraticCurveTo(-1, -9, -6, -8);
  ctx.quadraticCurveTo(-11, -9, -12.5, -14);
  ctx.fill();
  ctx.strokeStyle = gold;
  ctx.beginPath();
  ctx.moveTo(-12.5, -14);
  ctx.lineTo(1.5, -14);
  ctx.stroke();
  // Front leg: thigh over the rocket, the calf down its near side, a pink heel.
  ctx.strokeStyle = skin;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(-6, -11);
  ctx.quadraticCurveTo(8, -12, 11, -4);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(11, -4);
  ctx.quadraticCurveTo(10, 3, 5, 8);
  ctx.stroke();
  ctx.fillStyle = bikini;
  poly(ctx, [
    [7, 7],
    [1, 11],
    [0, 9],
    [4, 6],
  ]);
  ctx.fill();
  // Front arm holding on to the rocket.
  ctx.strokeStyle = skin;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(-2, -33);
  ctx.quadraticCurveTo(10, -26, 16, -13);
  ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(16.5, -12.5, 2.4, 0, TAU);
  ctx.fill();
  // Gold bracelet.
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(14.6, -15.6, 2, 0, TAU);
  ctx.stroke();
  // Neck and head in profile, facing ahead.
  ctx.fillStyle = skin;
  ctx.fillRect(-4.5, -41, 3.6, 5);
  ctx.beginPath();
  ctx.ellipse(-1.8, -45, 5, 5.8, 0.1, 0, TAU);
  ctx.fill();
  // Nose and red lips.
  ctx.beginPath();
  ctx.moveTo(3, -46);
  ctx.lineTo(4.4, -43.6);
  ctx.lineTo(2.8, -43.2);
  ctx.fill();
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.ellipse(2.6, -41.6, 1.4, 0.75, 0.2, 0, TAU);
  ctx.fill();
  // Cat-eye sunglasses.
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.moveTo(-1, -47.4);
  ctx.lineTo(4, -47.6);
  ctx.lineTo(3.4, -45.2);
  ctx.lineTo(0, -45.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(244,114,182,0.7)";
  ctx.fillRect(0.6, -47, 2, 0.8);
  // Hair over the crown of the head.
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.ellipse(-3, -49, 6.2, 3.8, -0.2, Math.PI * 0.9, Math.PI * 2.05);
  ctx.fill();
  // The crown.
  ctx.fillStyle = gold;
  poly(ctx, [
    [-6.5, -51.5],
    [-6.8, -57],
    [-4.4, -54],
    [-2.5, -58.5],
    [-0.8, -54],
    [1.6, -57],
    [1.2, -51.5],
  ]);
  ctx.fill();
  ctx.fillStyle = "#ec4899";
  ctx.beginPath();
  ctx.arc(-2.5, -55, 0.9, 0, TAU);
  ctx.fill();
  if (Math.sin(e.t * 3) > 0.6) glow(ctx, "rgba(253,224,71,0.9)", -2.5, -58.5, 4);
}

function drawQueenRocket(ctx, e, s) {
  ctx.save();
  ctx.scale(s, s);
  if (engineOn(e)) {
    glow(ctx, "rgba(244,114,182,0.6)", -52, 4, 30);
    flame(ctx, e, -44, 4, 50, 9, [
      [0, "rgba(255,255,255,1)"],
      [0.2, "rgba(254,240,138,0.95)"],
      [0.5, "rgba(244,114,182,0.75)"],
      [1, "rgba(168,85,247,0)"],
    ]);
  } else if (e.phase === "betting") {
    glow(ctx, "rgba(244,114,182,0.3)", -46, 4, 14 + Math.sin(e.t * 9) * 2);
  }
  const pink = (y0, y1) =>
    vGradient(ctx, y0, y1, [
      [0, "#831843"],
      [0.3, "#f9a8d4"],
      [0.6, "#db2777"],
      [1, "#500724"],
    ]);
  // Fins.
  ctx.fillStyle = pink(-10, 30);
  poly(ctx, [
    [-16, -6],
    [-34, -18],
    [-40, -16],
    [-37, -5],
  ]);
  ctx.fill();
  poly(ctx, [
    [-16, 14],
    [-34, 28],
    [-40, 26],
    [-37, 13],
  ]);
  ctx.fill();
  // Nozzle.
  ctx.fillStyle = vGradient(ctx, -6, 14, [
    [0, "#fde68a"],
    [0.5, "#b45309"],
    [1, "#451a03"],
  ]);
  poly(ctx, [
    [-35, -3],
    [-45, -6],
    [-45, 14],
    [-35, 11],
  ]);
  ctx.fill();
  // Body, slung low so the rider sits on top.
  ctx.beginPath();
  ctx.moveTo(26, -6);
  ctx.lineTo(-35, -6);
  ctx.quadraticCurveTo(-38, 4, -35, 14);
  ctx.lineTo(26, 14);
  ctx.closePath();
  ctx.fillStyle = vGradient(ctx, -6, 14, [
    [0, "#9d174d"],
    [0.25, "#fbcfe8"],
    [0.55, "#ec4899"],
    [1, "#500724"],
  ]);
  ctx.fill();
  // Gold nose cone.
  ctx.beginPath();
  ctx.moveTo(26, -6);
  ctx.quadraticCurveTo(48, -2, 54, 4);
  ctx.quadraticCurveTo(48, 10, 26, 14);
  ctx.closePath();
  ctx.fillStyle = vGradient(ctx, -6, 14, [
    [0, "#92400e"],
    [0.3, "#fef3c7"],
    [0.6, "#f59e0b"],
    [1, "#78350f"],
  ]);
  ctx.fill();
  // Gold bands and a heart window.
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(22, -6, 4, 20);
  ctx.fillRect(-28, -6, 3, 20);
  ctx.fillStyle = "#fdf2f8";
  ctx.beginPath();
  ctx.moveTo(-18, 6);
  ctx.bezierCurveTo(-24, 0, -18, -3, -16, 1);
  ctx.bezierCurveTo(-14, -3, -8, 0, -14, 6);
  ctx.lineTo(-16, 9);
  ctx.closePath();
  ctx.fill();
  // A highlight along the paint, ahead of the rider.
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillRect(28, -2, 12, 1.4);
  // The rider, a touch larger than life so she reads at any size.
  ctx.save();
  ctx.translate(-2, -4);
  ctx.scale(1.18, 1.18);
  drawQueen(ctx, e);
  ctx.restore();
  ctx.restore();
}

export function rocketQueenScene() {
  let city = 0;
  return {
    sizeRatio: 0.4,
    maxTilt: 0.7,
    anchor: 0.3,
    crash: "flyaway",
    puffColors: ["rgba(251,207,232,0.6)", "rgba(255,255,255,0.5)"],
    curve: { stroke: ["#f472b6", "#fbbf24"], glow: "rgba(244,114,182,0.85)", fillTop: "rgba(244,114,182,0.28)", fillBottom: "rgba(251,191,36,0.02)", width: 4 },
    grid: { line: "rgba(251,207,232,0.12)", label: "rgba(253,242,248,0.8)" },
    layers: (w, h, dpr) => ({
      starsFar: starsLayer(w, h, dpr, { seed: 91, count: Math.round((w * h) / 2600), min: 0.3, max: 1, tint: ["#ffffff", "#fbcfe8", "#fde68a"] }),
      clouds: cloudLayer(w, h * 0.7, dpr, { seed: 92, count: 7, color: "#f9a8d4", min: 70, max: 170 }),
      skyline: skylineLayer(w, h * 0.32, dpr, { seed: 94, color: "#1e0a2e", lights: ["#f9a8d4", "#fde68a", "#c4b5fd"], density: 0.22 }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.6, y: e.plot.b - e.size * 0.42, angle: -0.15 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, phase, elapsedS, dt } = e;
      ctx.fillStyle = vGradient(ctx, 0, h, [
        [0, "#12021f"],
        [0.45, "#4a0e5c"],
        [0.8, "#be185d"],
        [1, "#f97316"],
      ]);
      ctx.fillRect(0, 0, w, h);
      tile(ctx, L.starsFar, w, travel * 0.04, 0, h, -travel * 0.01);
      // A ringed planet glowing in the dusk.
      const px = w * 0.8;
      const py = h * 0.22;
      const pr = h * 0.07;
      glow(ctx, "rgba(244,114,182,0.35)", px, py, pr * 3);
      ctx.fillStyle = vGradient(ctx, py - pr, py + pr, [
        [0, "#fde68a"],
        [1, "#db2777"],
      ]);
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(253,230,138,0.7)";
      ctx.lineWidth = Math.max(1.5, pr * 0.12);
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.8, pr * 0.45, -0.3, 0, TAU);
      ctx.stroke();
      // Clouds drawn solid, then faded as one, so the puffs don't show seams.
      ctx.globalAlpha = 0.16;
      tile(ctx, L.clouds, w, travel * 0.12, h * 0.1);
      ctx.globalAlpha = 1;
      // The city drops away as she climbs.
      const target = phase === "flying" || phase === "crashed" ? Math.min(elapsedS * 16, h * 0.5) : 0;
      city = lerp(city, target, 1 - Math.exp(-dt * 2));
      ctx.save();
      ctx.translate(0, city);
      tile(ctx, L.skyline, w, travel * 0.3, h - L.skyline.cssHeight);
      ctx.restore();
    },
    craft: drawQueenRocket,
    exhaust(r, e, c) {
      const s = e.size / 100;
      const { x, y, back } = tail(c, 46 * s);
      for (let i = 0; i < 3; i += 1) {
        const v = 120 + Math.random() * 160;
        const spread = (Math.random() - 0.5) * 0.35;
        r.emit({ x, y: y + 4 * s, vx: Math.cos(back + spread) * v, vy: Math.sin(back + spread) * v, color: ["#fde68a", "#f472b6", "#c084fc"][i], size: (6 + Math.random() * 5) * s, grow: -8 * s, life: 0.4, drag: 1.3 });
      }
      if (Math.random() < 0.3) r.emit({ x, y, vx: Math.cos(back) * 60, vy: (Math.random() - 0.5) * 60, color: "#ffffff", size: 2.5 * s, grow: 0, life: 0.6, drag: 0.5 });
    },
    foreground: vignette,
  };
}
