import { isSoundOn } from "@/stores/sound-store";

// Game sound effects synthesised with Web Audio: no files to download, so
// they cost nothing to load and play instantly.
let ctx;
const audio = () => {
  if (!isSoundOn()) return null;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  } catch {
    return null;
  }
};

const tone = (freq, { at = 0, dur = 0.12, type = "sine", gain = 0.18, to, attack = 0.005 } = {}) => {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
};

const noise = ({ at = 0, dur = 0.15, gain = 0.2, from = 3000, to = 600, q = 0.8 } = {}) => {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(g).connect(a.destination);
  src.start(t);
};

// A sound that keeps playing until stopped (engines, spinning reels): an
// oscillator pair through a low-pass filter whose pitch can follow the game.
const hum = ({ freq = 70, type = "sawtooth", gain = 0.05, cutoff = 700 } = {}) => {
  const a = audio();
  if (!a) return { set() {}, stop() {} };
  const t = a.currentTime;
  const g = a.createGain();
  const filter = a.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  const oscs = [freq, freq * 1.01].map((f) => {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.connect(filter);
    o.start(t);
    return o;
  });
  filter.connect(g).connect(a.destination);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.25);
  return {
    // Pitch as a multiple of the starting note.
    set(k) {
      const now = a.currentTime;
      oscs.forEach((o, i) => o.frequency.setTargetAtTime(freq * k * (i ? 1.01 : 1), now, 0.12));
      filter.frequency.setTargetAtTime(cutoff * Math.min(4, k), now, 0.12);
    },
    stop(fade = 0.25) {
      const now = a.currentTime;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + fade);
      oscs.forEach((o) => o.stop(now + fade + 0.05));
    },
  };
};

// A propeller: a low engine note pulsed by the blades; the pulse quickens with the pitch.
const propeller = () => {
  const a = audio();
  if (!a) return { set() {}, stop() {} };
  const t = a.currentTime;
  const base = hum({ freq: 62, gain: 0.07, cutoff: 650 });
  const out = a.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.035, t + 0.3);
  const thrum = a.createOscillator();
  thrum.type = "triangle";
  thrum.frequency.value = 124;
  const pulse = a.createGain();
  pulse.gain.value = 0.5;
  const lfo = a.createOscillator();
  lfo.frequency.value = 16;
  const depth = a.createGain();
  depth.gain.value = 0.5;
  lfo.connect(depth).connect(pulse.gain);
  const lowpass = a.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 900;
  thrum.connect(pulse).connect(lowpass).connect(out).connect(a.destination);
  thrum.start(t);
  lfo.start(t);
  return {
    set(k) {
      const now = a.currentTime;
      base.set(k);
      thrum.frequency.setTargetAtTime(124 * k, now, 0.12);
      lfo.frequency.setTargetAtTime(16 * Math.min(3, k), now, 0.12);
    },
    stop(fade = 0.25) {
      const now = a.currentTime;
      base.stop(fade);
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.exponentialRampToValueAtTime(0.0001, now + fade);
      thrum.stop(now + fade + 0.05);
      lfo.stop(now + fade + 0.05);
    },
  };
};

export const loops = {
  propeller,
  engine: () => hum({ freq: 55, gain: 0.06, cutoff: 500 }),
  motor: () => hum({ freq: 82, type: "square", gain: 0.035, cutoff: 900 }),
  whir: () => hum({ freq: 220, type: "triangle", gain: 0.025, cutoff: 1800 }),
};

export const sfx = {
  click: () => tone(880, { dur: 0.05, type: "triangle", gain: 0.12 }),
  chip: () => {
    tone(2400, { dur: 0.04, type: "square", gain: 0.05 });
    tone(3200, { at: 0.025, dur: 0.05, type: "square", gain: 0.04 });
  },
  flip: () => noise({ dur: 0.18, gain: 0.22, from: 5000, to: 900, q: 0.6 }),
  shuffle: () => [0, 0.07, 0.14, 0.21, 0.28].forEach((at) => noise({ at, dur: 0.08, gain: 0.14, from: 4000, to: 1500 })),
  deal: () => noise({ dur: 0.12, gain: 0.18, from: 2500, to: 700 }),
  tick: () => tone(1500, { dur: 0.03, type: "square", gain: 0.05 }),
  ball: () => {
    tone(520, { dur: 0.09, type: "sine", gain: 0.16, to: 300 });
    tone(1040, { at: 0.01, dur: 0.05, type: "triangle", gain: 0.05 });
  },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.09, dur: 0.28, type: "triangle", gain: 0.16 })),
  bigWin: () => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, { at: i * 0.08, dur: 0.4, type: "triangle", gain: 0.16 }));
    for (let i = 0; i < 10; i += 1) tone(2000 + Math.random() * 1500, { at: 0.4 + i * 0.05, dur: 0.06, type: "sine", gain: 0.06 });
  },
  lose: () => {
    tone(330, { dur: 0.25, type: "sawtooth", gain: 0.08, to: 160 });
    tone(220, { at: 0.12, dur: 0.35, type: "sine", gain: 0.12, to: 110 });
  },
  pump: () => noise({ dur: 0.2, gain: 0.12, from: 600, to: 1800, q: 2 }),
  pop: () => {
    noise({ dur: 0.25, gain: 0.5, from: 6000, to: 300, q: 0.4 });
    tone(140, { dur: 0.2, type: "sine", gain: 0.3, to: 50 });
  },
  crash: () => {
    noise({ dur: 0.6, gain: 0.45, from: 1500, to: 120, q: 0.5 });
    tone(90, { dur: 0.5, type: "sine", gain: 0.35, to: 40 });
  },
  engine: () => tone(110, { dur: 0.5, type: "sawtooth", gain: 0.05, to: 220 }),
  kick: () => {
    tone(160, { dur: 0.08, type: "sine", gain: 0.35, to: 60 });
    noise({ dur: 0.05, gain: 0.15, from: 2000, to: 800 });
  },
  // Short notes for the last seconds of a countdown, then a bell as bets close.
  count: () => tone(1046, { dur: 0.09, type: "sine", gain: 0.16 }),
  closed: () => {
    tone(784, { dur: 0.5, type: "sine", gain: 0.16 });
    tone(1568, { dur: 0.6, type: "sine", gain: 0.06 });
  },
  whoosh: () => noise({ dur: 0.35, gain: 0.22, from: 400, to: 3600, q: 0.7 }),
  swoosh: () => noise({ dur: 0.25, gain: 0.18, from: 3200, to: 500, q: 0.9 }),
  wheelTick: () => tone(2200, { dur: 0.018, type: "square", gain: 0.035 }),
  reelStop: () => {
    tone(180, { dur: 0.09, type: "square", gain: 0.12, to: 90 });
    noise({ dur: 0.05, gain: 0.12, from: 1800, to: 600 });
  },
  lever: () => {
    noise({ dur: 0.18, gain: 0.16, from: 900, to: 300, q: 2 });
    tone(140, { at: 0.12, dur: 0.12, type: "square", gain: 0.12, to: 80 });
  },
  gem: () => [1568, 2093, 2637].forEach((f, i) => tone(f, { at: i * 0.05, dur: 0.35, type: "sine", gain: 0.08 })),
  thud: () => {
    tone(90, { dur: 0.25, type: "sine", gain: 0.35, to: 45 });
    noise({ dur: 0.12, gain: 0.2, from: 900, to: 200 });
  },
  bat: () => {
    noise({ dur: 0.06, gain: 0.45, from: 3800, to: 1500, q: 1.2 });
    tone(620, { dur: 0.08, type: "triangle", gain: 0.18, to: 380 });
  },
  crowd: (gain = 0.12) => {
    for (let i = 0; i < 6; i += 1) noise({ at: i * 0.12, dur: 0.9, gain: gain * (1 - i * 0.12), from: 1200, to: 700, q: 0.5 });
  },
  whistle: () => {
    tone(2900, { dur: 0.22, type: "sine", gain: 0.1 });
    tone(2900, { at: 0.26, dur: 0.45, type: "sine", gain: 0.1, to: 2750 });
  },
  register: () => {
    tone(2637, { dur: 0.06, type: "square", gain: 0.06 });
    tone(3520, { at: 0.06, dur: 0.3, type: "triangle", gain: 0.09 });
    noise({ at: 0.02, dur: 0.12, gain: 0.08, from: 6000, to: 3000 });
  },
  skid: () => noise({ dur: 0.9, gain: 0.2, from: 2400, to: 1400, q: 6 }),
  boom: () => {
    noise({ dur: 1, gain: 0.55, from: 1200, to: 60, q: 0.4 });
    tone(70, { dur: 0.8, type: "sine", gain: 0.45, to: 30 });
  },
  swell: () => [262, 330, 392, 523].forEach((f) => tone(f, { dur: 1.2, type: "sine", gain: 0.05, attack: 0.5 })),
  coin: () => {
    tone(1568, { dur: 0.08, type: "square", gain: 0.05 });
    tone(2093, { at: 0.07, dur: 0.18, type: "square", gain: 0.05 });
  },
};
