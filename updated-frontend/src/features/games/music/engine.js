// Background music for the games, composed and played live with Web Audio:
// no files to download, and every game gets its own tune. A theme (themes.js)
// names a style (instruments, groove, scale, tempo) and a seed; the seed
// writes the chord progression and melodies, so two games in the same style
// still play different music. The song is A A B A sections of 8 bars, so it
// takes a minute or more before it repeats.

const MASTER = 0.2;
const LOOKAHEAD = 0.3; // seconds of notes scheduled ahead
const TICK_MS = 60;

// --- seeded randomness ------------------------------------------------------
export const hashOf = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};
const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const pick = (r, list) => list[Math.floor(r() * list.length)];

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

// --- instruments ------------------------------------------------------------
// Each plays one note: (ctx, out, time, freq, dur, vel).
let noiseBuffer;
const noiseOf = (ctx) => {
  if (noiseBuffer?.sampleRate === ctx.sampleRate) return noiseBuffer;
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return noiseBuffer;
};

const env = (ctx, out, t, { attack = 0.005, peak = 0.3, decay = 0.3, sustain = 0, hold = 0, release = 0.1 }) => {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  const level = Math.max(0.0001, peak * sustain);
  g.gain.exponentialRampToValueAtTime(level, t + attack + decay);
  if (hold > 0) g.gain.setValueAtTime(level, t + attack + decay + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay + hold + release);
  g.connect(out);
  return { g, end: t + attack + decay + hold + release + 0.02 };
};

const osc = (ctx, type, freq, t, end, dest, detune = 0) => {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (detune) o.detune.setValueAtTime(detune, t);
  o.connect(dest);
  o.start(t);
  o.stop(end);
  return o;
};

const lowpass = (ctx, dest, freq, q = 0.7) => {
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = freq;
  f.Q.value = q;
  f.connect(dest);
  return f;
};

const partials = (list, attackFor) => (ctx, out, t, freq, dur, vel) => {
  list.forEach(([ratio, level, decay, type = "sine"]) => {
    const { g, end } = env(ctx, out, t, { attack: attackFor ?? 0.003, peak: vel * level, decay: decay * Math.min(1.5, 0.6 + dur), release: 0.05 });
    osc(ctx, type, freq * ratio, t, end, g);
  });
};

const NOTE = {
  pad: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.35, peak: vel * 0.16, decay: 0.2, sustain: 0.8, hold: Math.max(0, dur - 0.55), release: 0.6 });
    const f = lowpass(ctx, g, 1400);
    osc(ctx, "sawtooth", freq, t, end, f, -8);
    osc(ctx, "sawtooth", freq, t, end, f, 8);
  },
  warmpad: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.6, peak: vel * 0.2, decay: 0.3, sustain: 0.85, hold: Math.max(0, dur - 0.9), release: 0.9 });
    osc(ctx, "triangle", freq, t, end, g, -6);
    osc(ctx, "sine", freq * 2, t, end, g, 5);
  },
  drone: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.8, peak: vel * 0.14, decay: 0.2, sustain: 0.9, hold: Math.max(0, dur - 1), release: 0.8 });
    const f = lowpass(ctx, g, 900, 2);
    osc(ctx, "sawtooth", freq, t, end, f);
    osc(ctx, "sawtooth", freq * 1.5, t, end, f, 4);
  },
  epiano: partials([
    [1, 0.5, 1.4],
    [2, 0.12, 0.5],
    [3.98, 0.06, 0.15],
  ]),
  vibes: partials([
    [1, 0.45, 1.6],
    [4, 0.1, 0.4],
  ]),
  bell: partials([
    [1, 0.35, 1.8],
    [2.76, 0.15, 0.9],
    [5.4, 0.07, 0.4],
  ]),
  musicbox: partials([
    [1, 0.35, 1.2],
    [3, 0.08, 0.4],
    [6.1, 0.04, 0.2],
  ]),
  marimba: partials([
    [1, 0.55, 0.45],
    [4, 0.12, 0.08],
  ]),
  steel: (ctx, out, t, freq, dur, vel) => {
    [
      [1, 0.4, 0.9],
      [2, 0.18, 0.5],
      [3.01, 0.08, 0.3],
    ].forEach(([ratio, level, decay]) => {
      const { g, end } = env(ctx, out, t, { attack: 0.004, peak: vel * level, decay, release: 0.05 });
      const o = osc(ctx, "sine", freq * ratio * 1.03, t, end, g);
      o.frequency.exponentialRampToValueAtTime(freq * ratio, t + 0.04);
    });
  },
  pluck: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.003, peak: vel * 0.4, decay: 0.5, release: 0.05 });
    osc(ctx, "triangle", freq, t, end, lowpass(ctx, g, 3000));
  },
  guzheng: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.002, peak: vel * 0.3, decay: 1.1, release: 0.05 });
    const f = lowpass(ctx, g, 2600, 3);
    const o = osc(ctx, "sawtooth", freq * 0.985, t, end, f);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.06);
  },
  sitar: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.003, peak: vel * 0.22, decay: 1.2, release: 0.05 });
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = freq * 3;
    bp.Q.value = 4;
    bp.connect(g);
    const o = osc(ctx, "sawtooth", freq * 0.97, t, end, bp);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.08);
    osc(ctx, "triangle", freq, t, end, g);
  },
  harp: partials([
    [1, 0.4, 1.4, "triangle"],
    [2, 0.12, 0.6],
  ]),
  chip: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.002, peak: vel * 0.22, decay: 0.05, sustain: 0.6, hold: Math.max(0.02, dur * 0.7), release: 0.04 });
    osc(ctx, "square", freq, t, end, g);
  },
  lead: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.02, peak: vel * 0.12, decay: 0.1, sustain: 0.7, hold: Math.max(0.02, dur * 0.8), release: 0.12 });
    const f = lowpass(ctx, g, 2200);
    osc(ctx, "sawtooth", freq, t, end, f, -5);
    osc(ctx, "square", freq, t, end, f, 5);
  },
  brass: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.04, peak: vel * 0.16, decay: 0.15, sustain: 0.6, hold: Math.max(0.02, dur * 0.7), release: 0.1 });
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(500, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 0.06);
    f.frequency.exponentialRampToValueAtTime(1400, t + 0.3);
    f.connect(g);
    osc(ctx, "sawtooth", freq, t, end, f);
    osc(ctx, "sawtooth", freq, t, end, f, 10);
  },
  organ: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.01, peak: vel * 0.1, decay: 0.05, sustain: 0.9, hold: Math.max(0.02, dur * 0.85), release: 0.06 });
    [1, 2, 3].forEach((k, i) => osc(ctx, "sine", freq * k, t, end, g, i * 3));
  },
  flute: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.06, peak: vel * 0.16, decay: 0.1, sustain: 0.8, hold: Math.max(0.02, dur * 0.8), release: 0.12 });
    const o = osc(ctx, "sine", freq, t, end, g);
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 5;
    depth.gain.value = freq * 0.006;
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(end);
  },
  // Basses.
  bass: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.01, peak: vel * 0.45, decay: 0.2, sustain: 0.5, hold: Math.max(0.02, dur * 0.6), release: 0.08 });
    osc(ctx, "sine", freq, t, end, g);
    osc(ctx, "triangle", freq * 2, t, end, lowpass(ctx, g, 600));
  },
  synthbass: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.005, peak: vel * 0.3, decay: 0.18, sustain: 0.4, hold: Math.max(0.02, dur * 0.5), release: 0.06 });
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 6;
    f.frequency.setValueAtTime(1800, t);
    f.frequency.exponentialRampToValueAtTime(260, t + 0.18);
    f.connect(g);
    osc(ctx, "sawtooth", freq, t, end, f);
  },
  upright: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.01, peak: vel * 0.5, decay: 0.55, release: 0.06 });
    osc(ctx, "sine", freq, t, end, g);
    osc(ctx, "triangle", freq * 2, t, end, lowpass(ctx, g, 500));
  },
  chipbass: (ctx, out, t, freq, dur, vel) => {
    const { g, end } = env(ctx, out, t, { attack: 0.002, peak: vel * 0.4, decay: 0.05, sustain: 0.8, hold: Math.max(0.02, dur * 0.7), release: 0.03 });
    osc(ctx, "triangle", freq, t, end, g);
  },
};

// Drums and percussion: (ctx, out, time, vel).
const noiseHit = (ctx, out, t, { gain, dur, type = "highpass", freq = 7000, q = 0.7 }) => {
  const src = ctx.createBufferSource();
  src.buffer = noiseOf(ctx);
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const { g, end } = env(ctx, out, t, { attack: 0.001, peak: gain, decay: dur, release: 0.02 });
  src.connect(f).connect(g);
  src.start(t, Math.random() * 0.5);
  src.stop(end);
};
const thump = (ctx, out, t, from, to, gain, dur) => {
  const { g, end } = env(ctx, out, t, { attack: 0.002, peak: gain, decay: dur, release: 0.02 });
  const o = osc(ctx, "sine", from, t, end, g);
  o.frequency.exponentialRampToValueAtTime(to, t + dur * 0.8);
};
const HIT = {
  kick: (ctx, out, t, v) => thump(ctx, out, t, 140, 45, 0.7 * v, 0.28),
  softkick: (ctx, out, t, v) => thump(ctx, out, t, 110, 50, 0.45 * v, 0.22),
  snare: (ctx, out, t, v) => {
    noiseHit(ctx, out, t, { gain: 0.25 * v, dur: 0.14, freq: 1200 });
    thump(ctx, out, t, 220, 160, 0.15 * v, 0.08);
  },
  clap: (ctx, out, t, v) => [0, 0.012, 0.024].forEach((d) => noiseHit(ctx, out, t + d, { gain: 0.22 * v, dur: 0.06, type: "bandpass", freq: 1500, q: 1.2 })),
  rim: (ctx, out, t, v) => thump(ctx, out, t, 1700, 1500, 0.12 * v, 0.03),
  hat: (ctx, out, t, v) => noiseHit(ctx, out, t, { gain: 0.09 * v, dur: 0.035 }),
  openhat: (ctx, out, t, v) => noiseHit(ctx, out, t, { gain: 0.07 * v, dur: 0.22 }),
  shaker: (ctx, out, t, v) => noiseHit(ctx, out, t, { gain: 0.06 * v, dur: 0.05, freq: 5000 }),
  brush: (ctx, out, t, v) => noiseHit(ctx, out, t, { gain: 0.07 * v, dur: 0.16, type: "bandpass", freq: 3500, q: 0.6 }),
  ride: (ctx, out, t, v) => {
    noiseHit(ctx, out, t, { gain: 0.05 * v, dur: 0.3, freq: 6000 });
    thump(ctx, out, t, 3100, 3000, 0.02 * v, 0.3);
  },
  tom: (ctx, out, t, v) => thump(ctx, out, t, 180, 90, 0.4 * v, 0.3),
  timpani: (ctx, out, t, v) => thump(ctx, out, t, 95, 80, 0.5 * v, 0.7),
  tablaNa: (ctx, out, t, v) => {
    thump(ctx, out, t, 560, 540, 0.22 * v, 0.18);
    noiseHit(ctx, out, t, { gain: 0.05 * v, dur: 0.03, freq: 3000 });
  },
  tablaGe: (ctx, out, t, v) => {
    const { g, end } = env(ctx, out, t, { attack: 0.003, peak: 0.45 * v, decay: 0.45, release: 0.03 });
    const o = osc(ctx, "sine", 85, t, end, g);
    o.frequency.linearRampToValueAtTime(115, t + 0.12);
    o.frequency.linearRampToValueAtTime(95, t + 0.4);
  },
  woodblock: (ctx, out, t, v) => {
    thump(ctx, out, t, 950, 900, 0.18 * v, 0.06);
    thump(ctx, out, t, 1900, 1850, 0.05 * v, 0.04);
  },
  agogo: (ctx, out, t, v) => {
    thump(ctx, out, t, 1150, 1150, 0.12 * v, 0.2);
    thump(ctx, out, t, 2900, 2900, 0.04 * v, 0.12);
  },
  agogoLow: (ctx, out, t, v) => {
    thump(ctx, out, t, 770, 770, 0.12 * v, 0.2);
    thump(ctx, out, t, 1950, 1950, 0.04 * v, 0.12);
  },
  surdo: (ctx, out, t, v) => thump(ctx, out, t, 75, 60, 0.6 * v, 0.45),
  chipnoise: (ctx, out, t, v) => noiseHit(ctx, out, t, { gain: 0.16 * v, dur: 0.05, freq: 3000, type: "bandpass", q: 0.4 }),
  gong: (ctx, out, t, v) => {
    [
      [110, 0.12, 2.5],
      [163, 0.06, 2],
      [247, 0.04, 1.5],
    ].forEach(([f, gain, dur]) => thump(ctx, out, t, f, f * 0.98, gain * v, dur));
  },
};

// --- composition --------------------------------------------------------------
export const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  bhairav: [0, 1, 4, 5, 7, 8, 11],
  // Pentatonics (5 notes): chords are built from alternate steps.
  pentaMajor: [0, 2, 4, 7, 9],
  pentaMinor: [0, 3, 5, 7, 10],
  hirajoshi: [0, 2, 3, 7, 8],
};

// The note `step` steps up `scale` from `root` (any integer step).
const noteAt = (root, scale, step) => {
  const n = scale.length;
  const octave = Math.floor(step / n);
  return root + 12 * octave + scale[((step % n) + n) % n];
};

// Rhythms for one bar of 16 sixteenths: start step and length in steps.
const RHYTHMS = {
  calm: [
    [[0, 4], [4, 4], [8, 8]],
    [[0, 6], [6, 2], [8, 8]],
    [[0, 8], [8, 4], [12, 4]],
    [[0, 4], [6, 2], [8, 4], [12, 4]],
  ],
  lively: [
    [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]],
    [[0, 3], [3, 3], [6, 2], [8, 4], [12, 2], [14, 2]],
    [[0, 4], [4, 2], [6, 2], [8, 2], [10, 6]],
    [[2, 2], [4, 2], [6, 4], [10, 2], [12, 4]],
  ],
  busy: [
    [[0, 1], [1, 1], [2, 2], [4, 1], [5, 1], [6, 2], [8, 2], [10, 2], [12, 4]],
    [[0, 2], [2, 1], [3, 1], [4, 2], [6, 2], [8, 1], [9, 1], [10, 2], [12, 2], [14, 2]],
    [[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 2]],
  ],
  swing: [
    [[0, 3], [3, 1], [4, 3], [7, 1], [8, 8]],
    [[0, 4], [4, 3], [7, 5], [12, 4]],
    [[2, 2], [4, 3], [7, 1], [8, 3], [11, 5]],
  ],
  sparse: [
    [[0, 8], [8, 8]],
    [[0, 12], [12, 4]],
    [[4, 12]],
  ],
};

const PROGRESSIONS = {
  major: [
    [0, 4, 5, 3],
    [0, 5, 3, 4],
    [0, 3, 4, 3],
    [0, 3, 5, 4],
    [5, 3, 0, 4],
  ],
  minor: [
    [0, 5, 2, 6],
    [0, 3, 4, 0],
    [0, 6, 5, 4],
    [0, 3, 6, 2],
  ],
  modal: [
    [0, 6, 0, 3],
    [0, 3, 0, 6],
    [0, 1, 0, 6],
  ],
  penta: [
    [0, 2, 3, 1],
    [0, 3, 1, 2],
    [0, 1, 3, 0],
  ],
};

/** Writes one 4-bar melody: a motif, its answer, the motif again, a cadence. */
const writeMelody = (r, style, progression, n) => {
  const rhythms = RHYTHMS[style.melody.rhythm];
  const a = pick(r, rhythms);
  const b = pick(r, rhythms);
  const contourA = Array.from({ length: 16 }, () => pick(r, [-2, -1, -1, 0, 1, 1, 2, 3]));
  const contourB = Array.from({ length: 16 }, () => pick(r, [-3, -1, -1, 1, 1, 2, -2]));
  const bars = [
    [a, contourA],
    [b, contourB],
    [a, contourA],
    [pick(r, RHYTHMS.sparse), contourB],
  ];
  return bars.map(([rhythm, contour], bar) => {
    const chord = progression[bar % progression.length];
    // Each bar starts on a chord tone, then follows the motif's shape.
    let step = chord + pick(r, n === 5 ? [0, 1, 2] : [0, 2, 4]) + n;
    return rhythm.map(([at, len], i) => {
      if (i > 0) step += contour[i];
      step = Math.max(n - 2, Math.min(n * 2 + 3, step));
      // The last note of the phrase comes home to the chord's root.
      const last = bar === 3 && i === rhythm.length - 1;
      return { at, len, step: last ? chord + n : step, rest: !last && i > 0 && r() > style.melody.density };
    });
  });
};

/** A whole song for `theme` ({ style, seed, ... }). */
export const compose = (style, seed) => {
  const r = rng(seed);
  const n = SCALES[style.scale].length;
  const family = n === 5 ? "penta" : style.progressions ?? (["major", "lydian", "mixolydian"].includes(style.scale) ? "major" : "minor");
  const progression = pick(r, PROGRESSIONS[family]);
  const bridge = pick(r, PROGRESSIONS[family]);
  const shift = Math.floor(r() * 7) - 3; // key: -3..+3 semitones
  const tempo = style.bpm * (0.94 + r() * 0.12);
  return {
    root: style.root + shift,
    tempo,
    progressions: { A: progression, B: bridge },
    melodies: { A: writeMelody(r, style, progression, n), B: writeMelody(r, style, bridge, n) },
    // A small variation per song in the arpeggio's direction.
    arpUp: r() > 0.4,
  };
};

const FORM = ["A", "A", "B", "A"];

// --- the player ----------------------------------------------------------------
export class MusicPlayer {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.timer = null;
    this.song = null;
  }

  ensure() {
    if (this.ctx) return this.ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    this.ctx = new Ctx();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0001;
    this.master.connect(comp).connect(this.ctx.destination);
    // Wake the audio up on the first tap if the browser started it suspended.
    const wake = () => this.song && this.ctx.state === "suspended" && !document.hidden && this.ctx.resume().catch(() => {});
    window.addEventListener("pointerdown", wake, true);
    window.addEventListener("keydown", wake, true);
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend().catch(() => {});
      else if (this.song) this.ctx.resume().catch(() => {});
    });
    return this.ctx;
  }

  play(style, seed) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.stopNow();
    if (ctx.state === "suspended" && !document.hidden) ctx.resume().catch(() => {});
    const song = compose(style, seed);
    this.song = { style, ...song, step: 0, next: ctx.currentTime + 0.15 };
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
    this.master.gain.exponentialRampToValueAtTime(MASTER * (style.gain ?? 1), now + 1.5);
    this.bus = this.ctx.createGain();
    this.bus.connect(this.master);
    this.timer = setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
  }

  /** Fades out over `fade` seconds. */
  stop(fade = 0.6) {
    if (!this.ctx || !this.song) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
    this.master.gain.exponentialRampToValueAtTime(0.0001, now + fade);
    const bus = this.bus;
    clearInterval(this.timer);
    this.timer = null;
    this.song = null;
    setTimeout(() => bus?.disconnect(), fade * 1000 + 100);
  }

  stopNow() {
    clearInterval(this.timer);
    this.timer = null;
    this.song = null;
    this.bus?.disconnect();
    this.bus = null;
  }

  schedule() {
    const song = this.song;
    const ctx = this.ctx;
    if (!song || !ctx || ctx.state !== "running") {
      // Keep the clock honest while suspended so it doesn't burst on resume.
      if (song && ctx) song.next = Math.max(song.next, ctx.currentTime + 0.1);
      return;
    }
    if (song.next < ctx.currentTime - 0.2) song.next = ctx.currentTime + 0.05; // fell behind
    const sixteenth = 60 / song.tempo / 4;
    while (song.next < ctx.currentTime + LOOKAHEAD) {
      this.playStep(song, song.step, song.next, sixteenth);
      const swing = song.style.swing ?? 0;
      song.next += sixteenth * (song.step % 2 === 0 ? 1 + swing : 1 - swing);
      song.step += 1;
    }
  }

  playStep(song, stepNo, t, sixteenth) {
    const { style } = song;
    const ctx = this.ctx;
    const out = this.bus;
    const s = stepNo % 16;
    const barNo = Math.floor(stepNo / 16);
    const section = FORM[Math.floor(barNo / 8) % FORM.length];
    const barInSection = barNo % 8;
    const progression = song.progressions[section];
    const chord = progression[barInSection % progression.length];
    const scale = SCALES[style.scale];
    const n = scale.length;
    const tones = n === 5 ? [chord, chord + 1, chord + 2] : [chord, chord + 2, chord + 4, ...(style.sevenths ? [chord + 6] : [])];
    const vol = style.mix ?? {};

    // Drums.
    for (const [name, pattern] of Object.entries(style.drums ?? {})) {
      const bars = pattern.split("|");
      const mark = bars[barNo % bars.length][s];
      if (mark && mark !== ".") HIT[name](ctx, out, t, (mark === "X" ? 1 : mark === "x" ? 0.7 : 0.4) * (vol.drums ?? 1));
    }
    // Fill at the end of each 8-bar section.
    if (style.fill && barInSection === 7 && s >= 12) HIT[style.fill](ctx, out, t, 0.5 * (vol.drums ?? 1));

    // Chords.
    const c = style.chords;
    if (c) {
      const play = (steps, len, vel = 1) =>
        steps.forEach((step) => NOTE[c.inst](ctx, out, t, hz(noteAt(song.root + 12 * (c.octave ?? 0), scale, step)), len * sixteenth, 0.5 * vel * (vol.chords ?? 1)));
      if (c.pattern === "sustain" && s === 0) play(tones, 16);
      else if (c.pattern === "halves" && s % 8 === 0) play(tones, 8);
      else if (c.pattern === "stabs" && (c.on ?? [0, 6, 10]).includes(s)) play(tones, 2, 0.8);
      else if (c.pattern === "offbeat" && s % 4 === 2) play(tones, 1.5, 0.7);
      else if (c.pattern === "oompah" && s % 4 === 2) play(tones.slice(1), 1.5, 0.7);
      else if (c.pattern === "arp" && s % (c.every ?? 2) === 0) {
        const idx = Math.floor(s / (c.every ?? 2));
        const seq = [...tones, ...tones.map((x) => x + n)];
        const order = song.arpUp ? seq : [...seq].reverse();
        play([order[idx % order.length]], (c.every ?? 2) * 1.6, 0.8);
      } else if (c.pattern === "strum" && (s === 0 || s === 8)) {
        tones.forEach((step, i) =>
          NOTE[c.inst](ctx, out, t + i * 0.03, hz(noteAt(song.root + 12 * (c.octave ?? 0), scale, step)), 8 * sixteenth, 0.45 * (vol.chords ?? 1)),
        );
      }
    }
    // A held drone (root and fifth) under everything.
    if (style.drone && s === 0 && barNo % 2 === 0) NOTE[style.drone](ctx, out, t, hz(song.root - 12), 32 * sixteenth, 0.6 * (vol.drone ?? 1));

    // Bass.
    const b = style.bass;
    if (b) {
      const root = song.root - 12 + 12 * (b.octave ?? 0);
      const at = (step, len, vel = 1) => NOTE[b.inst](ctx, out, t, hz(noteAt(root, scale, step)), len * sixteenth, vel * (vol.bass ?? 1));
      switch (b.pattern) {
        case "roots":
          if (s === 0 || s === 8) at(chord, 7);
          break;
        case "pulse":
          if (s % 4 === 0) at(chord, 3);
          break;
        case "octaves":
          if (s % 2 === 0) at(s % 4 === 0 ? chord : chord + n, 1.6, 0.8);
          break;
        case "walk":
          if (s % 4 === 0) at([chord, chord + 2, chord + 4, chord + 5][s / 4], 3.5);
          break;
        case "oompah":
          if (s === 0) at(chord, 3);
          if (s === 8) at(chord + (n === 5 ? 3 : 4) - n, 3);
          break;
        case "sync":
          if ([0, 3, 6, 10, 12].includes(s)) at(s === 6 ? chord + (n === 5 ? 3 : 4) - n : chord, 2, s === 0 ? 1 : 0.75);
          break;
        case "long":
          if (s === 0) at(chord, 15);
          break;
        default:
      }
    }

    // Melody.
    const m = style.melody;
    if (m) {
      const phraseBar = song.melodies[section][barInSection % 4];
      const bar4 = barInSection >= 4;
      for (const note of phraseBar) {
        if (note.at !== s || note.rest) continue;
        // The second 4 bars answer an octave lower in some styles.
        const step = note.step + (bar4 && m.answerLower ? -n : 0);
        NOTE[m.inst](ctx, out, t, hz(noteAt(song.root + 12 * (m.octave ?? 0), scale, step)), note.len * sixteenth, 0.55 * (vol.melody ?? 1));
        if (m.echo) NOTE[m.inst](ctx, out, t + sixteenth * 3, hz(noteAt(song.root + 12 * (m.octave ?? 0), scale, step)), note.len * sixteenth, 0.18 * (vol.melody ?? 1));
      }
    }
  }
}
