// Stadium sound for the virtual cricket stage, made on the fly with Web Audio:
// a crowd bed, the bat on the ball, the stumps, and the roar for a boundary or
// a wicket. Nothing is downloaded. Off until the player turns it on (browsers
// only allow sound after a tap anyway).

let ctx = null;
let master = null;
let bed = null;

function noiseBuffer(seconds = 2) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    // Brown-ish noise: a crowd murmur rather than hiss.
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  return b;
}

function whiteBuffer(seconds = 0.5) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

export function soundOn() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
  }
  ctx.resume?.();
  if (!bed) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(3);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = 0.16;
    src.connect(filter).connect(gain).connect(master);
    src.start();
    bed = { src, gain, filter };
  }
  return true;
}

export function soundOff() {
  if (bed) {
    bed.src.stop();
    bed = null;
  }
  ctx?.suspend?.();
}

const live = () => ctx && ctx.state === "running";

/** The bat meeting the ball: a short woody crack. */
export function batCrack(power = 1) {
  if (!live()) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = whiteBuffer(0.12);
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 1800 + power * 600;
  band.Q.value = 4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.9 * power, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  src.connect(band).connect(g).connect(master);
  src.start(t);
  const thump = ctx.createOscillator();
  thump.frequency.setValueAtTime(220, t);
  thump.frequency.exponentialRampToValueAtTime(80, t + 0.08);
  const tg = ctx.createGain();
  tg.gain.setValueAtTime(0.35 * power, t);
  tg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  thump.connect(tg).connect(master);
  thump.start(t);
  thump.stop(t + 0.1);
}

/** Wood on wood: the stumps hit. */
export function stumps() {
  if (!live()) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = 520 + i * 170;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25, t + i * 0.035);
    g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.035 + 0.18);
    o.connect(g).connect(master);
    o.start(t + i * 0.035);
    o.stop(t + i * 0.035 + 0.2);
  }
}

/** The crowd rising: `size` 0..1 (a single cheer to a six). */
export function roar(size = 1) {
  if (!live() || !bed) return;
  const t = ctx.currentTime;
  bed.gain.gain.cancelScheduledValues(t);
  bed.gain.gain.setValueAtTime(bed.gain.gain.value, t);
  bed.gain.gain.linearRampToValueAtTime(0.16 + 0.55 * size, t + 0.35);
  bed.gain.gain.linearRampToValueAtTime(0.16, t + 2.6 + size);
  bed.filter.frequency.cancelScheduledValues(t);
  bed.filter.frequency.setValueAtTime(900, t);
  bed.filter.frequency.linearRampToValueAtTime(2200, t + 0.4);
  bed.filter.frequency.linearRampToValueAtTime(900, t + 2.8 + size);
}
