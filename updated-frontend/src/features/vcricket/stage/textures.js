import * as THREE from "three";

// ---------------------------------------------------------------------------
// The stage's textures, drawn once in code on canvases (nothing is downloaded):
// grass, pitch, crowd, LED boards, sky, ball, shirts, pads, bat, soft shadows.
// Everything is seeded, so every viewer gets the same picture.
// ---------------------------------------------------------------------------

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const canvas = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
};

const texture = (c, { repeat, srgb = true, aniso = 4 } = {}) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
};

/** Speckles of light and dark over what is drawn: grass blades, clay grain. */
function grain(g, w, h, count, size, colors, r) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[Math.floor(r() * colors.length)];
    g.fillRect(r() * w, r() * h, size * (0.5 + r()), size * (0.5 + r()));
  }
}

/**
 * The outfield, top-down over the whole ground (`radius` metres): broadcast mowing in
 * stripes along the pitch with a faint cross-cut, the 30-yard circle painted, and worn
 * run-ups at both ends. `px` = canvas size.
 */
export function grassTexture(radius, px) {
  const [c, g] = canvas(px, px);
  const r = rng(11);
  const m = px / (radius * 2); // pixels per metre
  g.fillStyle = "#2f6b2a";
  g.fillRect(0, 0, px, px);
  const stripe = 6.4; // metres
  for (let i = -Math.ceil(radius / stripe); i <= Math.ceil(radius / stripe); i++) {
    g.fillStyle = i % 2 ? "rgba(255,255,230,0.075)" : "rgba(0,20,0,0.09)";
    g.fillRect(px / 2 + i * stripe * m, 0, stripe * m, px);
  }
  for (let i = -Math.ceil(radius / stripe); i <= Math.ceil(radius / stripe); i++) {
    if (i % 2) continue;
    g.fillStyle = "rgba(255,255,220,0.035)";
    g.fillRect(0, px / 2 + i * stripe * m, px, stripe * m);
  }
  grain(g, px, px, px * 90, Math.max(1, m * 0.06), ["rgba(20,60,15,0.35)", "rgba(120,170,80,0.18)", "rgba(10,35,10,0.3)", "rgba(160,190,90,0.12)"], r);
  // Worn run-ups: scuffed, browner grass behind both ends of the pitch.
  for (const end of [-1, 1]) {
    const y = px / 2 + end * 19 * m;
    const grad = g.createRadialGradient(px / 2, y, 0, px / 2, y, 7 * m);
    grad.addColorStop(0, "rgba(120,100,60,0.32)");
    grad.addColorStop(1, "rgba(120,100,60,0)");
    g.fillStyle = grad;
    g.fillRect(px / 2 - 8 * m, y - 8 * m, 16 * m, 16 * m);
  }
  // The 30-yard (27.4 m) circle: white dashes.
  g.strokeStyle = "rgba(255,255,255,0.75)";
  g.lineWidth = Math.max(1.5, 0.12 * m);
  g.setLineDash([1.4 * m, 1.6 * m]);
  g.beginPath();
  g.arc(px / 2, px / 2, 27.4 * m, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  // Darker grass just inside the rope.
  const edge = g.createRadialGradient(px / 2, px / 2, (radius - 18) * m, px / 2, px / 2, radius * m);
  edge.addColorStop(0, "rgba(0,0,0,0)");
  edge.addColorStop(1, "rgba(0,12,0,0.35)");
  g.fillStyle = edge;
  g.fillRect(0, 0, px, px);
  return texture(c, { aniso: 8 });
}

/**
 * The pitch strip (`w` x `l` metres, length along the canvas height): rolled clay with
 * grain and hairline cracks, footmarks where bowlers land and batters stand, the creases
 * painted white. `halfPitch` = stumps to the middle.
 */
export function pitchTexture(w, l, halfPitch) {
  const pw = 320;
  const ph = Math.round((pw * l) / w);
  const [c, g] = canvas(pw, ph);
  const r = rng(23);
  const m = pw / w;
  const cy = ph / 2;
  const base = g.createLinearGradient(0, 0, pw, 0);
  base.addColorStop(0, "#9c8a5c");
  base.addColorStop(0.18, "#c2ab78");
  base.addColorStop(0.5, "#cdb683");
  base.addColorStop(0.82, "#c2ab78");
  base.addColorStop(1, "#9c8a5c");
  g.fillStyle = base;
  g.fillRect(0, 0, pw, ph);
  // Sparse live grass at the edges.
  grain(g, pw, ph, pw * ph * 0.02, 1.4, ["rgba(90,120,60,0.35)", "rgba(60,90,40,0.3)"], r);
  grain(g, pw, ph, pw * ph * 0.08, 1.2, ["rgba(90,70,40,0.25)", "rgba(240,225,180,0.2)", "rgba(70,55,30,0.2)"], r);
  // Hairline cracks: short wandering lines.
  g.strokeStyle = "rgba(70,52,28,0.45)";
  for (let i = 0; i < 140; i++) {
    let x = pw * (0.25 + r() * 0.5);
    let y = r() * ph;
    g.lineWidth = 0.6 + r() * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (r() - 0.5) * 10;
      y += (r() - 0.5) * 18;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // Footmarks: roughed-up patches where the bowlers land and the batters stand.
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) {
      const fx = pw / 2 + side * 0.55 * m;
      const fy = cy + end * (halfPitch - 1.5) * m;
      for (let k = 0; k < 60; k++) {
        g.fillStyle = r() < 0.5 ? "rgba(95,72,40,0.28)" : "rgba(235,215,170,0.22)";
        const rx = (r() - 0.5) * 0.7 * m;
        const ry = (r() - 0.5) * 1.6 * m;
        g.beginPath();
        g.ellipse(fx + rx, fy + ry, 1.5 + r() * 3, 1 + r() * 2.5, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }
    // The batter's guard marks.
    g.fillStyle = "rgba(90,66,36,0.5)";
    g.fillRect(pw / 2 - 0.08 * m, cy + end * (halfPitch - 1.22) * m - 0.5 * m * end, 0.16 * m, 0.5 * m * end);
  }
  // Painted creases.
  g.fillStyle = "rgba(255,255,255,0.95)";
  const line = (x, y, lw, lh) => g.fillRect(pw / 2 + x * m, cy + y * m, lw * m, lh * m);
  for (const end of [-1, 1]) {
    line(-1.32, end * halfPitch - 0.025, 2.64, 0.05); // bowling crease
    line(-w / 2, end * (halfPitch - 1.22) - 0.025, w, 0.05); // popping crease (to the strip's edge)
    for (const x of [-1.32, 1.32]) line(x - 0.025, end * halfPitch - 1.22, 0.05, 2.44); // return creases
    for (const x of [-0.89, 0.89]) line(x - 0.02, end * (halfPitch - 1.22) - (end > 0 ? 0.6 : 0), 0.04, 0.6); // wide guides, towards the middle
  }
  return texture(c, { aniso: 8 });
}

/**
 * A band of spectators for the stands, repeated around the ground: rows of heads and
 * shirts in the two teams' colours and others, with aisles. Lit faces at the front.
 */
export function crowdTexture(home, away) {
  const [c, g] = canvas(1024, 512);
  const r = rng(31);
  g.fillStyle = "#151a26";
  g.fillRect(0, 0, 1024, 512);
  const shirts = [home, home, away, away, "#e8e8e8", "#1b2333", "#f2c94c", "#d64545", "#3a7bd5", "#7d4cc2"];
  const skins = ["#d9a77c", "#b77b52", "#8a5634", "#e9bf98", "#6e4428"];
  const rows = 22;
  for (let row = 0; row < rows; row++) {
    const y = 512 - (row + 0.5) * (512 / rows);
    // Each tier step.
    g.fillStyle = row % 2 ? "#1a2030" : "#202739";
    g.fillRect(0, y - 512 / rows / 2, 1024, 512 / rows);
    const light = 1 - row / rows; // the lower rows catch more floodlight
    for (let x = 4; x < 1024; x += 9 + r() * 3) {
      if (x % 170 < 12) continue; // aisle
      if (r() < 0.08) continue; // empty seat
      g.globalAlpha = 0.55 + light * 0.45;
      g.fillStyle = shirts[Math.floor(r() * shirts.length)];
      g.fillRect(x - 3.5, y - 2, 7, 9);
      g.fillStyle = skins[Math.floor(r() * skins.length)];
      g.beginPath();
      g.arc(x, y - 4.5, 2.8, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  return texture(c, { repeat: [10, 1] });
}

/** LED advertising boards: our own lines only (no third-party brands), to scroll. */
export function boardsTexture(lines, colors) {
  const [c, g] = canvas(2048, 64);
  const seg = 2048 / lines.length;
  lines.forEach((text, i) => {
    const bg = colors[i % colors.length];
    g.fillStyle = bg;
    g.fillRect(i * seg, 0, seg, 64);
    const shine = g.createLinearGradient(0, 0, 0, 64);
    shine.addColorStop(0, "rgba(255,255,255,0.18)");
    shine.addColorStop(0.5, "rgba(255,255,255,0)");
    shine.addColorStop(1, "rgba(0,0,0,0.25)");
    g.fillStyle = shine;
    g.fillRect(i * seg, 0, seg, 64);
    g.fillStyle = "#ffffff";
    g.font = "900 34px system-ui, -apple-system, Segoe UI, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, i * seg + seg / 2, 34);
  });
  // LED dot mesh.
  g.fillStyle = "rgba(0,0,0,0.22)";
  for (let y = 0; y < 64; y += 3) g.fillRect(0, y, 2048, 1);
  return texture(c, { repeat: [3, 1] });
}

/** The night sky behind the stands: deep blue to black, with floodlight haze low down. */
export function skyTexture() {
  const [c, g] = canvas(16, 512);
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#02040a");
  grad.addColorStop(0.55, "#07101f");
  grad.addColorStop(0.8, "#16233b");
  grad.addColorStop(1, "#24324a");
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 512);
  return texture(c);
}

/** A white ball's leather with its stitched seam (equirectangular, for a sphere). */
export function ballTexture() {
  const [c, g] = canvas(256, 128);
  g.fillStyle = "#f4f1ea";
  g.fillRect(0, 0, 256, 128);
  const r = rng(5);
  grain(g, 256, 128, 1500, 1, ["rgba(0,0,0,0.05)", "rgba(255,255,255,0.4)"], r);
  // The seam: a band round the ball's equator line (u), with stitch rows either side.
  g.fillStyle = "#c9c3b5";
  g.fillRect(126, 0, 4, 128);
  g.fillStyle = "#3a6fd8";
  for (let y = 2; y < 128; y += 5) {
    g.fillRect(121, y, 3, 2);
    g.fillRect(132, y, 3, 2);
  }
  return texture(c);
}

/**
 * A team shirt for the lathe torso (u = around, front at u=0 and 1, back at 0.5; v = up):
 * the team colour with darker side panels, a contrast collar, and the number on the back.
 */
export function shirtTexture(color, number, trim = "#ffffff") {
  const [c, g] = canvas(256, 256);
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 256);
  // Side panels.
  g.fillStyle = "rgba(0,0,0,0.28)";
  g.fillRect(52, 0, 22, 256);
  g.fillRect(182, 0, 22, 256);
  // A sash of trim across the chest (front).
  g.fillStyle = trim;
  g.globalAlpha = 0.85;
  g.fillRect(0, 70, 30, 7);
  g.fillRect(226, 70, 30, 7);
  g.globalAlpha = 1;
  // Fabric folds: soft vertical shading.
  for (let x = 0; x < 256; x += 16) {
    const gr = g.createLinearGradient(x, 0, x + 16, 0);
    gr.addColorStop(0, "rgba(255,255,255,0.05)");
    gr.addColorStop(0.5, "rgba(0,0,0,0.06)");
    gr.addColorStop(1, "rgba(255,255,255,0.05)");
    g.fillStyle = gr;
    g.fillRect(x, 0, 16, 256);
  }
  // Collar at the top.
  g.fillStyle = trim;
  g.fillRect(0, 0, 256, 14);
  // The number on the back.
  if (number != null) {
    g.fillStyle = trim;
    g.font = "900 78px system-ui, -apple-system, Segoe UI, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.save();
    g.translate(128, 120);
    g.scale(0.9, -1); // the lathe's v runs bottom to top
    g.fillText(String(number), 0, 0);
    g.restore();
  }
  return texture(c);
}

/** Batting pads: white with vertical cane ribs. */
export function padTexture() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = "#f5f5f2";
  g.fillRect(0, 0, 128, 128);
  for (let x = 6; x < 128; x += 20) {
    const gr = g.createLinearGradient(x, 0, x + 18, 0);
    gr.addColorStop(0, "rgba(0,0,0,0.18)");
    gr.addColorStop(0.3, "rgba(255,255,255,0.4)");
    gr.addColorStop(0.75, "rgba(0,0,0,0.04)");
    gr.addColorStop(1, "rgba(0,0,0,0.2)");
    g.fillStyle = gr;
    g.fillRect(x, 0, 18, 128);
  }
  g.fillStyle = "rgba(20,30,60,0.6)";
  g.fillRect(0, 40, 128, 4); // strap
  g.fillRect(0, 90, 128, 4);
  return texture(c);
}

/** The bat's face: pale willow with grain, and a plain sticker band of our own. */
export function batTexture(accent) {
  const [c, g] = canvas(64, 256);
  const r = rng(41);
  g.fillStyle = "#e7d3a1";
  g.fillRect(0, 0, 64, 256);
  g.strokeStyle = "rgba(150,110,60,0.35)";
  for (let x = 4; x < 64; x += 5 + r() * 4) {
    g.lineWidth = 0.6 + r() * 0.6;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + r() * 3, 80, x - r() * 3, 170, x + r() * 2, 256);
    g.stroke();
  }
  g.fillStyle = accent;
  g.fillRect(0, 150, 64, 34);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 160, 64, 4);
  g.fillRect(0, 170, 64, 4);
  return texture(c);
}

/** A soft round shadow (and a glow when tinted), white in the middle, clear at the edge. */
export function softDisc(inner = 1, mid = 0.45) {
  const [c, g] = canvas(64, 64);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(255,255,255,${inner})`);
  grad.addColorStop(0.45, `rgba(255,255,255,${mid})`);
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return texture(c, { srgb: false });
}
