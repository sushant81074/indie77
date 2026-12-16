import { useEffect, useRef, useState } from "react";
import { ChevronRight, ChevronsRight, FastForward, Play, Repeat, Square, Volume2, VolumeX, Zap } from "lucide-react";

import { useArcade } from "@/features/games/arcade/shared";
import { BetConsole, GamePage, ResultPlate, fx, useFlash } from "@/features/games/art/kit";
import { loops, sfx } from "@/features/games/art/sfx";
import { useInstant } from "@/features/games/art/use-instant";
import { useBalancePolling } from "@/features/games/shared/table/use-balance-polling";
import { cn, formatINR } from "@/lib/utils";
import { useSoundStore } from "@/stores/sound-store";

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// How long the plane takes from one thing in its path to the next, at each of the four speeds.
const STEP_MS = [1000, 720, 460, 280];
const SPEED_ICONS = [ChevronRight, ChevronsRight, FastForward, Zap];
// Where things sit along the route, in steps: the first is met after the climb, the deck comes after the last.
const FIRST_AT = 1.3;
const DECK_AFTER = 2.2;
// How high the plane flies for a haul: just clear of the sea at 1x, near the top by 60x.
const levelOf = (haul) => 0.2 + 0.8 * clamp(Math.log(1 + haul) / Math.log(61), 0, 1);

const lookOf = (key) =>
  key === "missile"
    ? { text: "÷2", colour: "#f87171" }
    : key.startsWith("x")
      ? { text: `×${key.slice(1)}`, colour: "#fbbf24", glow: "rgba(253,224,71,0.8)" }
      : { text: key, colour: "#4ade80", glow: "rgba(255,255,255,0.75)" };

// A small repeatable random source (the same flight always looks the same).
const seeded = (seed) => {
  let s = seed % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

// ---- Sprites made once ----
const sprites = new Map();
const glowSprite = (colour) => {
  if (sprites.has(colour)) return sprites.get(colour);
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 96;
  const g = canvas.getContext("2d");
  const grad = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  grad.addColorStop(0, colour);
  grad.addColorStop(0.35, colour);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 96, 96);
  sprites.set(colour, canvas);
  return canvas;
};
// A cloud: soft puffs along a flat base, lit from above (by day) or by the moon.
const cloudSprite = (seed, night) => {
  const id = `cloud${seed}${night ? "n" : "d"}`;
  if (sprites.has(id)) return sprites.get(id);
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 120;
  const g = canvas.getContext("2d");
  const rand = seeded(seed * 97);
  const puffs = Array.from({ length: 8 }, (_, i) => ({ x: 46 + i * 32 + rand() * 14, r: 20 + rand() * 20 + (i > 1 && i < 6 ? 12 : 0) }));
  const [lit, body, edge] = night ? ["rgba(176,188,222,1)", "rgba(112,124,166,0.95)", "rgba(52,62,104,0)"] : ["rgba(255,255,255,1)", "rgba(238,246,255,0.95)", "rgba(200,222,248,0)"];
  for (const puff of puffs) {
    const y = 92 - puff.r * 0.75;
    const shade = g.createRadialGradient(puff.x - puff.r * 0.2, y - puff.r * 0.3, puff.r * 0.1, puff.x, y, puff.r);
    shade.addColorStop(0, lit);
    shade.addColorStop(0.7, body);
    shade.addColorStop(1, edge);
    g.fillStyle = shade;
    g.beginPath();
    g.arc(puff.x, y, puff.r, 0, TAU);
    g.fill();
  }
  const fade = g.createLinearGradient(0, 78, 0, 100);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = fade;
  g.fillRect(0, 78, 320, 42);
  sprites.set(id, canvas);
  return canvas;
};

// Clouds in three layers: far (small, slow, faint), middle and near.
const CLOUDS = (() => {
  const rand = seeded(4211);
  return Array.from({ length: 18 }, (_, i) => {
    const layer = i % 3;
    return { x: i * 150 + rand() * 120, y: 0.04 + rand() * (layer === 2 ? 0.5 : 0.4), scale: 0.55 + rand() * 0.6, layer, seed: 11 + (i % 5) };
  });
})();
const CLOUD_SPEED = [0.05, 0.12, 0.24];
const CLOUD_WIDTH = [0.5, 0.75, 1.05];
const CLOUD_ALPHA = [0.5, 0.72, 0.92];
const CLOUD_IDLE = [2, 4, 7];

const STARS = (() => {
  const rand = seeded(777);
  return Array.from({ length: 90 }, () => ({ x: rand(), y: rand() * 0.66, r: 0.6 + rand() * 1.3, phase: rand() * TAU }));
})();

// Day and night: the sky (top to horizon) and the sea (surface to depth).
const DAY = { sky: ["#0a2a6e", "#2a78d0", "#8fd0ff", "#ffe1b0"], sea: ["#1668b8", "#0c4a8e", "#06264f"] };
const NIGHT = { sky: ["#01030f", "#0a1238", "#1b2457", "#3a3466"], sea: ["#0f2649", "#081831", "#020a18"] };
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixHex = (a, b, k) => {
  const from = rgbOf(a);
  const to = rgbOf(b);
  return `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * k)).join(",")})`;
};
// A colour under the night sky (n = 0 day ... 1 night): darker and bluer.
const dusk = (hex, n) => {
  if (!n) return hex;
  const [r, g, b] = rgbOf(hex);
  return `rgb(${Math.round(r * (1 - 0.62 * n))},${Math.round(g * (1 - 0.56 * n))},${Math.round(b * (1 - 0.4 * n) + 14 * n)})`;
};

function drawMoon(ctx, x, y, r, n) {
  ctx.save();
  ctx.globalAlpha = n;
  ctx.drawImage(glowSprite("rgba(190,210,255,0.5)"), x - r * 5, y - r * 5, r * 10, r * 10);
  const disc = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  disc.addColorStop(0, "#fffdf2");
  disc.addColorStop(1, "#d6daee");
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(140,150,186,0.35)";
  for (const [cx, cy, cr] of [
    [0.3, -0.2, 0.22],
    [-0.28, 0.3, 0.16],
    [0.12, 0.48, 0.1],
    [-0.35, -0.3, 0.09],
  ]) {
    ctx.beginPath();
    ctx.arc(x + cx * r, y + cy * r, cr * r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ---- The pieces of the scene ----
function drawCarrier(ctx, x, deckY, len, sea, t, n = 0) {
  const hull = sea - deckY;
  const S = (hex) => dusk(hex, n);
  ctx.save();
  // Hull.
  const side = ctx.createLinearGradient(0, deckY, 0, sea);
  side.addColorStop(0, S("#8492a6"));
  side.addColorStop(0.5, S("#5a6678"));
  side.addColorStop(1, S("#343d4b"));
  ctx.fillStyle = side;
  ctx.beginPath();
  ctx.moveTo(x - len * 0.01, deckY);
  ctx.lineTo(x + len * 1.03, deckY);
  ctx.lineTo(x + len * 0.95, sea + 3);
  ctx.lineTo(x + len * 0.04, sea + 3);
  ctx.lineTo(x - len * 0.01, deckY + hull * 0.35);
  ctx.closePath();
  ctx.fill();
  // Sponsons and hull lines.
  ctx.fillStyle = "rgba(20,26,36,0.35)";
  ctx.fillRect(x + len * 0.08, deckY + hull * 0.34, len * 0.8, 2);
  ctx.fillRect(x + len * 0.1, deckY + hull * 0.6, len * 0.78, 2);
  for (let i = 0; i < 16; i += 1) ctx.fillRect(x + len * (0.12 + i * 0.05), deckY + hull * 0.42, len * 0.012, hull * 0.1);
  // Waterline.
  ctx.fillStyle = S("#b91c1c");
  ctx.beginPath();
  ctx.moveTo(x + len * 0.035, sea - 3);
  ctx.lineTo(x + len * 0.965, sea - 3);
  ctx.lineTo(x + len * 0.95, sea + 3);
  ctx.lineTo(x + len * 0.04, sea + 3);
  ctx.closePath();
  ctx.fill();
  // Flight deck.
  ctx.fillStyle = S("#3f4856");
  ctx.fillRect(x - len * 0.02, deckY - 5, len * 1.06, 7);
  ctx.fillStyle = S("#cbd5e1");
  ctx.fillRect(x - len * 0.02, deckY - 5, len * 1.06, 1.5);
  ctx.fillStyle = S("#fde047");
  for (let i = 0; i < 18; i += 1) ctx.fillRect(x + len * (0.02 + i * 0.055), deckY - 3, len * 0.025, 1.5);
  // Hull number.
  ctx.fillStyle = `rgba(255,255,255,${0.85 - 0.45 * n})`;
  ctx.font = `800 ${Math.round(hull * 0.3)}px Outfit, Inter, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("88", x + len * 0.88, deckY + hull * 0.5);
  // The island: tower, bridge windows, mast and a turning radar.
  const ix = x + len * 0.58;
  const iw = len * 0.1;
  const ih = hull * 1.25;
  const tower = ctx.createLinearGradient(ix, 0, ix + iw, 0);
  tower.addColorStop(0, S("#9aa7b8"));
  tower.addColorStop(1, S("#5d6878"));
  ctx.fillStyle = tower;
  ctx.fillRect(ix, deckY - 5 - ih * 0.55, iw, ih * 0.55);
  ctx.fillRect(ix + iw * 0.12, deckY - 5 - ih * 0.82, iw * 0.7, ih * 0.27);
  ctx.fillRect(ix + iw * 0.3, deckY - 5 - ih, iw * 0.34, ih * 0.18);
  ctx.fillStyle = "#fde68a";
  for (let i = 0; i < 5; i += 1) ctx.fillRect(ix + iw * (0.18 + i * 0.12), deckY - 5 - ih * 0.74, iw * 0.07, ih * 0.06);
  ctx.fillStyle = S("#1f2937");
  for (let i = 0; i < 6; i += 1) ctx.fillRect(ix + iw * (0.08 + i * 0.15), deckY - 5 - ih * 0.42, iw * 0.08, ih * 0.07);
  ctx.strokeStyle = S("#cbd5e1");
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ix + iw * 0.47, deckY - 5 - ih);
  ctx.lineTo(ix + iw * 0.47, deckY - 5 - ih * 1.4);
  ctx.moveTo(ix + iw * 0.3, deckY - 5 - ih * 1.25);
  ctx.lineTo(ix + iw * 0.64, deckY - 5 - ih * 1.25);
  ctx.stroke();
  const sweep = Math.cos(t * 2.2);
  ctx.fillStyle = S("#e2e8f0");
  ctx.fillRect(ix + iw * 0.47 - iw * 0.28 * Math.abs(sweep), deckY - 5 - ih * 1.12, iw * 0.56 * Math.abs(sweep) + 2, ih * 0.06);
  ctx.fillStyle = Math.sin(t * 5) > 0 ? "#f43f5e" : "#7f1d1d";
  ctx.beginPath();
  ctx.arc(ix + iw * 0.47, deckY - 5 - ih * 1.42, 2.5, 0, TAU);
  ctx.fill();
  // Propeller planes parked aft, small and grey in the distance.
  for (const at of [0.08, 0.17]) {
    const px = x + len * at;
    const pl = len * 0.05;
    ctx.fillStyle = S("#64748b");
    ctx.beginPath();
    ctx.ellipse(px + pl * 0.5, deckY - 8, pl * 0.5, 3.2, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px + pl * 0.1, deckY - 9);
    ctx.lineTo(px - pl * 0.02, deckY - 17);
    ctx.lineTo(px + pl * 0.12, deckY - 16);
    ctx.lineTo(px + pl * 0.3, deckY - 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = S("#475569");
    ctx.fillRect(px + pl * 0.35, deckY - 7, pl * 0.4, 2);
    ctx.fillRect(px + pl * 1.02, deckY - 13, 1.4, 10);
    ctx.fillStyle = S("#1f2937");
    ctx.beginPath();
    ctx.arc(px + pl * 0.62, deckY - 3, 2, 0, TAU);
    ctx.fill();
  }
  // At night: lit bridge windows, a floodlight on the deck, and deck-edge lights.
  if (n > 0.01) {
    ctx.globalAlpha = n * 0.7;
    ctx.drawImage(glowSprite("rgba(253,230,138,0.8)"), ix - iw * 0.2, deckY - 5 - ih * 0.95, iw * 1.4, ih * 0.45);
    const flood = ctx.createLinearGradient(0, deckY - 5 - ih * 0.6, 0, deckY);
    flood.addColorStop(0, "rgba(254,243,199,0.32)");
    flood.addColorStop(1, "rgba(254,243,199,0)");
    ctx.fillStyle = flood;
    ctx.beginPath();
    ctx.moveTo(ix, deckY - 5 - ih * 0.5);
    ctx.lineTo(ix - len * 0.22, deckY - 4);
    ctx.lineTo(ix + iw * 0.2, deckY - 4);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 15; i += 1) {
      ctx.globalAlpha = n * (0.65 + 0.35 * Math.sin(t * 3 + i));
      const lx = x + len * (0.02 + i * 0.07);
      ctx.drawImage(glowSprite(i % 2 ? "rgba(134,239,172,0.95)" : "rgba(255,255,255,0.95)"), lx - 6, deckY - 11, 12, 12);
    }
    ctx.globalAlpha = 1;
  }
  // Foam at the bow and along the waterline.
  ctx.fillStyle = `rgba(255,255,255,${0.75 - 0.35 * n})`;
  for (let i = 0; i < 9; i += 1) {
    const fx0 = x + len * (0.95 - i * 0.11) + Math.sin(t * 3 + i) * 3;
    ctx.beginPath();
    ctx.ellipse(fx0, sea + 3, len * 0.02, 2.4, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// A retro propeller plane facing right (nose at +x). `spin` is how fast the
// propeller turns (0 parked); `gear` shows the fixed landing gear.
function drawPlane(ctx, x, y, len, angle, spin, t, gear, night = 0) {
  const u = len / 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(u, u);
  const outline = "rgba(43,24,16,0.55)";
  // Far wing, seen low behind the fuselage.
  ctx.fillStyle = "#9b1c1c";
  ctx.beginPath();
  ctx.moveTo(22, 1);
  ctx.lineTo(-12, 1);
  ctx.quadraticCurveTo(-18, -3, -12, -5);
  ctx.lineTo(18, -4);
  ctx.quadraticCurveTo(26, -3, 22, 1);
  ctx.fill();
  // Tailplane (far side).
  ctx.beginPath();
  ctx.ellipse(-44, -1, 9, 2.2, 0, 0, TAU);
  ctx.fill();
  // Fin and rudder: cream with red bands.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.quadraticCurveTo(-40, -27, -50, -28);
  ctx.quadraticCurveTo(-57, -27, -55, -18);
  ctx.lineTo(-52, -3);
  ctx.closePath();
  ctx.fillStyle = "#fff1d0";
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = "#d62828";
  for (const band of [-26, -19, -12]) ctx.fillRect(-60, band, 30, 3.4);
  ctx.restore();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.quadraticCurveTo(-40, -27, -50, -28);
  ctx.quadraticCurveTo(-57, -27, -55, -18);
  ctx.lineTo(-52, -3);
  ctx.stroke();
  // Fuselage: a round-bellied racer, red over a cream belly.
  const body = ctx.createLinearGradient(0, -13, 0, 12);
  body.addColorStop(0, "#f8625a");
  body.addColorStop(0.45, "#d62828");
  body.addColorStop(1, "#8f1717");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(38, -11);
  ctx.quadraticCurveTo(6, -13, -20, -8);
  ctx.quadraticCurveTo(-44, -5, -54, -3);
  ctx.lineTo(-54, 2);
  ctx.quadraticCurveTo(-40, 5, -18, 9);
  ctx.quadraticCurveTo(10, 13, 38, 11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#fff1d0";
  ctx.beginPath();
  ctx.moveTo(40, 4);
  ctx.quadraticCurveTo(0, 6, -56, 0.5);
  ctx.lineTo(-56, 14);
  ctx.lineTo(40, 14);
  ctx.closePath();
  ctx.fill();
  // A gold flash along the side.
  ctx.strokeStyle = "#f5c242";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(34, 2.4);
  ctx.quadraticCurveTo(0, 4.4, -54, -0.6);
  ctx.stroke();
  ctx.restore();
  // Roundel.
  ctx.fillStyle = "#fff1d0";
  ctx.beginPath();
  ctx.arc(-24, -1.5, 5.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#1e3a8a";
  ctx.beginPath();
  ctx.arc(-24, -1.5, 3.4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#d62828";
  ctx.beginPath();
  ctx.arc(-24, -1.5, 1.6, 0, TAU);
  ctx.fill();
  // Engine cowling with a gold lip, and its exhaust stubs.
  const cowl = ctx.createLinearGradient(0, -13, 0, 13);
  cowl.addColorStop(0, "#4b5563");
  cowl.addColorStop(0.5, "#1f2937");
  cowl.addColorStop(1, "#111827");
  ctx.fillStyle = cowl;
  ctx.beginPath();
  ctx.moveTo(30, -11.5);
  ctx.lineTo(46, -12.5);
  ctx.quadraticCurveTo(51, 0, 46, 12.5);
  ctx.lineTo(30, 11.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f5c242";
  ctx.beginPath();
  ctx.moveTo(45, -12.6);
  ctx.quadraticCurveTo(52, 0, 45, 12.6);
  ctx.lineTo(48.5, 11.4);
  ctx.quadraticCurveTo(54, 0, 48.5, -11.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#6b7280";
  for (const ex of [27, 22, 17]) ctx.fillRect(ex, 5.5, 3.4, 2.2);
  // Bubble canopy with the pilot inside.
  const glass = ctx.createLinearGradient(0, -24, 0, -10);
  glass.addColorStop(0, "rgba(224,242,254,0.95)");
  glass.addColorStop(1, "rgba(56,189,248,0.75)");
  ctx.fillStyle = "#3f2a1d";
  ctx.beginPath();
  ctx.arc(4, -15, 4.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#f5c242";
  ctx.fillRect(4, -16.6, 4.4, 2.2);
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-8, -10.5);
  ctx.quadraticCurveTo(-4, -24, 8, -23.5);
  ctx.quadraticCurveTo(18, -22, 22, -11.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(43,24,16,0.7)";
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(7, -23.4);
  ctx.lineTo(8, -11);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.beginPath();
  ctx.ellipse(1, -19, 4, 1.4, -0.5, 0, TAU);
  ctx.fill();
  // Near wing (rounded tip) and near tailplane.
  const wing = ctx.createLinearGradient(0, 3, 0, 13);
  wing.addColorStop(0, "#f05248");
  wing.addColorStop(1, "#a51d1d");
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(24, 4);
  ctx.lineTo(-10, 4);
  ctx.quadraticCurveTo(-20, 8, -12, 12.5);
  ctx.lineTo(16, 12);
  ctx.quadraticCurveTo(30, 9, 24, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.fillStyle = "#fff1d0";
  ctx.fillRect(-9, 9.2, 22, 1.8);
  ctx.fillStyle = "#b91c1c";
  ctx.beginPath();
  ctx.ellipse(-45, 2.5, 11, 2.6, 0.04, 0, TAU);
  ctx.fill();
  // Fixed landing gear: spatted wheels under the wing and a tail wheel.
  if (gear) {
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(10, 11);
    ctx.lineTo(13, 19);
    ctx.moveTo(-49, 2);
    ctx.lineTo(-50, 6);
    ctx.stroke();
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(13, 20.5, 4.8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#9ca3af";
    ctx.beginPath();
    ctx.arc(13, 20.5, 1.8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#d62828";
    ctx.beginPath();
    ctx.moveTo(6, 19);
    ctx.quadraticCurveTo(13, 12, 20, 19);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(-50, 7.2, 2.2, 0, TAU);
    ctx.fill();
  }
  // Spinner and propeller: two blades at rest, a blurred disc when it spins.
  if (spin > 0.05) {
    ctx.fillStyle = `rgba(226,232,240,${0.16 + 0.1 * Math.min(1, spin)})`;
    ctx.beginPath();
    ctx.ellipse(53, 0, 3.2, 25, 0, 0, TAU);
    ctx.fill();
    const turn = t * 70 * spin;
    ctx.strokeStyle = "rgba(51,65,85,0.55)";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(53, -25 * Math.cos(turn));
    ctx.lineTo(53, 25 * Math.cos(turn));
    ctx.stroke();
  } else {
    ctx.fillStyle = "#374151";
    ctx.beginPath();
    ctx.ellipse(53, -12, 1.8, 12, 0.06, 0, TAU);
    ctx.ellipse(53, 12, 1.8, 12, 0.06, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#f5c242";
    ctx.fillRect(51.6, -24.5, 2.8, 3);
    ctx.fillRect(51.6, 21.5, 2.8, 3);
  }
  ctx.fillStyle = "#e5e7eb";
  ctx.beginPath();
  ctx.moveTo(50, -5);
  ctx.quadraticCurveTo(60, -2, 61, 0);
  ctx.quadraticCurveTo(60, 2, 50, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#d62828";
  ctx.fillRect(49.4, -5, 2, 10);
  // Navigation lights after dark: red on the wingtip, a white tail light, a blinking beacon.
  if (night > 0.01) {
    ctx.globalAlpha = night;
    ctx.drawImage(glowSprite("rgba(248,113,113,0.95)"), -22, 2, 18, 18);
    ctx.drawImage(glowSprite("rgba(255,255,255,0.9)"), -62, -32, 14, 14);
    ctx.globalAlpha = night * (Math.sin(t * 9) > 0.6 ? 1 : 0.15);
    ctx.drawImage(glowSprite("rgba(253,224,71,0.95)"), -10, -21, 16, 16);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// A missile hanging still in the sky, nose towards the plane, with a slow
// red warning glow. It does not move: the plane flies into it.
function drawMissile(ctx, x, y, len, t, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha * (0.55 + 0.25 * Math.sin(t * 5 + x * 0.02));
  const r = len * 0.75;
  ctx.drawImage(glowSprite("rgba(239,68,68,0.9)"), x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = alpha;
  ctx.translate(x, y + Math.sin(t * 2.2 + x * 0.03) * 2.5);
  ctx.rotate(-0.12);
  // Tail fins.
  ctx.fillStyle = "#475569";
  ctx.beginPath();
  ctx.moveTo(len * 0.3, -len * 0.07);
  ctx.lineTo(len * 0.52, -len * 0.22);
  ctx.lineTo(len * 0.52, -len * 0.07);
  ctx.closePath();
  ctx.moveTo(len * 0.3, len * 0.07);
  ctx.lineTo(len * 0.52, len * 0.22);
  ctx.lineTo(len * 0.52, len * 0.07);
  ctx.closePath();
  ctx.fill();
  // Body.
  const body = ctx.createLinearGradient(0, -len * 0.075, 0, len * 0.075);
  body.addColorStop(0, "#f8fafc");
  body.addColorStop(0.5, "#cbd5e1");
  body.addColorStop(1, "#64748b");
  ctx.fillStyle = body;
  ctx.fillRect(-len * 0.3, -len * 0.075, len * 0.82, len * 0.15);
  // Nose cone.
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(-len * 0.52, 0);
  ctx.quadraticCurveTo(-len * 0.42, -len * 0.075, -len * 0.3, -len * 0.075);
  ctx.lineTo(-len * 0.3, len * 0.075);
  ctx.quadraticCurveTo(-len * 0.42, len * 0.075, -len * 0.52, 0);
  ctx.fill();
  // Warning bands and the dark nozzle.
  ctx.fillStyle = "#facc15";
  ctx.fillRect(-len * 0.2, -len * 0.075, len * 0.06, len * 0.15);
  ctx.fillRect(-len * 0.08, -len * 0.075, len * 0.06, len * 0.15);
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(len * 0.5, -len * 0.05, len * 0.05, len * 0.1);
  ctx.restore();
}

// A bonus hanging in the sky: a glow, a slow burst of rays and its figure.
function drawBonus(ctx, x, y, key, size, t, alpha = 1) {
  const look = lookOf(key);
  ctx.save();
  ctx.globalAlpha = alpha;
  const r = size * 0.5;
  ctx.drawImage(glowSprite(look.glow), x - r * 1.5, y - r * 1.5, r * 3, r * 3);
  ctx.translate(x, y);
  ctx.save();
  ctx.rotate(t * 0.6 + x * 0.01);
  ctx.fillStyle = key.startsWith("x") ? "rgba(253,224,71,0.7)" : "rgba(255,255,255,0.7)";
  for (let i = 0; i < 10; i += 1) {
    ctx.rotate(TAU / 10);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.5);
    ctx.lineTo(r * 0.11, -r * (1.05 + 0.1 * Math.sin(t * 4 + i)));
    ctx.lineTo(-r * 0.11, -r * 1.05);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.font = `900 ${Math.round(size * 0.62)}px Outfit, Inter, system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = size * 0.14;
  ctx.strokeStyle = key.startsWith("x") ? "#7c2d12" : "#0b2a6b";
  const text = key.startsWith("x") ? `×${key.slice(1)}` : key.slice(1);
  ctx.strokeText(text, 0, 1);
  ctx.fillStyle = key.startsWith("x") ? "#fef08a" : "#ffffff";
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

// What flies past off the plane's route: bonuses and missiles as scenery.
const sceneryOf = (flight) => {
  const rand = seeded(13 + flight.path.length * 977 + Math.round(flight.path.reduce((sum, step) => sum + step.value, 0) * 100));
  const keys = ["+1", "+1", "+2", "+5", "+10", "x2", "x3", "x4", "x5", "missile", "missile", "missile"];
  const list = [];
  for (let i = 0; i < flight.path.length * 2 + 4; i += 1) {
    const at = 0.9 + rand() * (flight.path.length + 0.6);
    const near = clamp(Math.floor(at - FIRST_AT), 0, flight.path.length - 1);
    const path = levelOf(near > 0 ? flight.path[near - 1].value : 1);
    const away = 0.2 + rand() * 0.5;
    const level = path + (path > 0.6 || (path > 0.35 && rand() < 0.5) ? -away : away);
    // Missiles come late in a flight, like the ones that matter.
    const key = keys[Math.floor(rand() * keys.length)];
    if (key === "missile" && at < flight.path.length * 0.45) continue;
    list.push({ at, level: clamp(level, 0.04, 1.02), key });
  }
  return list;
};

/**
 * The sea, the carriers and the flight, drawn on a canvas. `flight` is
 * `{ path, landed, stepMs, startedAt, amount }`; `night` turns the scene
 * towards night (it fades over a few seconds); `onPick(i)`,
 * `onTick({ altitude, distance })` and `onEnd()` report its progress.
 */
function Stage({ flight, night, onPick, onTick, onEnd }) {
  const canvasRef = useRef(null);
  const live = useRef({ flight: null, onPick, onTick, onEnd });
  live.current.onPick = onPick;
  live.current.onTick = onTick;
  live.current.onEnd = onEnd;
  live.current.night = night;
  if (live.current.flight !== flight) {
    live.current.fade = live.current.flight && !flight ? performance.now() : 0;
    live.current.flight = flight;
    live.current.scenery = flight ? sceneryOf(flight) : [];
    live.current.picked = -1;
    live.current.ended = false;
    live.current.down = null;
    live.current.stop = null;
    live.current.ticked = 0;
    live.current.tally = [];
    live.current.pops = [];
    live.current.touched = false;
    live.current.bounces = 0;
    live.current.resting = false;
    live.current.glide = null;
    live.current.smokeUntil = 0;
    live.current.hurt = 0;
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let frame;
    let w = 0;
    let h = 0;
    let drift = 0;
    // The plane's height (0 on the deck, 1 near the top) moves like a body on a spring:
    // `vel` is how fast it climbs, `tilt` a wobble on top of its pitch.
    let level = 0;
    let vel = 0;
    let angle = 0;
    let tilt = 0;
    let tiltV = 0;
    // The second carrier dips when the plane lands on it and rocks back.
    let shipY = 0;
    let shipV = 0;
    let shake = 0;
    // 0 day ... 1 night, eased towards the wanted theme.
    let mix = live.current.night ? 1 : 0;
    let last = performance.now();
    const particles = [];
    const emit = (p) => particles.length < 700 && particles.push({ vx: 0, vy: 0, g: 0, size: 3, life: 0.6, age: 0, ...p });
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    // A missile hit: a white flash, a shockwave, fire, flying pieces and smoke.
    const explode = (x, y, J, worldSpeed) => {
      emit({ kind: "flash", x, y, size: J * 0.4, grow: J * 2.2, life: 0.3 });
      emit({ kind: "ring", x, y, size: 4, grow: J * 1.6, life: 0.5, width: 6, colour: "rgba(255,196,110,0.95)" });
      emit({ kind: "ring", x, y, size: 2, grow: J * 0.9, life: 0.35, width: 3, colour: "rgba(255,255,255,0.9)" });
      for (let k = 0; k < 30; k += 1) {
        const a = Math.random() * TAU;
        const v = 70 + Math.random() * 320;
        emit({ x, y, vx: Math.cos(a) * v - worldSpeed * 0.25, vy: Math.sin(a) * v, size: 3 + Math.random() * 6, life: 0.3 + Math.random() * 0.45, colour: ["#fff7ed", "#fde047", "#fb923c", "#ef4444"][k % 4] });
      }
      for (let k = 0; k < 14; k += 1) {
        const a = -Math.PI * (0.1 + Math.random() * 0.8);
        const v = 140 + Math.random() * 260;
        emit({ kind: "debris", x, y, vx: Math.cos(a) * v - worldSpeed * 0.3, vy: Math.sin(a) * v, g: 620, size: 2 + Math.random() * 2.6, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 22, life: 0.9 + Math.random() * 0.5, colour: ["#e5e7eb", "#dc2626", "#475569", "#facc15"][k % 4] });
      }
      for (let k = 0; k < 14; k += 1) emit({ x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 16, vx: -worldSpeed * 0.45 + (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40, size: 7 + Math.random() * 8, life: 0.9 + Math.random() * 0.6, colour: "rgba(51,65,85,0.45)" });
    };
    // A bonus picked up: a ring in its colour and sparkles thrown upward.
    const collect = (x, y, key, size) => {
      const gold = key.startsWith("x");
      emit({ kind: "flash", x, y, size: size * 0.3, grow: size * 1.2, life: 0.22 });
      emit({ kind: "ring", x, y, size: size * 0.3, grow: size * 1.1, life: 0.42, width: 4, colour: gold ? "rgba(253,224,71,0.95)" : "rgba(191,219,254,0.95)" });
      for (let k = 0; k < 18; k += 1) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
        const v = 80 + Math.random() * 200;
        emit({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 260, size: 2 + Math.random() * 2.6, life: 0.5 + Math.random() * 0.4, colour: gold ? "#fde047" : k % 2 ? "#bfdbfe" : "#ffffff" });
      }
    };

    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      const state = live.current;
      const f = state.flight;
      mix += clamp((state.night ? 1 : 0) - mix, -dt / 3.2, dt / 3.2);
      const n = mix * mix * (3 - 2 * mix);
      const sea = h * 0.84;
      const J = clamp(h * 0.2, 46, 112); // the plane's length
      const C = clamp(w * 0.82, 380, 980); // a carrier's length
      const hull = clamp(h * 0.1, 30, 64);
      const deck = sea - hull;
      const gap = Math.max(170, w * 0.3);
      const jetX = w * 0.3;
      const onDeck = deck - 5 - J * 0.25;
      const yOf = (lv) => lerp(onDeck, h * 0.24, lv); // the top stays clear of the title bar, jumps included
      const size = clamp(h * 0.125, 32, 66);
      const missileLen = clamp(h * 0.15, 40, 90);
      const worldSpeed = f ? gap / (f.stepMs / 1000) : 0;
      // Both carriers ride the swell, out of step.
      const bobHome = Math.sin(t * 1.25) * 1.4;
      const bobAway = Math.sin(t * 1.25 + 1.7) * 1.4;

      // Where the plane is along its route (in steps), and what it has met.
      let s = 0;
      let haul = 1;
      let phase = "parked";
      if (f) {
        const n0 = f.path.length;
        const run = f.stepMs * 0.8;
        const tau = Math.max(0, now - f.startedAt);
        s = tau < run ? 0.4 * (tau / run) ** 2 : 0.4 + (tau - run) / f.stepMs;
        const deckAt = FIRST_AT + n0 - 1 + DECK_AFTER;
        const met = clamp(Math.floor(s - FIRST_AT) + 1, 0, n0) - 1;
        if (met > state.picked) {
          for (let i = state.picked + 1; i <= met; i += 1) {
            const step = f.path[i];
            const look = lookOf(step.key);
            state.tally.unshift({ text: look.text, colour: look.colour, at: now });
            state.tally.length = Math.min(state.tally.length, 6);
            const x = jetX + J * 0.3;
            const y = yOf(levelOf(i ? f.path[i - 1].value : 1));
            if (step.key === "missile") {
              explode(x, y, J, worldSpeed);
              state.smokeUntil = now + 1500;
              state.hurt = now;
              shake = 15;
              vel -= 1.15;
              tiltV += 8;
            } else {
              collect(x, y, step.key, size);
              state.pops.push({ key: step.key, at: now, s0: FIRST_AT + i, y });
              vel += step.key.startsWith("x") ? 0.8 : 0.55;
              tiltV -= 4;
            }
            state.onPick(i);
          }
          state.picked = met;
        }
        haul = met >= 0 ? f.path[met].value : 1;
        phase = s < 0.4 ? "rolling" : "flying";
        if (f.landed) {
          if (s >= deckAt) {
            state.stop ??= now;
            const k = clamp((now - state.stop) / 800, 0, 1);
            s = deckAt + (0.26 * C * (1 - (1 - k) ** 2)) / gap;
            phase = "landed";
            if (!state.touched) {
              state.touched = true;
              vel = Math.min(vel, -0.6);
            }
            if (k >= 1 && !state.ended) {
              state.ended = true;
              state.onEnd();
            }
          } else if (s > deckAt - 1.6) {
            // A straight glide from wherever it is down to the deck, reached right at touchdown.
            phase = "approach";
            state.glide ??= { from: level, s0: s };
          }
        } else if (s > deckAt - 1.8) {
          // Well short of the second carrier: it goes down over open water and the sea stops there.
          phase = "down";
          state.down ??= { s, y: yOf(level), angle: angle + tilt };
          s = Math.min(s, state.down.s + 0.6);
        }
        drift = s * gap;
      } else drift += dt * 14;

      ctx.save();
      if (shake > 0.3) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        shake *= Math.exp(-dt * 8);
      }

      // Sky, stars, the sun setting and the moon rising.
      const sky = ctx.createLinearGradient(0, 0, 0, sea);
      [0, 0.5, 0.86, 1].forEach((at, i) => sky.addColorStop(at, mixHex(DAY.sky[i], NIGHT.sky[i], n)));
      ctx.fillStyle = sky;
      ctx.fillRect(-20, -20, w + 40, sea + 30);
      if (n > 0.01) {
        ctx.fillStyle = "#ffffff";
        for (const star of STARS) {
          ctx.globalAlpha = n * (0.35 + 0.65 * Math.sin(t * 1.7 + star.phase) ** 2);
          ctx.fillRect(star.x * w, star.y * sea, star.r, star.r);
        }
        ctx.globalAlpha = 1;
      }
      const sunX = w * 0.8;
      const sunY = lerp(sea - h * 0.12, sea + h * 0.1, n);
      if (n < 0.99) {
        ctx.globalAlpha = 0.75 * (1 - n);
        ctx.drawImage(glowSprite("rgba(255,236,170,0.9)"), sunX - h * 0.34, sunY - h * 0.34, h * 0.68, h * 0.68);
        ctx.globalAlpha = 1;
        ctx.fillStyle = mixHex("#fff7d6", "#ff8a4c", n);
        ctx.beginPath();
        ctx.arc(sunX, sunY, h * 0.055, 0, TAU);
        ctx.fill();
      }
      const moonX = w * 0.72;
      const moonY = lerp(sea + h * 0.14, h * 0.21, n);
      if (n > 0.01) drawMoon(ctx, moonX, moonY, h * 0.05, n);
      for (const cloud of CLOUDS) {
        const cw = clamp(w * 0.26, 150, 300) * cloud.scale * CLOUD_WIDTH[cloud.layer];
        const span = Math.max(w + 400, 2900);
        const cx = ((((cloud.x - drift * CLOUD_SPEED[cloud.layer] - t * CLOUD_IDLE[cloud.layer]) % span) + span) % span) - 300;
        if (cx > w + 20) continue;
        const cy = cloud.y * sea * 0.92;
        const ch = cw * (120 / 320);
        const alpha = CLOUD_ALPHA[cloud.layer];
        if (n < 0.99) {
          ctx.globalAlpha = alpha * (1 - n);
          ctx.drawImage(cloudSprite(cloud.seed, false), cx, cy, cw, ch);
        }
        if (n > 0.01) {
          ctx.globalAlpha = alpha * n * 0.85;
          ctx.drawImage(cloudSprite(cloud.seed, true), cx, cy, cw, ch);
        }
      }
      ctx.globalAlpha = 1;

      // The sea: a rolling surface, depth, light broken on the water, and chop.
      const waveAt = (x) => sea + Math.sin((x + drift) * 0.016 + t * 1.5) * 3.2 + Math.sin((x + drift * 0.85) * 0.041 - t * 2.2) * 1.5;
      const surface = (lift) => {
        for (let x = -20; x <= w + 28; x += 8) {
          if (x === -20) ctx.moveTo(x, waveAt(x) + lift);
          else ctx.lineTo(x, waveAt(x) + lift);
        }
      };
      const seaTop = mixHex(DAY.sea[0], NIGHT.sea[0], n);
      const water = ctx.createLinearGradient(0, sea - 6, 0, h);
      water.addColorStop(0, seaTop);
      water.addColorStop(0.35, mixHex(DAY.sea[1], NIGHT.sea[1], n));
      water.addColorStop(1, mixHex(DAY.sea[2], NIGHT.sea[2], n));
      ctx.fillStyle = water;
      ctx.beginPath();
      surface(0);
      ctx.lineTo(w + 28, h + 20);
      ctx.lineTo(-20, h + 20);
      ctx.closePath();
      ctx.fill();
      const lightX = lerp(sunX, moonX, n);
      for (let row = 0; row < 9; row += 1) {
        const y = sea + 5 + (row * (h - sea)) / 9;
        const half = h * (0.03 + row * 0.014) * (0.65 + 0.35 * Math.sin(t * 2.6 + row * 1.7));
        ctx.fillStyle = `rgba(${Math.round(lerp(255, 214, n))},${Math.round(lerp(236, 224, n))},${Math.round(lerp(170, 255, n))},${0.26 - row * 0.016})`;
        ctx.fillRect(lightX - half + Math.sin(t * 1.8 + row) * 5, y, half * 2, 1.6 + row * 0.35);
      }
      for (let row = 0; row < 6; row += 1) {
        const y0 = sea + 8 + (row * (h - sea - 8)) / 6;
        ctx.strokeStyle = `rgba(255,255,255,${(0.12 + row * 0.035) * (1 - 0.45 * n)})`;
        ctx.lineWidth = 1 + row * 0.35;
        ctx.beginPath();
        for (let i = 0; i < 14; i += 1) {
          const span = w + 120;
          const x = ((((i * 173 + row * 61 - drift * (0.5 + row * 0.12) - t * 6) % span) + span) % span) - 60;
          const len = 14 + ((i * 7 + row * 5) % 24) + row * 3;
          const y = y0 + Math.sin(t * 2 + i + row) * (1.2 + row * 0.4);
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + len / 2, y - 2 - row * 0.6, x + len, y);
        }
        ctx.stroke();
      }

      // The carriers: the one it leaves, and the one it is trying to reach.
      const homeX = jetX - C * 0.5 - drift;
      if (!f || homeX + C * 1.1 > -40) drawCarrier(ctx, f ? homeX : jetX - C * 0.5, deck + bobHome, C, sea + bobHome, t, n);
      if (f) {
        const deckAt = FIRST_AT + f.path.length - 1 + DECK_AFTER;
        const awayX = jetX + deckAt * gap - C * 0.22 - drift;
        if (awayX < w + 60) drawCarrier(ctx, awayX, deck + bobAway + shipY, C, sea + bobAway + shipY, t, n);
      }
      // Water lapping over the hulls, and the foam line of the surface.
      ctx.fillStyle = seaTop;
      ctx.beginPath();
      surface(1.5);
      ctx.lineTo(w + 28, sea + 7);
      ctx.lineTo(-20, sea + 7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.42 * (1 - 0.4 * n)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      surface(1.5);
      ctx.stroke();

      // What is in the sky: scenery first (fainter), then what lies in its path.
      if (f) {
        for (const item of state.scenery) {
          const x = jetX + (item.at - s) * gap;
          if (item.key === "missile") {
            if (x > -80 && x < w + 80) drawMissile(ctx, x, yOf(item.level), missileLen * 0.8, t, 0.6);
          } else if (x > -60 && x < w + 60) drawBonus(ctx, x, yOf(item.level) + Math.sin(t * 2 + item.at * 5) * 4, item.key, size * 0.82, t, 0.6);
        }
        f.path.forEach((step, i) => {
          if (i <= state.picked) return;
          const y = yOf(levelOf(i ? f.path[i - 1].value : 1));
          const x = jetX + J * 0.3 + (FIRST_AT + i - s) * gap;
          if (x > w + 80) return;
          if (step.key === "missile") drawMissile(ctx, x, y, missileLen, t);
          else drawBonus(ctx, x, y + Math.sin(t * 3 + i) * 3, step.key, size, t);
        });
        // Bonuses just picked up swell and fade where they were.
        state.pops = state.pops.filter((pop) => now - pop.at < 380);
        for (const pop of state.pops) {
          const q = (now - pop.at) / 380;
          drawBonus(ctx, jetX + J * 0.3 + (pop.s0 - s) * gap, pop.y - q * 14, pop.key, size * (1 + q * 0.9), t, (1 - q) ** 1.4);
        }
      }

      // The plane: parked, rolling, flying with its haul, coming in to land, or going down.
      let jetY = onDeck;
      let burner = 0;
      let visible = true;
      let gear = true;
      tiltV += (-90 * tilt - 7 * tiltV) * dt;
      tilt += tiltV * dt;
      if (phase === "down") {
        const q = clamp((s - state.down.s) / 0.6, 0, 1);
        const splashY = waveAt(jetX);
        jetY = lerp(state.down.y, splashY, q * (0.35 + 0.65 * q));
        angle = lerp(state.down.angle, 0.85, clamp(q * 1.6, 0, 1));
        tilt = 0;
        gear = false;
        if (Math.random() < 0.6) emit({ x: jetX - J * 0.5, y: jetY, vx: -80 - Math.random() * 60, vy: -20 + Math.random() * 20, size: 8 + Math.random() * 8, life: 0.7, colour: "rgba(51,65,85,0.55)" });
        if (q > 0.995) {
          visible = false;
          if (!state.ended) {
            state.ended = true;
            shake = 8;
            emit({ kind: "ring", x: jetX, y: splashY, size: 6, grow: J * 1.2, life: 0.6, width: 3, colour: "rgba(255,255,255,0.8)", flat: true });
            for (let k = 0; k < 46; k += 1) emit({ x: jetX + (Math.random() - 0.5) * J, y: splashY, vx: (Math.random() - 0.5) * 220, vy: -120 - Math.random() * 330, g: 620, size: 3 + Math.random() * 5, life: 0.8 + Math.random() * 0.6, colour: "rgba(255,255,255,0.9)" });
            state.onEnd();
          }
        }
      } else {
        const ride = phase === "landed" ? bobAway + shipY : phase === "parked" || phase === "rolling" ? bobHome : 0;
        if (phase === "flying" || phase === "approach") {
          // Pulled towards the height of its haul (or along the glide to the deck) with a little give.
          const deckAt = FIRST_AT + f.path.length - 1 + DECK_AFTER;
          const target = phase === "flying" ? levelOf(haul) : state.glide.from * clamp((deckAt - s) / (deckAt - state.glide.s0), 0, 1);
          const [pull, damp] = phase === "flying" ? [30, 8.5] : [60, 14];
          vel += (pull * (target - level) - damp * vel) * dt;
          level += vel * dt;
        } else if (phase === "landed") {
          // Drops onto the deck and bounces twice (each touch kicks the carrier down), then rests.
          if (!state.resting) {
            vel -= 7.5 * dt;
            level += vel * dt;
            if (level <= 0) {
              level = 0;
              const hit = -vel;
              if (state.bounces < 2 && hit > 0.12) {
                state.bounces += 1;
                vel = state.bounces === 1 ? 0.6 : hit * 0.38;
                shipV += state.bounces === 1 ? 70 : 30;
                tiltV += state.bounces === 1 ? 1.6 : 0.6;
                shake = Math.max(shake, state.bounces === 1 ? 5 : 2);
                for (let k = 0; k < (state.bounces === 1 ? 10 : 5); k += 1) emit({ x: jetX + J * (k % 2 ? 0.13 : -0.48), y: onDeck + J * 0.25 + ride, vx: -30 - Math.random() * 90, vy: -10 - Math.random() * 40, size: 3 + Math.random() * 3, life: 0.5 + Math.random() * 0.4, colour: "rgba(226,232,240,0.55)" });
              } else {
                vel = 0;
                state.resting = true;
              }
            }
          }
        } else {
          // On the first carrier: level, and any wobble left from the last flight settles at once.
          level = 0;
          vel = 0;
          tilt *= Math.exp(-dt * 10);
          tiltV *= Math.exp(-dt * 10);
        }
        const pitch = phase === "flying" || phase === "approach" ? clamp(-vel * 0.7, -0.55, 0.55) - 0.03 : phase === "landed" && level > 0.002 ? -0.06 : 0;
        angle = phase === "parked" ? 0 : lerp(angle, pitch, 1 - Math.exp(-dt * 9));
        jetY = yOf(level) + ride + (phase === "flying" ? Math.sin(t * 3.4) * 1.6 : 0);
        burner = phase === "flying" ? 1 : phase === "rolling" ? 1.3 : phase === "approach" ? 0.5 : phase === "landed" ? 0.2 : 0;
        gear = phase !== "flying";
        if (phase === "flying" && Math.random() < 0.5) emit({ x: jetX - J * 0.6, y: jetY, vx: -160 - Math.random() * 80, vy: (Math.random() - 0.5) * 20, size: 2.5 + Math.random() * 2.5, life: 0.5, colour: "rgba(255,255,255,0.35)" });
        // Hit by a missile: it trails smoke and sparks for a while.
        if (now < state.smokeUntil && phase !== "landed") {
          const left = (state.smokeUntil - now) / 1500;
          if (Math.random() < 0.8) emit({ x: jetX - J * 0.35, y: jetY - J * 0.05, vx: -worldSpeed * 0.5 - Math.random() * 40, vy: -15 - Math.random() * 25, size: 4 + Math.random() * 5 * left, life: 0.7 + left * 0.5, colour: `rgba(40,44,56,${0.35 + 0.3 * left})` });
          if (Math.random() < 0.35 * left) emit({ x: jetX - J * 0.3, y: jetY, vx: -worldSpeed * 0.3 - Math.random() * 60, vy: (Math.random() - 0.5) * 50, size: 1.5 + Math.random() * 2, life: 0.35, colour: Math.random() < 0.5 ? "#fb923c" : "#fde047" });
        }
      }
      shipV += (-70 * shipY - 4.5 * shipV) * dt;
      shipY += shipV * dt;
      if (visible) {
        drawPlane(ctx, jetX, jetY, J, angle + tilt, burner, t, gear, n);
        // Its haul, and what it has just met, stacked above it.
        if (f && phase !== "landed") {
          const big = Math.round(clamp(h * 0.052, 14, 28));
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.lineJoin = "round";
          ctx.font = `900 ${big}px Outfit, Inter, system-ui, sans-serif`;
          const label = `₹${(Math.floor(haul * f.amount * 100 + 1e-6) / 100).toFixed(2)}`;
          ctx.lineWidth = 4;
          ctx.strokeStyle = "rgba(8,20,50,0.9)";
          ctx.strokeText(label, jetX, jetY - J * 0.35 - big * 0.6);
          ctx.fillStyle = "#fde047";
          ctx.fillText(label, jetX, jetY - J * 0.35 - big * 0.6);
          ctx.font = `900 ${Math.round(big * 0.92)}px Outfit, Inter, system-ui, sans-serif`;
          state.tally.forEach((item, i) => {
            const age = (now - item.at) / 1000;
            if (age > 2.6) return;
            ctx.globalAlpha = clamp(2.6 - age, 0, 1) * (1 - i * 0.12);
            const ty = jetY - J * 0.35 - big * 1.7 - i * big * 1.05 - Math.min(1, age * 4) * 4;
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = "rgba(8,20,50,0.9)";
            ctx.strokeText(item.text, jetX, ty);
            ctx.fillStyle = item.colour;
            ctx.fillText(item.text, jetX, ty);
          });
          ctx.globalAlpha = 1;
        }
      }

      // Sparks, smoke, debris, shockwaves and spray.
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          particles.splice(i, 1);
          continue;
        }
        const q = p.age / p.life;
        p.vy += p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === "ring") {
          ctx.globalAlpha = 1 - q;
          ctx.strokeStyle = p.colour;
          ctx.lineWidth = Math.max(0.5, p.width * (1 - q));
          ctx.beginPath();
          const r = p.size + p.grow * (1 - (1 - q) ** 3);
          ctx.ellipse(p.x, p.y, r, p.flat ? r * 0.25 : r, 0, 0, TAU);
          ctx.stroke();
        } else if (p.kind === "flash") {
          ctx.globalAlpha = (1 - q) ** 1.5;
          const r = p.size + p.grow * q;
          ctx.drawImage(glowSprite("rgba(255,244,214,1)"), p.x - r, p.y - r, r * 2, r * 2);
        } else if (p.kind === "debris") {
          p.rot += p.vr * dt;
          ctx.globalAlpha = 1 - q * q;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.colour;
          ctx.fillRect(-p.size, -p.size * 0.4, p.size * 2, p.size * 0.8);
          ctx.restore();
        } else {
          ctx.globalAlpha = 1 - q;
          ctx.fillStyle = p.colour;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 + p.age), 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // A red edge for a moment after a missile hit.
      if (state.hurt) {
        const k = 1 - (now - state.hurt) / 650;
        if (k > 0) {
          const edge = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
          edge.addColorStop(0, "rgba(239,68,68,0)");
          edge.addColorStop(1, `rgba(239,68,68,${0.45 * k})`);
          ctx.fillStyle = edge;
          ctx.fillRect(0, 0, w, h);
        } else state.hurt = 0;
      }

      // Back to the first carrier with a quick fade.
      if (state.fade) {
        const k = 1 - (now - state.fade) / 450;
        if (k > 0) {
          ctx.fillStyle = `rgba(6,20,48,${k})`;
          ctx.fillRect(0, 0, w, h);
        } else state.fade = 0;
      }

      if (f && now - state.ticked > 110) {
        state.ticked = now;
        state.onTick({ altitude: Math.max(0, ((onDeck - jetY) / h) * 320), distance: s * 120 });
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />;
}

// Carrier Ace: one press launches the plane. Points add to its haul,
// multipliers multiply it, missiles halve it; land on the second carrier
// and the haul is paid.
export default function CarrierAcePage() {
  const game = useArcade("carrierace");
  const instant = useInstant(game);
  const { data: profile } = useBalancePolling();
  const soundOn = useSoundStore((state) => state.soundOn);
  const toggleSound = useSoundStore((state) => state.toggleSound);
  const info = game.config?.info;
  const [amount, setAmount] = useState(10);
  const [flight, setFlight] = useState(null);
  const [haul, setHaul] = useState(1);
  const [meters, setMeters] = useState({ altitude: 0, distance: 0 });
  const [outcome, setOutcome] = useState(null); // { landed, haul, payout }
  const [history, setHistory] = useState([]);
  const [speed, setSpeed] = useState(1);
  const [auto, setAuto] = useState(false);
  const [result, showResult] = useFlash(2300);
  const round = useRef(null); // the settled flight being shown
  const engine = useRef(null);
  const autoRef = useRef(false);
  const again = useRef(null);
  const alive = useRef(true);
  // Day or night, picked at random on each visit; it turns after every few flights.
  const [night, setNight] = useState(() => Math.random() < 0.5);
  const turnIn = useRef(2 + Math.floor(Math.random() * 3));

  const limits = game.config && info ? { ...game.config, max_bet: Math.max(game.config.min_bet, Math.min(game.config.max_bet, Math.floor(game.config.max_win / info.cap))) } : game.config;
  useEffect(() => {
    if (game.config) setAmount((a) => Math.max(a, game.config.min_bet));
  }, [game.config]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      autoRef.current = false;
      engine.current?.stop?.(0.1);
      if (round.current) instant.shown();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fly = async () => {
    if (flight || instant.busy) return;
    const data = await instant.play({ amount });
    if (!data || !alive.current) {
      autoRef.current = false;
      setAuto(false);
      return;
    }
    round.current = data;
    setHaul(1);
    setOutcome(null);
    sfx.whoosh();
    engine.current = loops.engine();
    setFlight({ path: data.path, landed: data.landed, stepMs: STEP_MS[speed], startedAt: performance.now() + 120, amount });
  };
  again.current = fly;

  const onPick = (i) => {
    const step = round.current?.path[i];
    if (!step) return;
    setHaul(step.value);
    engine.current?.set?.(1 + Math.min(1.2, Math.log(1 + step.value) / 4));
    if (step.key === "missile") sfx.boom();
    else if (step.key.startsWith("x")) sfx.gem();
    else sfx.coin();
  };
  const onEnd = () => {
    const data = round.current;
    if (!data) return;
    round.current = null;
    engine.current?.stop?.(0.4);
    engine.current = null;
    setOutcome({ landed: data.landed, haul: data.haul, payout: data.payout });
    setHistory((list) => [{ landed: data.landed, haul: data.haul }, ...list].slice(0, 16));
    if (data.landed) showResult({ win: data.payout, multiplier: data.haul });
    else sfx.crash();
    instant.shown();
    setTimeout(
      () => {
        if (!alive.current) return;
        setFlight(null);
        setHaul(1);
        setOutcome(null);
        setMeters({ altitude: 0, distance: 0 });
        turnIn.current -= 1;
        if (turnIn.current <= 0) {
          turnIn.current = 3 + Math.floor(Math.random() * 3);
          setNight((value) => !value);
        }
        if (autoRef.current) setTimeout(() => autoRef.current && again.current?.(), 420);
      },
      data.landed ? 2100 : 1500,
    );
  };
  const toggleAuto = () => {
    autoRef.current = !autoRef.current;
    setAuto(autoRef.current);
    if (autoRef.current && !flight) fly();
  };

  const shownHaul = outcome ? outcome.haul : haul;
  const flying = Boolean(flight);

  const cabinet = (
    <section
      className="relative overflow-hidden rounded-[26px] border-2 bg-[#06183a]"
      style={{
        borderColor: night ? "rgba(129,140,248,.45)" : "rgba(125,211,252,.4)",
        boxShadow: `0 0 44px ${night ? "rgba(99,102,241,.28)" : "rgba(56,189,248,.25)"}, 0 30px 60px -20px rgba(0,0,0,.85)`,
        transition: "border-color 3.2s ease, box-shadow 3.2s ease",
      }}
    >
      {/* The stage. */}
      <div className="relative aspect-[5/4] w-full min-w-0 sm:aspect-video" style={{ minHeight: 260, maxHeight: "max(260px, calc(100dvh - 300px))" }}>
        <Stage flight={flight} night={night} onPick={onPick} onTick={setMeters} onEnd={onEnd} />

        {/* Title, balance, sound. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-[#061433]/80 to-transparent p-3 sm:p-4">
          <h1 className="flex items-center gap-2 leading-none">
            <svg viewBox="0 0 64 28" className="h-5 w-9 shrink-0 sm:h-7 sm:w-14" aria-hidden="true">
              <path d="M32 3 62 12l-22 4-8 9-8-9L2 12z" fill="#fbbf24" stroke="#7c2d12" strokeWidth="2" strokeLinejoin="round" />
              <circle cx="32" cy="12" r="4" fill="#0ea5e9" stroke="#fff" strokeWidth="1.5" />
            </svg>
            <span className="whitespace-nowrap font-['Orbitron'] text-base font-black italic tracking-wide text-white [text-shadow:0_2px_0_rgba(0,0,0,.5)] sm:text-2xl">
              CARRIER <span className="text-amber-300">ACE</span>
            </span>
          </h1>
          <div className="pointer-events-auto flex items-center gap-2">
            <div className="whitespace-nowrap rounded-full border border-white/20 bg-[#061433]/75 px-3 py-1 text-[11px] font-bold text-sky-100 backdrop-blur sm:text-xs">
              <span className="hidden sm:inline">Balance </span>
              <span className="font-display tabular-nums text-white">{formatINR(profile?.user?.wallet_balance)}</span>
            </div>
            <button type="button" onClick={() => toggleSound()} className="flex size-8 items-center justify-center rounded-full border border-white/20 bg-[#061433]/75 text-white backdrop-blur" aria-label={soundOn ? "Sound off" : "Sound on"}>
              {soundOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            </button>
          </div>
        </div>
        {/* The last flights. */}
        <div className="pointer-events-none absolute inset-x-3 top-12 flex h-6 gap-1 overflow-hidden sm:inset-x-4 sm:top-14">
          {history.map((item, i) => (
            <span key={i} className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-black tabular-nums backdrop-blur", item.landed ? "border-emerald-300/50 bg-emerald-500/25 text-emerald-100" : "border-rose-300/30 bg-rose-900/40 text-rose-200/80 line-through")}>
              {fx(item.haul)}
            </span>
          ))}
        </div>

        {/* How it ended. */}
        {outcome && !outcome.landed && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="ga-pop-in rounded-2xl border border-rose-300/40 bg-[#1b0b18]/85 px-6 py-3 text-center backdrop-blur">
              <p className="font-['Orbitron'] text-xl font-black italic text-rose-300 sm:text-2xl">LOST AT SEA</p>
              <p className="text-xs font-semibold text-white/75">
                The haul of {fx(outcome.haul)} went down with the plane
              </p>
            </div>
          </div>
        )}
        <ResultPlate result={result} />

        {/* Altitude, distance, multiplier. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center px-2">
          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/15 bg-[#061433]/80 px-3 py-1 text-center backdrop-blur sm:gap-5 sm:px-5 sm:py-1.5">
            {[
              ["Altitude", `${meters.altitude.toFixed(1)}m`],
              ["Distance", `${meters.distance.toFixed(1)}m`],
              ["Multiplier", `×${shownHaul.toFixed(2)}`],
            ].map(([label, value], i) => (
              <div key={label}>
                <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-sky-200/70 sm:text-[9px] sm:tracking-[0.2em]">{label}</p>
                <p className={cn("font-display text-sm font-black tabular-nums sm:text-base", i === 2 ? (shownHaul >= 1 ? "text-amber-300" : "text-rose-300") : "text-white")}>{value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* The console: bet, speed, auto, launch. */}
      <div className="flex flex-wrap items-center gap-3 border-t border-sky-300/20 bg-gradient-to-b from-[#0a2350] to-[#06183a] p-3 sm:px-5 sm:py-4">
        <BetConsole amount={amount} setAmount={setAmount} config={limits} disabled={flying || auto || instant.busy} label="Total bet" className="min-w-[280px] flex-1 sm:max-w-[440px]" />
        <div className="flex min-w-[290px] flex-1 items-center justify-between gap-3 sm:justify-end">
          <div className="flex h-12 items-center gap-1 rounded-full border border-white/15 bg-black/35 px-1.5" role="group" aria-label="Flight speed">
            {SPEED_ICONS.map((Icon, i) => (
              <button
                key={i}
                type="button"
                onClick={() => (sfx.click(), setSpeed(i))}
                aria-pressed={speed === i}
                aria-label={`Speed ${i + 1}`}
                className={cn("flex size-9 items-center justify-center rounded-full transition-colors", speed === i ? "bg-gradient-to-b from-amber-200 to-orange-500 text-amber-950 shadow-[0_0_14px_rgba(251,191,36,.6)]" : "text-white/70 hover:bg-white/10")}
              >
                <Icon className="size-4" />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={toggleAuto}
            aria-pressed={auto}
            disabled={!game.config?.enabled}
            className={cn("ga-btn-3d flex size-12 flex-col items-center justify-center rounded-full text-[8px] font-black uppercase text-white", auto ? "bg-gradient-to-b from-rose-400 to-red-700" : "bg-gradient-to-b from-sky-400 to-indigo-700")}
          >
            {auto ? <Square className="size-4 fill-current" /> : <Repeat className="size-4" />}
            {auto ? "Stop" : "Auto"}
          </button>
          <button
            type="button"
            onClick={fly}
            disabled={flying || auto || instant.busy || !game.config?.enabled}
            aria-label="Launch"
            className="ga-btn-3d flex size-[72px] items-center justify-center rounded-full border-4 border-white/80 bg-gradient-to-b from-amber-300 via-orange-500 to-red-600 text-white sm:size-20"
            style={{ boxShadow: "0 0 28px rgba(251,146,60,.7), inset 0 3px 0 rgba(255,255,255,.5), 0 6px 0 rgba(0,0,0,.4)" }}
          >
            {instant.busy ? <span className="size-6 animate-spin rounded-full border-[3px] border-white/40 border-t-white" /> : <Play className="ml-1 size-9 fill-current drop-shadow-[0_2px_0_rgba(120,30,0,.6)]" />}
          </button>
        </div>
      </div>
    </section>
  );

  return (
    <GamePage
      wide
      game={game}
      cabinet={cabinet}
      rules={
        <>
          <p>Set your bet, pick a speed (it only changes how fast the flight is shown) and press the launch button. The plane takes off from the carrier with your bet as its haul (×1.00).</p>
          <p>
            The sky is full of bonuses and missiles; only what lies in the plane&apos;s path counts. Points add to the haul (+1, +2, +5, +10), multipliers multiply it (×2 to ×5) and a missile halves it. Missiles hang still in the sky; they are rare at first and come thick near the end. The haul can reach {info ? `×${info.cap}` : "×250"} at most.
          </p>
          <p>
            At the end the plane lands on the second carrier and the haul is paid, or it goes into the sea and the bet is lost. {info ? `It lands on about ${(info.land_chance * 100).toFixed(0)} flights in 100, whatever the haul is worth.` : ""}
          </p>
        </>
      }
      describe={(row) => `${row.result?.path?.length ?? "?"} in its path · haul ${fx(row.result?.haul ?? 0)} · ${row.result?.landed ? "landed" : "lost at sea"}`}
    />
  );
}
