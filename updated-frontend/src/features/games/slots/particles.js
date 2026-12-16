// A small canvas particle system for the slots: spinning coins and sparks.
// One instance per canvas; it animates only while particles are alive.

const TAU = Math.PI * 2;

export class Particles {
  constructor(canvas, { coin, spark } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.items = [];
    this.frame = 0;
    this.last = 0;
    this.coin = null;
    if (coin) {
      const img = new Image();
      img.src = coin;
      img.onload = () => (this.coin = img);
    }
    this.spark = null;
    if (spark) {
      const img = new Image();
      img.src = spark;
      img.onload = () => (this.spark = img);
    }
    this.fit();
  }

  /** Matches the canvas to its box (and the screen's pixel ratio). */
  fit() {
    const { canvas } = this;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.w = w;
    this.h = h;
  }

  /** Sparks flying out from (x, y), in CSS pixels of the canvas. */
  sparks(x, y, { count = 14, colors = ["#fff7c2", "#fde047", "#fbbf24"], speed = 220 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * TAU;
      const v = speed * (0.35 + Math.random() * 0.65);
      this.items.push({ kind: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, life: 0.5 + Math.random() * 0.35, age: 0, size: 1.5 + Math.random() * 2.5, color: colors[i % colors.length] });
    }
    this.run();
  }

  /** Coins thrown up from the bottom edge (a fountain), `count` of them. */
  fountain(count = 40, { spread = 0.5 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const x = this.w * (0.5 + (Math.random() - 0.5) * spread);
      const vy = -(this.h * (1.1 + Math.random() * 0.8));
      this.items.push({ kind: "coin", x, y: this.h + 20, vx: (Math.random() - 0.5) * this.w * 0.9, vy, g: this.h * 2.2, life: 2.4, age: -Math.random() * 0.6, size: 10 + Math.random() * 10, spin: Math.random() * TAU, spinV: 6 + Math.random() * 8 });
    }
    this.run();
  }

  /** Coins falling from the top edge. */
  rain(count = 30) {
    for (let i = 0; i < count; i += 1) {
      this.items.push({ kind: "coin", x: Math.random() * this.w, y: -20, vx: (Math.random() - 0.5) * 40, vy: 80 + Math.random() * 120, g: this.h * 0.9, life: 2.6, age: -Math.random() * 1.2, size: 9 + Math.random() * 9, spin: Math.random() * TAU, spinV: 5 + Math.random() * 7 });
    }
    this.run();
  }

  clear() {
    this.items = [];
  }

  run() {
    if (this.frame) return;
    this.last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.step(dt);
      this.frame = this.items.length ? requestAnimationFrame(tick) : 0;
      if (!this.frame) this.ctx.clearRect(0, 0, this.w, this.h);
    };
    this.frame = requestAnimationFrame(tick);
  }

  step(dt) {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.w, this.h);
    this.items = this.items.filter((p) => {
      p.age += dt;
      if (p.age < 0) return true;
      if (p.age > p.life) return false;
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const fade = Math.min(1, (p.life - p.age) / 0.35);
      if (p.kind === "spark") {
        ctx.globalAlpha = fade;
        if (this.spark) {
          ctx.drawImage(this.spark, p.x - p.size * 2, p.y - p.size * 2, p.size * 4, p.size * 4);
        } else {
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, TAU);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      } else {
        p.spin += p.spinV * dt;
        const sx = Math.max(0.12, Math.abs(Math.cos(p.spin)));
        ctx.globalAlpha = fade;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(sx, 1);
        if (this.coin) ctx.drawImage(this.coin, -p.size, -p.size, p.size * 2, p.size * 2);
        else {
          const g = ctx.createRadialGradient(-p.size * 0.3, -p.size * 0.35, p.size * 0.1, 0, 0, p.size);
          g.addColorStop(0, "#fff6c4");
          g.addColorStop(0.45, "#fbbf24");
          g.addColorStop(1, "#a16207");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = "rgba(120,53,15,.8)";
          ctx.lineWidth = Math.max(1, p.size * 0.12);
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.68, 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      return true;
    });
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.items = [];
  }
}
