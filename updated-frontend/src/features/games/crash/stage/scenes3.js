// Market Rush: the flight as a price chart. A trend arrow rides the line
// over drifting candlesticks; a crash is the market turning red.
import { TAU, glowSprite, makeLayer, seeded, tile } from "./engine";

const glow = (ctx, color, x, y, radius) => ctx.drawImage(glowSprite(color), x - radius, y - radius, radius * 2, radius * 2);

// A strip of candlesticks on a random walk (the same every time), tiled sideways.
const candleLayer = (w, h, dpr, { seed, step, alpha }) =>
  makeLayer(w, h, dpr, (g, W, H) => {
    const rand = seeded(seed);
    const count = Math.floor(W / step);
    // Ends where it starts, so the strip repeats without a jump.
    let price = H * 0.55;
    for (let i = 0; i < count; i += 1) {
      const pull = (H * 0.55 - price) * (i / count) * 0.25;
      const move = (rand() - 0.5) * H * 0.16 + pull;
      const open = price;
      const close = Math.min(H * 0.86, Math.max(H * 0.2, price + move));
      const up = close < open;
      const x = i * step + step / 2;
      const top = Math.min(open, close);
      const body = Math.max(3, Math.abs(close - open));
      g.globalAlpha = alpha;
      g.strokeStyle = up ? "#34d399" : "#f43f5e";
      g.fillStyle = up ? "#34d399" : "#f43f5e";
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, top - rand() * H * 0.05 - 3);
      g.lineTo(x, top + body + rand() * H * 0.05 + 3);
      g.stroke();
      g.fillRect(x - step * 0.3, top, step * 0.6, body);
      price = close;
    }
  });

export function marketScene() {
  return {
    sizeRatio: 0.16,
    anchor: 0.05,
    maxTilt: 1.05,
    crash: "explode",
    flashColor: "#fecaca",
    explosion: {
      fire: ["#ffffff", "#fecaca", "#f87171", "#dc2626"],
      sparks: ["#fca5a5", "#fde68a"],
      shards: ["#f87171", "#fecaca", "#ffffff", "#ef4444"],
      ring: "rgba(248,113,113,0.9)",
      smoke: "rgba(69,10,10,0.45)",
    },
    curve: {
      stroke: ["#10b981", "#d1fae5"],
      glow: "rgba(52,211,153,0.95)",
      fillTop: "rgba(16,185,129,0.34)",
      fillBottom: "rgba(16,185,129,0.02)",
      width: 4.5,
    },
    grid: { line: "rgba(110,231,183,0.12)", label: "rgba(167,243,208,0.75)", tick: "rgba(110,231,183,0.3)" },
    layers: (w, h, dpr) => ({
      far: candleLayer(Math.max(w, 600) * 1.4, h, dpr, { seed: 311, step: 34, alpha: 0.1 }),
      near: candleLayer(Math.max(w, 600) * 1.2, h, dpr, { seed: 977, step: 22, alpha: 0.17 }),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.5, y: e.plot.b - e.size * 0.35, angle: -0.5 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, phase, sincePhase } = e;
      const fill = ctx.createLinearGradient(0, 0, 0, h);
      fill.addColorStop(0, "#04261f");
      fill.addColorStop(0.6, "#031a17");
      fill.addColorStop(1, "#010a09");
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, w, h);
      glow(ctx, "rgba(16,185,129,0.16)", w * 0.72, h * 0.28, Math.max(w, h) * 0.55);
      tile(ctx, L.far, w, travel * 0.12, 0);
      tile(ctx, L.near, w, travel * 0.3, 0);
      // The market turning: a red wash that fades after the crash.
      if (phase === "crashed") {
        ctx.fillStyle = `rgba(127,29,29,${Math.max(0, 0.35 - sincePhase * 0.12)})`;
        ctx.fillRect(0, 0, w, h);
      }
    },
    // The trend arrow, pointing the way the line is heading.
    craft(ctx, e, s) {
      const pulse = 1 + Math.sin(e.t * 6) * 0.12;
      glow(ctx, "rgba(52,211,153,0.9)", 0, 0, 46 * s * pulse);
      ctx.strokeStyle = "rgba(209,250,229,0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 30 * s * pulse, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = "#ecfdf5";
      ctx.strokeStyle = "#065f46";
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(34 * s, 0);
      ctx.lineTo(-14 * s, -22 * s);
      ctx.lineTo(-4 * s, 0);
      ctx.lineTo(-14 * s, 22 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    },
    // Sparks trailing off the arrow as it climbs.
    exhaust(renderer, e, craft) {
      if (e.phase !== "flying" || Math.random() > 0.5) return;
      renderer.emit({
        x: craft.x - Math.cos(craft.angle) * 10,
        y: craft.y - Math.sin(craft.angle) * 10,
        vx: -40 - Math.random() * 60,
        vy: 20 + Math.random() * 50,
        color: Math.random() < 0.5 ? "rgba(110,231,183,0.9)" : "rgba(253,224,71,0.9)",
        size: 3 + Math.random() * 4,
        life: 0.5 + Math.random() * 0.4,
        drag: 1.5,
        wind: 0.4,
      });
    },
  };
}

// ---- Plane Crash: our saffron jet over a city at night ----

const vertical = (ctx, h, stops) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  return g;
};

// Stars, scattered once and tiled; some brighter, with a soft halo.
const starLayer = (w, h, dpr) =>
  makeLayer(Math.max(w, 700) * 1.5, h * 0.75, dpr, (g, W, H) => {
    const rand = seeded(5150);
    for (let i = 0; i < 140; i += 1) {
      const x = rand() * W;
      const y = rand() * H;
      const r = 0.4 + rand() * 1.2;
      g.globalAlpha = 0.25 + rand() * 0.6;
      g.fillStyle = rand() < 0.15 ? "#ffe2b8" : "#ffffff";
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
  });

// Soft night clouds: long flat banks lit faintly from below.
const nightCloudLayer = (w, h, dpr, { seed, count, alpha }) =>
  makeLayer(Math.max(w, 700) * 1.7, h, dpr, (g, W, H) => {
    const rand = seeded(seed);
    for (let i = 0; i < count; i += 1) {
      const cx = rand() * W;
      const cy = H * (0.2 + rand() * 0.6);
      const width = 120 + rand() * 180;
      for (let k = 0; k < 5; k += 1) {
        const dx = (k - 2) * width * 0.2 + (rand() - 0.5) * 20;
        const rx = width * (0.22 + rand() * 0.12);
        const ry = rx * 0.32;
        const grad = g.createRadialGradient(cx + dx, cy, 0, cx + dx, cy, rx);
        grad.addColorStop(0, `rgba(170,180,235,${alpha})`);
        grad.addColorStop(1, "rgba(170,180,235,0)");
        g.fillStyle = grad;
        g.beginPath();
        g.ellipse(cx + dx, cy, rx, ry, 0, 0, TAU);
        g.fill();
      }
    }
  });

// The city on the horizon: dark blocks with lit windows, tiled sideways.
const cityLayer = (w, h, dpr) =>
  makeLayer(Math.max(w, 700) * 1.4, Math.max(26, h * 0.1), dpr, (g, W, H) => {
    const rand = seeded(8086);
    let x = 0;
    while (x < W) {
      const bw = 12 + rand() * 30;
      const bh = H * (0.3 + rand() * 0.7);
      g.fillStyle = rand() < 0.5 ? "#0b0f2a" : "#0f1433";
      g.fillRect(x, H - bh, bw, bh);
      for (let wy = H - bh + 4; wy < H - 3; wy += 5) {
        for (let wx = x + 3; wx < x + bw - 3; wx += 4) {
          if (rand() < 0.22) {
            g.fillStyle = rand() < 0.7 ? "rgba(255,196,110,0.6)" : "rgba(255,240,210,0.55)";
            g.fillRect(wx, wy, 1.5, 1.8);
          }
        }
      }
      x += bw + rand() * 4;
    }
  });

/** Our jet: swept wings, cream body with a saffron stripe, nose +x, about 100 units long. */
function drawSaffronJet(ctx, e, s) {
  const on = e.phase === "flying" || e.phase === "crashed";
  ctx.save();
  ctx.scale(s, s);

  // Exhaust flame, flickering, longer with the engine on.
  const len = (on ? 30 : 10) * (1 + Math.sin(e.t * 47) * 0.12 + Math.sin(e.t * 29) * 0.08);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const fg = ctx.createLinearGradient(-48, 0, -48 - len, 0);
  fg.addColorStop(0, "rgba(255,240,200,0.95)");
  fg.addColorStop(0.35, "rgba(255,170,60,0.85)");
  fg.addColorStop(1, "rgba(255,90,20,0)");
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(-46, -5);
  ctx.quadraticCurveTo(-48 - len * 0.6, -2, -48 - len, 0);
  ctx.quadraticCurveTo(-48 - len * 0.6, 2, -46, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const shape = (points) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };

  // Far wing.
  ctx.fillStyle = "#b85a0f";
  shape([
    [4, -2],
    [-22, -24],
    [-32, -24],
    [-14, -2],
  ]);

  // Fuselage.
  const body = ctx.createLinearGradient(0, -12, 0, 12);
  body.addColorStop(0, "#fff6e8");
  body.addColorStop(0.55, "#ffe2b8");
  body.addColorStop(1, "#e9b67a");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(52, 1);
  ctx.bezierCurveTo(46, -8, 30, -11, 8, -10);
  ctx.lineTo(-40, -8);
  ctx.quadraticCurveTo(-50, -7, -50, 0);
  ctx.quadraticCurveTo(-50, 7, -40, 8);
  ctx.lineTo(8, 9);
  ctx.bezierCurveTo(30, 10, 46, 8, 52, 1);
  ctx.closePath();
  ctx.fill();

  // Saffron stripe and tail fin.
  ctx.fillStyle = "#ff9933";
  shape([
    [40, 2],
    [-44, 1],
    [-44, 4.5],
    [36, 5.5],
  ]);
  ctx.fillStyle = "#ff8a1f";
  shape([
    [-30, -8],
    [-44, -26],
    [-50, -26],
    [-46, -7],
  ]);

  // Canopy with a glint.
  const glass = ctx.createLinearGradient(20, -12, 34, -3);
  glass.addColorStop(0, "#3a57b8");
  glass.addColorStop(1, "#0f1a44");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(38, -4);
  ctx.bezierCurveTo(34, -13, 20, -14, 14, -9);
  ctx.lineTo(16, -5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.ellipse(24, -10, 5, 1.4, -0.15, 0, TAU);
  ctx.fill();

  // Near wing.
  const wing = ctx.createLinearGradient(0, 0, -20, 26);
  wing.addColorStop(0, "#ffb15c");
  wing.addColorStop(1, "#e8730c");
  ctx.fillStyle = wing;
  shape([
    [10, 3],
    [-20, 28],
    [-31, 28],
    [-12, 3],
  ]);

  // Nose cone.
  ctx.fillStyle = "#ff9933";
  ctx.beginPath();
  ctx.moveTo(52, 1);
  ctx.bezierCurveTo(49, -3, 46, -4, 44, -3);
  ctx.lineTo(44, 4);
  ctx.bezierCurveTo(46, 5, 49, 4, 52, 1);
  ctx.fill();

  // Navigation lights: red on the far wingtip, green on the near one, blinking.
  if (Math.sin(e.t * 6) > 0.2) {
    glow(ctx, "rgba(255,70,70,0.9)", -28, -24, 6);
    glow(ctx, "rgba(90,255,150,0.9)", -27, 28, 6);
  }
  ctx.restore();
}

export function planeCrashScene() {
  return {
    sizeRatio: 0.22,
    maxTilt: 0.62,
    anchor: 0.32,
    crash: "flyaway",
    flashColor: "#ffe2c2",
    puffColors: ["rgba(255,200,140,0.6)", "rgba(255,255,255,0.45)"],
    curve: {
      stroke: ["#ffe0a8", "#ff8a1f"],
      glow: "rgba(255,150,50,0.9)",
      fillTop: "rgba(255,153,51,0.32)",
      fillBottom: "rgba(255,120,30,0.02)",
      width: 4.5,
    },
    grid: { line: "rgba(255,255,255,0.08)", label: "rgba(255,226,184,0.7)", tick: "rgba(255,226,184,0.25)" },
    layers: (w, h, dpr) => ({
      stars: starLayer(w, h, dpr),
      far: nightCloudLayer(w, h * 0.7, dpr, { seed: 4401, count: 6, alpha: 0.09 }),
      near: nightCloudLayer(w, h * 0.8, dpr, { seed: 4402, count: 5, alpha: 0.14 }),
      city: cityLayer(w, h, dpr),
    }),
    home: (e) => ({ x: e.plot.l + e.size * 0.62, y: e.plot.b - e.size * 0.3, angle: -0.06 }),
    background(ctx, e) {
      const { w, h, layers: L, travel, phase, m, t } = e;
      ctx.fillStyle = vertical(ctx, h, [
        [0, "#050818"],
        [0.55, "#0f1742"],
        [1, "#24183e"],
      ]);
      ctx.fillRect(0, 0, w, h);
      // The saffron horizon, warming as the flight climbs.
      const warmth = phase === "flying" ? Math.min(1, 0.55 + Math.log(Math.max(1, m)) * 0.25) : 0.5;
      glow(ctx, `rgba(255,140,40,${0.42 * warmth})`, w * 0.2, h * 1.02, Math.max(w, h) * 0.75);
      glow(ctx, "rgba(120,140,255,0.08)", w * 0.8, h * 0.15, h * 0.5);
      // Stars twinkle slowly as a layer and drift a little in flight.
      ctx.save();
      ctx.globalAlpha = 0.85 + Math.sin(t * 0.8) * 0.15;
      tile(ctx, L.stars, w, travel * 0.02, 0);
      ctx.restore();
      tile(ctx, L.far, w, travel * 0.08, h * 0.05);
      tile(ctx, L.near, w, travel * 0.18, h * 0.12);
      ctx.save();
      ctx.globalAlpha = 0.7;
      tile(ctx, L.city, w, travel * 0.3, h - L.city.cssHeight);
      ctx.restore();
      // A thin haze over the city.
      ctx.fillStyle = vertical(ctx, h, [
        [0.78, "rgba(255,140,60,0)"],
        [1, "rgba(255,140,60,0.12)"],
      ]);
      ctx.fillRect(0, h * 0.78, w, h * 0.22);
    },
    craft: drawSaffronJet,
    // Warm sparks off the engine, and a faint vapour trail.
    exhaust(renderer, e, craft) {
      if (e.phase !== "flying" && e.phase !== "crashed") return;
      const s = e.size / 100;
      const back = craft.angle + Math.PI;
      const x = craft.x - Math.cos(craft.angle) * 50 * s;
      const y = craft.y - Math.sin(craft.angle) * 50 * s;
      if (Math.random() < 0.7) {
        renderer.emit({
          x,
          y,
          vx: Math.cos(back) * (80 + Math.random() * 60) + (Math.random() - 0.5) * 20,
          vy: Math.sin(back) * (80 + Math.random() * 60) + (Math.random() - 0.5) * 20,
          color: Math.random() < 0.6 ? "rgba(255,170,60,0.9)" : "rgba(255,230,170,0.9)",
          size: (2 + Math.random() * 2.5) * s * 1.4,
          life: 0.45 + Math.random() * 0.35,
          drag: 1.6,
        });
      }
      renderer.emit({
        x,
        y,
        vx: Math.cos(back) * 30,
        vy: Math.sin(back) * 30,
        color: "rgba(230,230,255,0.22)",
        size: 3 * s,
        grow: 9 * s,
        life: 1.2,
        drag: 0.6,
        blend: "source-over",
      });
    },
    foreground(ctx, { w, h }) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,0.45)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
  };
}
