// The crash stage renderer: one canvas, drawn every frame at the screen's
// pixel density. It owns the camera (which widens as the flight goes on),
// the flight curve, axis labels, particles (exhaust, smoke, explosions),
// fly-aways, cash-out popups and screen shake. A scene (see scenes.js)
// supplies the backdrop, the craft and its effects.

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const lerp = (a, b, k) => a + (b - a) * k;
export const TAU = Math.PI * 2;

/** Small seeded random generator, so prerendered layers look the same every time. */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An offscreen canvas of w x h CSS pixels, drawn once by `draw`. */
export function makeLayer(w, h, dpr, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w * dpr));
  canvas.height = Math.max(1, Math.ceil(h * dpr));
  const g = canvas.getContext("2d");
  g.scale(dpr, dpr);
  draw(g, w, h);
  canvas.cssWidth = w;
  canvas.cssHeight = h;
  return canvas;
}

/** Draws a layer repeated sideways, scrolled left by `offset` (and up by `offsetY`). */
export function tile(ctx, layer, viewW, offset, y = 0, viewH = 0, offsetY = 0) {
  const w = layer.cssWidth;
  const h = layer.cssHeight;
  const startX = -(((offset % w) + w) % w);
  const rows = viewH ? [-(((offsetY % h) + h) % h)] : [y];
  if (viewH) for (let yy = rows[0] + h; yy < viewH; yy += h) rows.push(yy);
  for (const row of rows) {
    for (let x = startX; x < viewW; x += w) ctx.drawImage(layer, x, row, w, h);
  }
}

// Soft round sprites, cached per colour: cheap glowing particles.
const sprites = new Map();
export function glowSprite(color) {
  if (sprites.has(color)) return sprites.get(color);
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d");
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, color);
  grad.addColorStop(0.35, color);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.globalAlpha = 1;
  g.fillRect(0, 0, size, size);
  sprites.set(color, canvas);
  return canvas;
}

const niceStep = (raw) => {
  const power = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 2.5, 5, 10]) if (raw <= m * power) return m * power;
  return 10 * power;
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

export class CrashRenderer {
  constructor(canvas, scene) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.scene = scene;
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.cam = { x: 10, y: 2 };
    this.travel = 0;
    this.speed = 10;
    this.flash = 0;
    this.shake = 0;
    this.phase = null;
    this.phaseAt = performance.now();
    this.last = performance.now();
    this.craft = { x: 0, y: 0, angle: 0, vx: 0, vy: 0, visible: true, flying: false };
    this.curveAlpha = 1;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    if (this.w === w && this.h === h && this.dpr === dpr) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.layers = this.scene.layers ? this.scene.layers(w, h, dpr) : {};
  }

  emit(p) {
    if (this.particles.length > 900) return;
    this.particles.push({
      vx: 0,
      vy: 0,
      size: 6,
      grow: 0,
      life: 1,
      age: 0,
      alpha: 1,
      drag: 0,
      gravity: 0,
      blend: "lighter",
      shape: "glow",
      ...p,
    });
  }

  /** A floating label near the craft (someone cashed out). */
  popup(text, color = "#4ade80") {
    if (this.popups.length > 6) this.popups.shift();
    this.popups.push({ text, color, x: this.craft.x, y: this.craft.y, age: 0, life: 1.8, drift: (Math.random() - 0.5) * 30 });
  }

  plot() {
    // A scene may set its own plot area (e.g. a curve from the very corner, with no axes).
    if (this.scene.plot) return this.scene.plot(this.w, this.h, this.craftSize());
    const small = this.w < 520;
    return { l: small ? 38 : 54, t: small ? 34 : 44, r: this.w - (small ? 12 : 22), b: this.h - (small ? 22 : 30) };
  }

  craftSize() {
    return clamp(this.h * (this.scene.sizeRatio ?? 0.22), 46, 170);
  }

  onPhase(next, prev) {
    const scene = this.scene;
    if (next === "betting" || next === "waiting") {
      this.craft.visible = true;
      this.craft.flying = false;
      this.curveAlpha = 1;
      this.popups = [];
    }
    if (next === "flying") {
      this.craft.visible = true;
      this.craft.flying = true;
      this.curveAlpha = 1;
    }
    if (next === "crashed") {
      this.craft.flying = false;
      // Only play the crash if we saw the flight (not on a page opened after it).
      if (prev !== "flying") {
        this.craft.visible = false;
        return;
      }
      const { x, y, angle } = this.craft;
      if (scene.crash === "flyaway") {
        const speed = 260;
        this.craft.vx = Math.cos(angle - 0.25) * speed;
        this.craft.vy = Math.sin(angle - 0.25) * speed - 60;
        this.emitBurst(x, y, scene.puffColors ?? ["rgba(255,255,255,0.6)"], 14, 30, 160, "source-over", 1.1, 22);
      } else {
        this.craft.visible = false;
        this.explode(x, y);
      }
    }
  }

  emitBurst(x, y, colors, count, minSpeed, maxSpeed, blend, life, size) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * TAU;
      const v = lerp(minSpeed, maxSpeed, Math.random());
      this.emit({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        color: colors[i % colors.length],
        size: size * (0.5 + Math.random()),
        grow: size * 1.5,
        life: life * (0.6 + Math.random() * 0.6),
        drag: 2,
        blend,
      });
    }
  }

  explode(x, y) {
    const fx = this.scene.explosion ?? {};
    const fire = fx.fire ?? ["#fff7ed", "#fde047", "#fb923c", "#ef4444"];
    const sparks = fx.sparks ?? ["#fde68a", "#fbbf24"];
    const s = this.craftSize() / 100;
    this.flash = 0.55;
    this.shake = 12;
    this.rings.push({ x, y, age: 0, life: 0.7, color: fx.ring ?? "rgba(255,214,140,0.9)", max: 170 * s + 60 });
    for (let i = 0; i < 46; i += 1) {
      const a = Math.random() * TAU;
      const v = 60 + Math.random() * 380;
      this.emit({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        color: fire[i % fire.length],
        size: (10 + Math.random() * 18) * s,
        grow: 10 * s,
        life: 0.35 + Math.random() * 0.5,
        drag: 3,
        blend: "lighter",
      });
    }
    for (let i = 0; i < 16; i += 1) {
      const a = Math.random() * TAU;
      const v = 20 + Math.random() * 90;
      this.emit({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        color: fx.smoke ?? "rgba(38,38,48,0.5)",
        size: (10 + Math.random() * 12) * s,
        grow: 26 * s,
        life: 0.9 + Math.random() * 0.7,
        drag: 1.6,
        gravity: -28,
        blend: "source-over",
      });
    }
    for (let i = 0; i < 44; i += 1) {
      const a = Math.random() * TAU;
      const v = 220 + Math.random() * 520;
      this.emit({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        color: sparks[i % sparks.length],
        size: 2 + Math.random() * 2,
        life: 0.6 + Math.random() * 0.7,
        drag: 1.2,
        gravity: 320,
        shape: "streak",
      });
    }
    if (fx.shards) {
      for (let i = 0; i < 18; i += 1) {
        const a = Math.random() * TAU;
        const v = 120 + Math.random() * 360;
        this.emit({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          color: fx.shards[i % fx.shards.length],
          size: (5 + Math.random() * 7) * s * 1.6,
          life: 0.9 + Math.random() * 0.6,
          drag: 1,
          gravity: 200,
          spin: (Math.random() - 0.5) * 18,
          shape: "shard",
          blend: "source-over",
        });
      }
    }
  }

  stepParticles(dt) {
    const keep = [];
    for (const p of this.particles) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.x += p.vx * dt - (p.wind ?? 0) * this.speed * dt;
      p.y += p.vy * dt;
      if (p.spin) p.rot = (p.rot ?? 0) + p.spin * dt;
      keep.push(p);
    }
    this.particles = keep;
  }

  drawParticles(ctx, blend) {
    ctx.save();
    ctx.globalCompositeOperation = blend;
    for (const p of this.particles) {
      if (p.blend !== blend) continue;
      const k = p.age / p.life;
      const alpha = p.alpha * (1 - k) * (k < 0.08 ? k / 0.08 : 1);
      if (alpha <= 0.01) continue;
      const size = Math.max(0.5, p.size + p.grow * p.age);
      ctx.globalAlpha = alpha;
      if (p.shape === "streak") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        ctx.stroke();
      } else if (p.shape === "shard") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot ?? 0);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.lineTo(size * 0.6, 0);
        ctx.lineTo(0, size * 0.7);
        ctx.lineTo(-size * 0.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (p.shape === "puff") {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, size / 2, 0, TAU);
        ctx.fill();
      } else {
        ctx.drawImage(glowSprite(p.color), p.x - size, p.y - size, size * 2, size * 2);
      }
    }
    ctx.restore();
  }

  drawGrid(ctx, env) {
    const { plot, cam } = env;
    const style = this.scene.grid ?? {};
    ctx.save();
    ctx.font = `600 ${this.w < 520 ? 10 : 11}px Inter, system-ui, sans-serif`;
    ctx.lineWidth = 1;
    ctx.shadowColor = "rgba(0,0,0,0.85)";
    ctx.shadowBlur = 4;
    // Multiplier lines.
    const yStep = niceStep((cam.y - 1) / 4);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let v = 1; v <= cam.y + 1e-9; v += yStep) {
      const y = Math.round(env.Y(v)) + 0.5;
      ctx.strokeStyle = style.line ?? "rgba(255,255,255,0.07)";
      ctx.setLineDash(v === 1 ? [] : [3, 6]);
      ctx.beginPath();
      ctx.moveTo(plot.l, y);
      ctx.lineTo(plot.r, y);
      ctx.stroke();
      ctx.fillStyle = style.label ?? "rgba(255,255,255,0.5)";
      ctx.fillText(`${v.toFixed(yStep < 1 ? 1 : 0)}x`, plot.l - 8, y);
    }
    // Seconds along the bottom.
    const xStep = niceStep(cam.x / 5);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.setLineDash([]);
    for (let s = 0; s <= cam.x + 1e-9; s += xStep) {
      const x = Math.round(env.X(s)) + 0.5;
      ctx.fillStyle = style.label ?? "rgba(255,255,255,0.5)";
      ctx.fillText(`${Math.round(s)}s`, x, plot.b + 8);
      ctx.strokeStyle = style.tick ?? "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.moveTo(x, plot.b);
      ctx.lineTo(x, plot.b + 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCurve(ctx, env) {
    const { elapsedS, growth, plot } = env;
    const style = this.scene.curve;
    const steps = 90;
    const points = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = (elapsedS * i) / steps;
      points.push([env.X(t), env.Y(Math.exp(growth * t))]);
    }
    const [tipX, tipY] = points[points.length - 1];
    ctx.save();
    ctx.globalAlpha = this.curveAlpha;
    // Area under the curve.
    const fill = ctx.createLinearGradient(0, tipY, 0, plot.b);
    fill.addColorStop(0, style.fillTop);
    fill.addColorStop(1, style.fillBottom);
    ctx.beginPath();
    ctx.moveTo(points[0][0], plot.b);
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineTo(tipX, plot.b);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    // The line, with a glow.
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const crashed = env.phase === "crashed";
    ctx.shadowColor = crashed ? "rgba(248,113,113,0.8)" : style.glow;
    ctx.shadowBlur = 18;
    ctx.lineWidth = style.width ?? 4;
    const stroke = ctx.createLinearGradient(plot.l, 0, tipX, 0);
    const colors = crashed ? ["#fca5a5", "#ef4444"] : style.stroke;
    stroke.addColorStop(0, colors[0]);
    stroke.addColorStop(1, colors[1]);
    ctx.strokeStyle = stroke;
    if (style.dash) ctx.setLineDash(style.dash);
    ctx.stroke();
    ctx.restore();
    return [tipX, tipY];
  }

  drawMarkers(ctx, env, markers) {
    if (!markers?.length) return;
    const { plot } = env;
    ctx.save();
    ctx.font = "700 11px Inter, system-ui, sans-serif";
    for (const marker of markers) {
      if (marker.m <= 1 || marker.m > env.cam.y) continue;
      const y = Math.round(env.Y(marker.m)) + 0.5;
      const passed = env.m >= marker.m;
      ctx.strokeStyle = marker.color;
      ctx.globalAlpha = passed ? 1 : 0.75;
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(plot.l, y);
      ctx.lineTo(plot.r, y);
      ctx.stroke();
      ctx.setLineDash([]);
      const text = marker.label;
      const width = ctx.measureText(text).width + 16;
      roundRect(ctx, plot.r - width, y - 11, width, 22, 11);
      ctx.fillStyle = marker.color;
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, plot.r - width / 2, y + 0.5);
    }
    ctx.restore();
  }

  drawPopups(ctx, dt) {
    ctx.save();
    ctx.font = "700 12px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    this.popups = this.popups.filter((p) => (p.age += dt) < p.life);
    for (const p of this.popups) {
      const k = p.age / p.life;
      const x = p.x + p.drift * k;
      const y = p.y - 40 - 70 * k;
      ctx.globalAlpha = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
      const width = ctx.measureText(p.text).width + 20;
      roundRect(ctx, x - width / 2, y - 12, width, 24, 12);
      ctx.fillStyle = "rgba(6,12,24,0.78)";
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, x, y + 0.5);
    }
    ctx.restore();
  }

  /** Draws one frame. `state`: { phase, multiplier, elapsed (ms), growth, markers }. */
  render(state) {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const { ctx, scene } = this;
    const phase = state.phase;
    if (phase !== this.phase) {
      this.onPhase(phase, this.phase);
      this.phase = phase;
      this.phaseAt = now;
    }
    const growth = state.growth || 0.08;
    const flying = phase === "flying";
    const crashed = phase === "crashed";
    const elapsedS = crashed ? Math.log(Math.max(1, state.multiplier)) / growth : flying ? (state.elapsed ?? 0) / 1000 : 0;
    const m = flying ? Math.exp(growth * elapsedS) : crashed ? state.multiplier : 1;
    const sincePhase = (now - this.phaseAt) / 1000;

    // Camera: widens smoothly with the flight, snaps back between rounds.
    const k = 1 - Math.exp(-dt * (flying || crashed ? 5 : 3));
    const minX = scene.camMinX ?? 10;
    const minY = scene.camMinY ?? 2;
    const targetX = flying || crashed ? Math.max(minX, elapsedS * 1.2) : minX;
    const targetY = flying || crashed ? Math.max(minY, 1 + (m - 1) * 1.3) : minY;
    this.cam.x = lerp(this.cam.x, targetX, k);
    this.cam.y = lerp(this.cam.y, targetY, k);
    if (flying || crashed) {
      this.cam.x = Math.max(this.cam.x, elapsedS * 1.08, 1);
      this.cam.y = Math.max(this.cam.y, 1 + (m - 1) * 1.1, 1.2);
    }

    // World speed drives the parallax backdrop.
    const targetSpeed = flying ? 70 + 130 * Math.log(m + 1) : crashed ? 18 : 14;
    this.speed = lerp(this.speed, targetSpeed, 1 - Math.exp(-dt * (crashed ? 1.2 : 2.5)));
    this.travel += this.speed * dt;

    const plot = this.plot();
    const cam = this.cam;
    const X = (t) => plot.l + (t / cam.x) * (plot.r - plot.l);
    const Y = (v) => plot.b - ((v - 1) / (cam.y - 1)) * (plot.b - plot.t);
    const size = this.craftSize();
    const env = {
      w: this.w,
      h: this.h,
      dpr: this.dpr,
      plot,
      cam,
      X,
      Y,
      t: now / 1000,
      dt,
      phase,
      m,
      elapsedS,
      growth,
      travel: this.travel,
      speed: this.speed,
      sincePhase,
      layers: this.layers,
      size,
      renderer: this,
    };

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= Math.exp(-dt * 7);
    }

    scene.background(ctx, env);
    if (scene.grid !== false) this.drawGrid(ctx, env);

    // The craft: parked before take-off, at the curve's tip in flight.
    const craft = this.craft;
    let tip = null;
    if (flying || crashed) {
      if (crashed) this.curveAlpha = Math.max(0.35, 1 - sincePhase * 0.8);
      tip = this.drawCurve(ctx, env);
    }
    this.drawMarkers(ctx, env, state.markers);

    if (!flying && !crashed) {
      const home = scene.home ? scene.home(env) : { x: plot.l + size * 0.6, y: plot.b - size * 0.3, angle: -0.06 };
      craft.x = home.x;
      craft.y = home.y + Math.sin(env.t * 2.2) * 2;
      craft.angle = lerp(craft.angle, home.angle, 1 - Math.exp(-dt * 6));
    } else if (flying && tip) {
      const slope = -((growth * m) / (cam.y - 1)) * (plot.b - plot.t) * (cam.x / (plot.r - plot.l));
      const target = clamp(Math.atan(slope), -(scene.maxTilt ?? 0.7), 0);
      craft.angle = lerp(craft.angle, scene.fixedAngle ?? target, 1 - Math.exp(-dt * 5));
      const ahead = size * (scene.anchor ?? 0.32);
      craft.x = tip[0] + Math.cos(craft.angle) * ahead;
      craft.y = tip[1] + Math.sin(craft.angle) * ahead;
      if (scene.exhaust) scene.exhaust(this, env, craft);
    } else if (crashed && craft.visible) {
      // Fly-away: speeds off the stage.
      craft.vx *= 1 + dt * 2.6;
      craft.vy *= 1 + dt * 2.6;
      craft.x += craft.vx * dt;
      craft.y += craft.vy * dt;
      craft.angle = lerp(craft.angle, Math.atan2(craft.vy, craft.vx), 1 - Math.exp(-dt * 4));
      if (scene.exhaust) scene.exhaust(this, env, craft);
      if (craft.x > this.w + size || craft.y < -size) craft.visible = false;
    }

    this.stepParticles(dt);
    this.drawParticles(ctx, "source-over");
    // A scene with its own waiting screen keeps the craft off the stage until take-off.
    if (craft.visible && !(scene.hideParked && !flying && !crashed)) {
      ctx.save();
      ctx.translate(craft.x, craft.y);
      ctx.rotate(craft.angle);
      scene.craft(ctx, env, size / 100, craft);
      ctx.restore();
    }
    this.drawParticles(ctx, "lighter");

    // Shock rings.
    this.rings = this.rings.filter((r) => (r.age += dt) < r.life);
    for (const r of this.rings) {
      const k2 = r.age / r.life;
      ctx.save();
      ctx.globalAlpha = 1 - k2;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 6 * (1 - k2) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.max * (1 - (1 - k2) ** 3), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    this.drawPopups(ctx, dt);
    if (scene.foreground) scene.foreground(ctx, env);
    ctx.restore();

    if (this.flash > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.flash;
      ctx.fillStyle = this.scene.flashColor ?? "#fff1d6";
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.restore();
      this.flash *= Math.exp(-dt * 6);
    }
  }
}
