import { useEffect, useRef } from "react";

import { LINE_COLOR } from "@/features/games/crash/market-rush";
import { formatINR } from "@/lib/utils";

// Market Rush's live chart: the Back line (crashes at the top edge) and the
// Lay line (crashes at the bottom edge) trading side by side as the round
// runs. Each line trades on a jagged path seeded by the round (slow swings
// with price ticks on top, more volatile as the round goes on), so everyone
// watching sees the same chart; it never reaches an edge until its line
// crashes (the crash points stay on the server until then). A crashed line
// spikes to its edge, then flatlines at the centre. Other players' collects
// show as small tags where they took their win.
const WINDOW_MS = 14000;
const HEAD = 0.64;
const SPIKE_MS = 260;
const SETTLE_MS = 520;

/** A small seeded random generator (mulberry32). */
const seeded = (seed) => () => {
  let t = (seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** A seeded number in [-1, 1] for each whole `i` (the same on every screen). */
const hashAt = (seed, i) => {
  let x = Math.imul((seed + i * 374761393) ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (((x ^ (x >>> 16)) >>> 0) / 4294967296) * 2 - 1;
};
/** Price ticks: a new random level every `step` ms, joined by straight segments. */
const ticksAt = (seed, ms, step) => {
  const i = Math.floor(ms / step);
  const f = ms / step - i;
  return hashAt(seed, i) * (1 - f) + hashAt(seed, i + 1) * f;
};

/** A line's path: slow swings plus price ticks, more volatile as the round goes on, kept off the edges. */
const pathOf = (roundNo, line) => {
  const seed = roundNo * 7919 + (line === "a" ? 17 : 101);
  const rnd = seeded(seed);
  const waves = Array.from({ length: 5 }, (_, i) => ({
    w: (0.25 + rnd() * 0.7) * (1 + i * 0.5),
    p: rnd() * Math.PI * 2,
    a: (0.55 + rnd() * 0.45) / (1 + i * 0.7),
  }));
  const sway = (ms) => {
    const t = ms / 1000;
    const tau = t + (t * t) / 90;
    return waves.reduce((s, { w, p, a }) => s + a * (Math.sin(w * tau + p) - Math.sin(p)), 0);
  };
  return (ms) => {
    const t = ms / 1000;
    const ramp = Math.min(1, t / 1.2);
    // Ticks get bigger as the round runs: the market gets nervous.
    const heat = 1 + Math.min(1, t / 25) * 0.8;
    const jag = (ticksAt(seed, ms, 70) * 0.09 + ticksAt(seed + 1, ms, 190) * 0.13 + ticksAt(seed + 2, ms, 520) * 0.16) * heat;
    const v = 0.72 * Math.tanh(sway(ms) * 0.55) + jag;
    return Math.max(-0.9, Math.min(0.9, v * ramp));
  };
};

const timeTo = (m, growth) => (m <= 1 ? 0 : (Math.log(m) / growth) * 1000);

/** `myLines`: the lines the player has a bet riding on (drawn bolder). */
export function MarketRushChart({ round, serverNow, growth, bets, myLines }) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const state = useRef({ round, bets, growth, myLines });
  state.current = { round, bets, growth, myLines };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = wrap.clientWidth;
      height = wrap.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(wrap);

    let paths = { no: null };
    let frame;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const { round: r, bets: all, growth: k, myLines: mineOn } = state.current;
      ctx.clearRect(0, 0, width, height);
      const top = 18;
      const bottom = height - 18;
      const mid = (top + bottom) / 2;
      const half = (bottom - top) / 2;

      // Grid and the two edges.
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(255,255,255,0.05)";
      for (let i = 1; i < 8; i += 1) {
        const x = (width * i) / 8;
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
        ctx.stroke();
      }
      for (let i = 1; i < 6; i += 1) {
        const y = top + ((bottom - top) * i) / 6;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      const edge = (y, color) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
        ctx.restore();
      };
      edge(top, LINE_COLOR.a);
      edge(bottom, LINE_COLOR.b);

      if (!r) return;
      if (paths.no !== r.round_no) paths = { no: r.round_no, a: pathOf(r.round_no, "a"), b: pathOf(r.round_no, "b") };
      const now = serverNow();
      const started = new Date(r.started_at ?? r.betting_ends_at).getTime();
      const flying = r.status === "flying" || r.status === "crashed";
      if (!flying || now < started) {
        // Waiting for take-off: both lines at the centre.
        ctx.save();
        ctx.setLineDash([6, 8]);
        ctx.strokeStyle = "rgba(255,255,255,0.25)";
        ctx.beginPath();
        ctx.moveTo(0, mid);
        ctx.lineTo(width, mid);
        ctx.stroke();
        ctx.restore();
        return;
      }
      // When each line crashed (ms after take-off), if it has.
      const crashAt = (line) => {
        const point = line === "a" ? r.crash_point : r.crash_point_b;
        if (!(r[`${line}_crashed`] || r.status === "crashed") || point == null) return null;
        const at = r[`${line}_crashed_at`];
        return at ? new Date(at).getTime() - started : timeTo(point, k);
      };
      const ends = ["a", "b"].map(crashAt);
      const over = r.status === "crashed";
      const elapsed = over ? Math.max(...ends.map((e) => e ?? 0)) + SETTLE_MS + 300 : now - started;
      const t0 = Math.max(0, elapsed - WINDOW_MS * HEAD);
      const xOf = (ms) => ((ms - t0) / (WINDOW_MS * HEAD)) * (width * HEAD);
      const valueAt = (line, ms) => {
        const end = crashAt(line);
        const path = paths[line];
        if (end == null || ms <= end) return path(ms);
        const at = path(end);
        const edgeValue = line === "a" ? 1 : -1;
        if (ms <= end + SPIKE_MS) return at + (edgeValue - at) * ((ms - end) / SPIKE_MS);
        if (ms <= end + SPIKE_MS + SETTLE_MS) return edgeValue * (1 - (ms - end - SPIKE_MS) / SETTLE_MS);
        return 0;
      };
      const yOf = (v) => mid - v * half;

      for (const line of ["a", "b"]) {
        const color = LINE_COLOR[line];
        const end = crashAt(line);
        ctx.save();
        ctx.lineWidth = mineOn?.has(line) ? 3.4 : 2.2;
        ctx.lineJoin = "round";
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 10;
        ctx.globalAlpha = end != null && elapsed > end + SPIKE_MS ? 0.55 : 1;
        ctx.beginPath();
        for (let ms = t0, first = true; ms <= elapsed; ms += 25) {
          const x = xOf(ms);
          const y = yOf(valueAt(line, ms));
          if (first) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          first = false;
        }
        ctx.lineTo(xOf(elapsed), yOf(valueAt(line, elapsed)));
        ctx.stroke();
        ctx.restore();
        if (end == null) {
          // The live head.
          const x = xOf(elapsed);
          const y = yOf(valueAt(line, elapsed));
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.8)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else if (end >= t0) {
          // Where it crashed, on its edge.
          const point = line === "a" ? r.crash_point : r.crash_point_b;
          const label = `CRASHED AT ${Number(point).toFixed(2)}x`;
          ctx.font = "700 10px ui-sans-serif, system-ui";
          const w = ctx.measureText(label).width + 14;
          const x = Math.min(width - w - 4, Math.max(4, xOf(end) - w / 2));
          const y = line === "a" ? top + 6 : bottom - 24;
          ctx.fillStyle = "rgba(0,0,0,0.75)";
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(x, y, w, 18, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = color;
          ctx.fillText(label, x + 7, y + 12.5);
        }
      }

      // Other players' collects, where they took them.
      ctx.font = "800 10px ui-sans-serif, system-ui";
      const wins = (all ?? []).filter((b) => b.round_no === r.round_no && b.status === "won" && b.line && b.cashout_at).slice(0, 14);
      for (const b of wins) {
        const ms = timeTo(b.cashout_at, k);
        if (ms < t0) continue;
        const x = xOf(ms);
        const y = yOf(valueAt(b.line, ms)) + (b.line === "a" ? -12 : 16);
        ctx.fillStyle = LINE_COLOR[b.line];
        ctx.fillText(`+${formatINR(b.payout)}`, Math.min(width - 60, x + 4), y);
      }

      // Each time the multiplier doubles, the climb runs twice as fast.
      if (!over) {
        const m = Math.exp((k * elapsed) / 1000);
        const level = Math.floor(Math.log2(m));
        if (level >= 1 && elapsed - timeTo(2 ** level, k) < 1400) {
          const label = `SPEED ×${2 ** level}`;
          ctx.font = "900 11px ui-sans-serif, system-ui";
          const w = ctx.measureText(label).width + 16;
          const x = Math.max(8, xOf(elapsed) - w - 24);
          ctx.fillStyle = "rgba(59,130,246,0.9)";
          ctx.beginPath();
          ctx.roundRect(x, mid - 11, w, 22, 11);
          ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.fillText(label, x + 8, mid + 4);
        }
      }
    };
    draw();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [serverNow]);

  return (
    <div ref={wrapRef} className="relative h-[210px] w-full sm:h-[240px]">
      <canvas ref={canvasRef} className="absolute inset-0" aria-label="Back and Lay lines" />
    </div>
  );
}
