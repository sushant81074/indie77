import { Stage } from "/src/features/vcricket/stage/scene.js";

const params = new URLSearchParams(location.search);
const OUTCOMES = {
  dot: { kind: "dot", runs: 0, label: "0", dismissal: null },
  1: { kind: "run", runs: 1, label: "1", dismissal: null },
  2: { kind: "run", runs: 2, label: "2", dismissal: null },
  3: { kind: "run", runs: 3, label: "3", dismissal: null },
  4: { kind: "run", runs: 4, label: "4", dismissal: null },
  6: { kind: "run", runs: 6, label: "6", dismissal: null },
  wd: { kind: "wide", runs: 1, label: "wd", dismissal: null },
  nb: { kind: "extra", runs: 5, label: "nb+4", dismissal: null },
  b2: { kind: "extra", runs: 2, label: "2b", dismissal: null },
  BOWLED: { kind: "wicket", runs: 0, label: "W", dismissal: "BOWLED" },
  CAUGHT: { kind: "wicket", runs: 0, label: "W", dismissal: "CAUGHT" },
  LBW: { kind: "wicket", runs: 0, label: "W", dismissal: "LBW" },
  STUMPED: { kind: "wicket", runs: 0, label: "W", dismissal: "STUMPED" },
  RUN_OUT: { kind: "wicket", runs: 0, label: "W", dismissal: "RUN_OUT" },
};
const order = params.get("o") ? [params.get("o")] : Object.keys(OUTCOMES);
const canvas = document.getElementById("c");
const hud = document.getElementById("hud");
const stage = new Stage(canvas, { home: "Mumbai Mavericks", away: "Delhi Dynamos", homeColor: "#1f5fd6", awayColor: "#d23a3a", lowPower: params.get("low") === "1" });
const REVEAL = 4000;
const CYCLE = 12000;
const seedOf = (i) => 1000 + i * 7919 + Number(params.get("seed") || 0);
let frozen = params.has("t") ? Number(params.get("t")) : null;
const base = 1_000_000_000;

function size() {
  const r = canvas.getBoundingClientRect();
  stage.resize(Math.round(r.width), Math.round(r.height));
}
addEventListener("resize", size);
size();

function frame(n) {
  // Frozen: the ball's clock slides with the wall clock, so the scene holds still while the
  // camera springs (which run on real frame time) settle.
  const k = frozen !== null ? 0 : Math.floor((n - base) / CYCLE);
  const key = order[((k % order.length) + order.length) % order.length];
  const startAt = frozen !== null ? n - frozen * 1000 : base + k * CYCLE;
  const tl = stage.timeline;
  if (!tl || tl.startAt !== startAt || tl.key !== key) stage.play({ startAt, revealAt: startAt + REVEAL, seed: seedOf(order.indexOf(key)), delivery: k + 1, outcome: OUTCOMES[key], key });
  stage.render(n);
  const i = stage.info;
  hud.textContent = `${key}  t=${((n - startAt) / 1000).toFixed(2)}s  ${i ? `${i.zone} ${i.speedKmh}km/h${i.shot ? ` shot=${i.shot.type}` : ""}` : ""}`;
}

// Real time loops on the wall clock offset to `base`.
const t0 = performance.now();
function loop() {
  if (frozen === -999) return;
  frame(base + (performance.now() - t0));
  requestAnimationFrame(loop);
}
const CAMS = {
  bowler: { pos: [7, 1.8, 13], look: [-0.4, 1.1, 9.5], fov: 40 },
  bowlerSide: { pos: [-9, 1.4, 9.5], look: [0, 1.1, 9.5], fov: 40 },
  batter: { pos: [5.5, 1.4, -5.5], look: [0.3, 0.9, -9.1], fov: 35 },
  batterFront: { pos: [0.4, 1.5, -3], look: [0.4, 0.9, -9.1], fov: 35 },
  batterSide: { pos: [-6, 1.3, -9.1], look: [0.3, 0.9, -9.1], fov: 35 },
  wide: { pos: [0, 40, 30], look: [0, 0, 0], fov: 50 },
};
if (params.get("cam")) stage.debugCam = CAMS[params.get("cam")];
window.__vc = {
  cam: (k) => { stage.debugCam = CAMS[k] ?? k ?? null; }, stage, at: (s) => { frozen = s; }, play: () => { frozen = null; } };
requestAnimationFrame(loop);

// ?sheet=3,3.2,3.4  renders those moments (seconds from the run-up) side by side into one image,
// letting the camera settle on each, so a single screenshot shows a whole movement.
if (params.get("sheet")) {
  const times = params.get("sheet").split(",").map(Number);
  const cols = Number(params.get("cols") || 3);
  const tw = 640;
  const th = 360;
  stage.resize(tw, th);
  const sheet = document.createElement("canvas");
  sheet.width = cols * tw;
  sheet.height = Math.ceil(times.length / cols) * th;
  const g = sheet.getContext("2d");
  const key = order[0];
  let n = base;
  times.forEach((t, i) => {
    for (let f = 0; f < 45; f++) {
      n += 33;
      stage.play({ startAt: n - t * 1000, revealAt: n - t * 1000 + REVEAL, seed: seedOf(0), delivery: 1, outcome: OUTCOMES[key], key });
      stage.render(n);
    }
    g.drawImage(canvas, (i % cols) * tw, Math.floor(i / cols) * th, tw, th);
    g.fillStyle = "#000a";
    g.fillRect((i % cols) * tw, Math.floor(i / cols) * th, 70, 22);
    g.fillStyle = "#fff";
    g.font = "14px system-ui";
    g.fillText(`t=${t}`, (i % cols) * tw + 6, Math.floor(i / cols) * th + 16);
  });
  frozen = -999; // park the live loop
  document.getElementById("wrap").replaceWith(Object.assign(sheet, { style: "width:100%;display:block" }));
}
