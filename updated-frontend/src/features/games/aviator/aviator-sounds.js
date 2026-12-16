import { useEffect, useRef } from "react";

import { isSoundOn } from "@/stores/sound-store";

// Aviator's own sounds, made with Web Audio (no files to load): a soft
// propeller hum that rises as the multiplier climbs, a swoosh at take-off, a
// bright two-note chime when a bet cashes out, a falling swoosh when the plane
// flies away, and quiet clicks for bets. Everything is kept low and rounded
// (sine and triangle waves through gentle filters) so it sits under the music.

let ctx;
let master;
const audio = () => {
  if (!isSoundOn()) return null;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    if (!master) {
      // A little compression keeps sudden sounds from jumping out.
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 4;
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(comp).connect(ctx.destination);
    }
    return ctx;
  } catch {
    return null;
  }
};

const envelope = (a, gainNode, t, { peak, attack, hold = 0, release }) => {
  gainNode.gain.setValueAtTime(0.0001, t);
  gainNode.gain.exponentialRampToValueAtTime(peak, t + attack);
  gainNode.gain.setValueAtTime(peak, t + attack + hold);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
};

const note = (freq, { at = 0, type = "sine", peak = 0.12, attack = 0.01, hold = 0.02, release = 0.35, to } = {}) => {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + attack + hold + release);
  envelope(a, g, t, { peak, attack, hold, release });
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + attack + hold + release + 0.05);
};

/** Filtered air: `from`→`to` is the sweep of the band (a rising or falling swoosh). */
const air = ({ at = 0, dur = 0.6, peak = 0.12, from = 400, to = 2400, q = 0.9 } = {}) => {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buffer;
  const band = a.createBiquadFilter();
  band.type = "bandpass";
  band.Q.value = q;
  band.frequency.setValueAtTime(from, t);
  band.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = a.createGain();
  envelope(a, g, t, { peak, attack: dur * 0.35, release: dur * 0.65 });
  src.connect(band).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.05);
};

/**
 * The propeller hum while the plane flies: two soft tones a fifth apart, with a
 * slow flutter (the blades) and a breath of air, rising gently with the multiplier.
 */
const propeller = () => {
  const a = audio();
  if (!a) return { set() {}, stop() {} };
  const t = a.currentTime;
  const out = a.createGain();
  const lowpass = a.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 650;
  lowpass.Q.value = 0.5;
  const base = 96;
  const oscs = [
    [base, "triangle", 1],
    [base * 1.5, "sine", 0.45],
  ].map(([f, type, level]) => {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const g = a.createGain();
    g.gain.value = level;
    o.connect(g).connect(lowpass);
    o.start(t);
    return { o, f };
  });
  // The blades: a slow wobble on the volume.
  const flutter = a.createOscillator();
  flutter.frequency.value = 9;
  const depth = a.createGain();
  depth.gain.value = 0.25;
  const body = a.createGain();
  body.gain.value = 0.75;
  flutter.connect(depth).connect(body.gain);
  flutter.start(t);
  // Wind under it.
  const buffer = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const wind = a.createBufferSource();
  wind.buffer = buffer;
  wind.loop = true;
  const windBand = a.createBiquadFilter();
  windBand.type = "bandpass";
  windBand.frequency.value = 900;
  windBand.Q.value = 0.6;
  const windGain = a.createGain();
  windGain.gain.value = 0.18;
  wind.connect(windBand).connect(windGain).connect(lowpass);
  wind.start(t);

  lowpass.connect(body).connect(out).connect(master);
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.07, t + 0.6);
  return {
    // `k`: 1 at take-off, rising with the multiplier.
    set(k) {
      const now = a.currentTime;
      oscs.forEach(({ o, f }) => o.frequency.setTargetAtTime(f * k, now, 0.4));
      flutter.frequency.setTargetAtTime(9 * k, now, 0.4);
      windBand.frequency.setTargetAtTime(900 * k, now, 0.4);
      lowpass.frequency.setTargetAtTime(Math.min(2400, 650 * k), now, 0.4);
    },
    stop(fade = 0.35) {
      const now = a.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), now);
      out.gain.exponentialRampToValueAtTime(0.0001, now + fade);
      [...oscs.map(({ o }) => o), flutter, wind].forEach((node) => node.stop(now + fade + 0.05));
    },
  };
};

export const aviatorSounds = {
  /** A bet placed or cancelled: a short, soft tick. */
  bet: () => note(1320, { type: "triangle", peak: 0.06, attack: 0.003, hold: 0, release: 0.08 }),
  /** The last seconds before take-off: a soft wooden tick, a little higher at 1. */
  tick: (secondsLeft) => note(secondsLeft === 1 ? 880 : 660, { type: "sine", peak: 0.05, attack: 0.004, hold: 0, release: 0.12 }),
  /** Take-off: a rising swoosh with a low lift under it. */
  takeOff: () => {
    air({ dur: 0.9, peak: 0.1, from: 300, to: 2200 });
    note(110, { type: "sine", peak: 0.08, attack: 0.15, hold: 0.1, release: 0.6, to: 196 });
  },
  /** Cashed out: two bright notes, then a sparkle. */
  cashOut: () => {
    note(988, { type: "sine", peak: 0.11, release: 0.3 });
    note(1319, { at: 0.09, type: "sine", peak: 0.11, release: 0.45 });
    note(2637, { at: 0.18, type: "triangle", peak: 0.03, release: 0.4 });
  },
  /** Flew away: the engine note falls and the air rushes past, once. */
  flewAway: () => {
    air({ dur: 1.1, peak: 0.11, from: 2600, to: 220, q: 0.7 });
    note(392, { type: "triangle", peak: 0.07, attack: 0.02, hold: 0.05, release: 0.9, to: 110 });
  },
};

/** The round's sounds: take-off, the propeller while flying (rising with the multiplier), and the fly-away. */
export function useAviatorSounds({ flying, flewAway, multiplier }) {
  const engine = useRef(null);
  const wasFlying = useRef(false);
  useEffect(() => {
    if (flying && !wasFlying.current) {
      aviatorSounds.takeOff();
      engine.current?.stop();
      engine.current = propeller();
    }
    if (!flying && engine.current) {
      engine.current.stop();
      engine.current = null;
    }
    if (flewAway && wasFlying.current) aviatorSounds.flewAway();
    wasFlying.current = flying;
  }, [flying, flewAway]);
  useEffect(() => {
    if (flying) engine.current?.set(1 + Math.log(Math.max(1, Number(multiplier) || 1)) * 0.35);
  }, [flying, multiplier]);
  useEffect(() => () => engine.current?.stop(0.1), []);
}
