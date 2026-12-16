import * as THREE from "three";

import { disposeMaterials, footTo, gait, handTo, handWorld, line, lookAt, makePlayer, PELVIS_Y, resetPose, speedAt, stand, travelled } from "./rig";
import { ballTexture, boardsTexture, crowdTexture, grassTexture, pitchTexture, skyTexture, softDisc } from "./textures";

// ---------------------------------------------------------------------------
// The virtual cricket stage (V2): a floodlit stadium, proportioned players and
// a broadcast camera, all built in code (nothing is downloaded).
//
// It is driven only by time. `play()` is told when a ball's run-up started and
// when it lands (the server's clock, already converted to this device's), and
// later what the ball brought. Every frame is a pure function of "now" against
// those times, so a late joiner or a reconnect lands on the right frame, and
// every viewer sees the same ball at the same moment (the line, length, shot
// and fielding all come from the ball's seed).
//
// Coordinates: metres. The pitch runs along z. The batter is at the far end
// (z < 0) facing the camera's end; the bowler runs in from behind the camera.
// ---------------------------------------------------------------------------

const PITCH_HALF = 10.06; // stumps to the middle (22 yards end to end)
const BOUNDARY = 62;
const BATTER_Z = -PITCH_HALF + 0.92;
const STUMPS_FAR = -PITCH_HALF;
const STUMPS_NEAR = PITCH_HALF;
const KEEPER_Z = STUMPS_FAR - 2.7;
const G = 9.81;
const BALL_R = 0.05; // a touch over life size, so it reads on a phone
// The broadcast camera: high behind the bowler's end, looking down the pitch at the batter.
const CAM_POS = [0, 8.5, 46];
const CAM_LOOK = [0, 0.9, -3.5];
const FOV_BROADCAST = 14;
const FOV_FLIGHT = 12.5;
const FOV_SHOT = 40;
const FLIGHT = 0.62; // release to the batter, seconds
const GATHER = 0.5; // the bound and delivery stride
const IMPACT = 0.1; // aftermath: the downswing meets the ball
const HITSTOP = 0.07; // the freeze at impact on a struck ball

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const easeOut = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const easeIn = (t) => clamp(t, 0, 1) ** 2;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Small seeded generator: the same ball looks the same on every screen. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const hashString = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

// ---- Fielding positions (x, z), for a right-hander at the far end ------------------
// The batter's off side is -x.

const FIELD = [
  [-17, -26], // third man
  [-2.6, -13.4], // slip
  [-19, -4], // point
  [-15, 13], // cover
  [11, 17], // mid-on
  [21, -1], // mid-wicket
  [24, -34], // fine leg
  [-44, 20], // deep cover
  [42, 24], // deep mid-wicket
];

// ---- The stadium --------------------------------------------------------------------

function buildStadium(scene, palette, quality, home, away) {
  const out = { textures: [] };
  const keep = (t) => (out.textures.push(t), t);
  const groundR = BOUNDARY + 9;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(groundR, 128), new THREE.MeshStandardMaterial({ map: keep(grassTexture(groundR, quality.high ? 2048 : 1024)), roughness: 0.96, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const apron = new THREE.Mesh(new THREE.RingGeometry(groundR - 0.5, BOUNDARY + 60, 96), new THREE.MeshStandardMaterial({ color: "#1d2a1c", roughness: 1 }));
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.01;
  scene.add(apron);

  // The square: worn, lighter grass round the strip, then the pitch itself.
  const square = new THREE.Mesh(new THREE.PlaneGeometry(5.2, PITCH_HALF * 2 + 7), new THREE.MeshStandardMaterial({ color: "#6f8a45", roughness: 1, transparent: true, opacity: 0.55 }));
  square.rotation.x = -Math.PI / 2;
  square.position.y = 0.004;
  square.receiveShadow = true;
  scene.add(square);
  const pitchLen = PITCH_HALF * 2 + 4;
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(3.05, pitchLen), new THREE.MeshStandardMaterial({ map: keep(pitchTexture(3.05, pitchLen, PITCH_HALF)), roughness: 0.9 }));
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.y = 0.008;
  pitch.receiveShadow = true;
  scene.add(pitch);

  // The boundary rope: a padded cushion.
  const rope = new THREE.Mesh(new THREE.TorusGeometry(BOUNDARY, 0.14, 8, 240), new THREE.MeshStandardMaterial({ color: palette.rope, roughness: 0.6 }));
  rope.rotation.x = -Math.PI / 2;
  rope.scale.z = 0.7;
  rope.position.y = 0.1;
  rope.receiveShadow = true;
  scene.add(rope);

  // LED boards behind the rope, scrolling (our own wording only).
  const boardTex = keep(boardsTexture(["VIRTUAL CRICKET", home.toUpperCase(), "LIVE", "SIXES", away.toUpperCase(), "PLAY FAIR", "FOUR", "WICKET"], ["#0b3d91", palette.home, "#101826", "#b0122b", palette.away, "#0b6b3a", "#5a1aa0", "#0f2f5c"]));
  boardTex.repeat.x = -Math.abs(boardTex.repeat.x);
  const boards = new THREE.Mesh(new THREE.CylinderGeometry(BOUNDARY + 5, BOUNDARY + 5, 1.0, 180, 1, true), new THREE.MeshBasicMaterial({ map: boardTex, side: THREE.BackSide, toneMapped: false }));
  boards.position.y = 0.5;
  scene.add(boards);
  out.boardTex = boardTex;

  // Sight screens behind both ends (dark, for the white ball).
  for (const end of [-1, 1]) {
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(20, 7), new THREE.MeshStandardMaterial({ color: "#16233a", emissive: "#0c1626", roughness: 1 }));
    screen.position.set(0, 3.5, end * (BOUNDARY + 6.5));
    screen.rotation.y = end > 0 ? Math.PI : 0;
    scene.add(screen);
  }

  // Three tiers of stands with the crowd, and a roof.
  const crowdTex = keep(crowdTexture(palette.home, palette.away));
  const crowdMat = new THREE.MeshStandardMaterial({ map: crowdTex, emissiveMap: crowdTex, emissive: "#ffffff", emissiveIntensity: 0.42, roughness: 1, side: THREE.BackSide });
  const tiers = [
    [BOUNDARY + 7, BOUNDARY + 22, 1.4, 9],
    [BOUNDARY + 22, BOUNDARY + 36, 11, 21],
    [BOUNDARY + 36, BOUNDARY + 48, 23, 33],
  ];
  for (const [r0, r1, y0, y1] of tiers) {
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 128, 1, true), crowdMat);
    tier.position.y = (y0 + y1) / 2;
    scene.add(tier);
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(r1 + 0.3, r1 + 0.3, 1.6, 128, 1, true), new THREE.MeshStandardMaterial({ color: "#1b2230", roughness: 0.8, side: THREE.BackSide }));
    lip.position.y = y1 + 0.6;
    scene.add(lip);
  }
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(BOUNDARY + 52, BOUNDARY + 42, 2.4, 128, 1, true), new THREE.MeshStandardMaterial({ color: "#0d121b", roughness: 0.9, side: THREE.DoubleSide }));
  roof.position.y = 37;
  scene.add(roof);

  // Camera flashes in the crowd.
  const count = quality.high ? 900 : 400;
  const pos = new Float32Array(count * 3);
  const rnd = seeded(7);
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const h = rnd();
    const r = BOUNDARY + 8 + h * 39;
    pos.set([Math.cos(a) * r, 2 + h * 30, Math.sin(a) * r], i * 3);
  }
  const flashGeo = new THREE.BufferGeometry();
  flashGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const flashes = new THREE.Points(flashGeo, new THREE.PointsMaterial({ size: 0.9, color: "#ffffff", map: keep(softDisc()), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(flashes);
  out.flashes = flashes;

  // Floodlight towers at the four corners.
  const flareTex = keep(softDisc(1, 0.25));
  const lampMat = new THREE.MeshBasicMaterial({ color: "#fff7df", toneMapped: false });
  const steel = new THREE.MeshStandardMaterial({ color: "#2a303c", roughness: 0.7, metalness: 0.4 });
  out.towers = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const x = Math.cos(a) * (BOUNDARY + 50);
    const z = Math.sin(a) * (BOUNDARY + 50);
    out.towers.push(v3(x, 52, z));
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.1, 52, 8), steel);
    mast.position.set(x, 26, z);
    scene.add(mast);
    const head = new THREE.Group();
    head.position.set(x, 53, z);
    head.lookAt(0, 0, 0);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 0.5), steel);
    head.add(panel);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 6; c++) {
        const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), lampMat);
        lamp.position.set(-3.5 + c * 1.4, -1.5 + r * 1.5, 0.27);
        head.add(lamp);
      }
    scene.add(head);
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareTex, color: "#fff4d6", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }));
    flare.scale.set(30, 30, 1);
    flare.position.set(x * 0.985, 53, z * 0.985);
    scene.add(flare);
  }
  return out;
}

function makeStumps() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: "#f3efe6", roughness: 0.45 });
  const stumps = [];
  for (const x of [-0.114, 0, 0.114]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.71, 10), wood);
    s.castShadow = true;
    s.position.set(x, 0.355, 0);
    g.add(s);
    stumps.push(s);
  }
  // The bails light up when they come off (LED bails).
  const bailMat = new THREE.MeshStandardMaterial({ color: "#f3efe6", emissive: "#ff2a2a", emissiveIntensity: 0, roughness: 0.4 });
  const bails = [];
  for (const x of [-0.058, 0.058]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.11, 6), bailMat);
    b.rotation.z = Math.PI / 2;
    b.position.set(x, 0.72, 0);
    g.add(b);
    bails.push(b);
  }
  return { group: g, stumps, bails, bailMat };
}

// ---- The ball ----------------------------------------------------------------------

/** A projectile from `a` to `b` taking `t` seconds under gravity (`g` lets a floated throw hang). */
function arc(a, b, t, g = G) {
  const vy = (b.y - a.y + 0.5 * g * t * t) / t;
  return (u, out = new THREE.Vector3()) => {
    const tt = u * t;
    return out.set(lerp(a.x, b.x, u), a.y + vy * tt - 0.5 * g * tt * tt, lerp(a.z, b.z, u));
  };
}

// Plans are cached by seed (the timeline object is copied when the outcome arrives).
const plans = new Map();
const cached = (key, make) => {
  if (!plans.has(key)) {
    if (plans.size > 40) plans.clear();
    plans.set(key, make());
  }
  return plans.get(key);
};

/**
 * The delivery for a ball: line, length, speed, seam, and its flight (same on every screen).
 * It depends only on the seed: the outcome is not known until the ball reaches the batter.
 */
const deliveryPlan = (tl) => cached(`d:${tl.seed}`, () => makeDelivery(tl.seed));
function makeDelivery(seed) {
  const rnd = seeded(seed);
  const lineX = lerp(-0.42, 0.22, rnd());
  const length = rnd(); // 0 short .. 1 full
  const pitchZ = lerp(-1.2, -7.4, length); // where it pitches (metres from the middle toward the batter)
  const speedKmh = Math.round(lerp(124, 149, rnd()) * 10) / 10;
  const seam = (rnd() - 0.5) * 0.18;
  const release = v3(-0.12, 2.22, STUMPS_NEAR - 1.05);
  const bounce = v3(lerp(release.x, lineX, 0.82), BALL_R, pitchZ);
  const arriveY = clamp(lerp(1.15, 0.55, length), 0.45, 1.2);
  const arrive = v3(lineX + seam, arriveY, BATTER_Z + 0.45);
  const d1 = release.distanceTo(bounce);
  const d2 = bounce.distanceTo(arrive) * 1.2; // slower off the pitch
  const t1 = (FLIGHT * d1) / (d1 + d2);
  const before = arc(release, bounce, t1);
  const after = arc(bounce, arrive, FLIGHT - t1);
  const at = (k, out = new THREE.Vector3()) => (k * FLIGHT < t1 ? before((k * FLIGHT) / t1, out) : after((k * FLIGHT - t1) / (FLIGHT - t1), out));
  const zone = pitchZ > -3.4 ? "Short" : pitchZ > -5.2 ? "Good" : pitchZ > -6.8 ? "Full" : "Yorker";
  return { lineX, pitchZ, zone, speedKmh, release, bounce, arrive, t1, at };
}

/** How the batter plays the ball, from the outcome and the seed. */
const shotPlan = (tl) => cached(`s:${tl.seed}:${tl.outcome.kind}:${tl.outcome.label}:${tl.outcome.dismissal}`, () => makeShot(tl));
function makeShot(tl) {
  const o = tl.outcome;
  const d = deliveryPlan(tl);
  const rnd = seeded(tl.seed * 31 + 7);
  const kind = o.kind;
  const batRuns = batRunsOf(o);
  let type = "drive";
  let dir = lerp(-1.3, 1.3, rnd()); // world: 0 = straight back past the bowler, - = off side
  let struck = true;
  let runs = 0;
  if (kind === "wide" || (kind === "extra" && !o.label.startsWith("nb"))) {
    type = d.lineX < -0.3 || kind === "wide" ? "leave" : "miss";
    struck = false;
    runs = kind === "wide" ? Math.max(0, o.runs - 1) : o.runs;
  } else if (kind === "wicket") {
    const how = o.dismissal ?? "BOWLED";
    if (how === "BOWLED" || how === "HIT_WICKET") (type = "miss"), (struck = false);
    else if (how === "LBW") (type = "miss"), (struck = false);
    else if (how === "STUMPED") (type = "miss"), (struck = false);
    else if (how === "CAUGHT") type = rnd() < 0.5 ? "loft" : Math.abs(dir) > 0.9 ? (dir < 0 ? "cut" : "pull") : "loft";
    else (type = "block"), (dir = lerp(-0.9, 0.9, rnd())), (runs = 1);
  } else if (kind === "dot" || batRuns === 0) {
    const r = rnd();
    if (d.lineX < -0.28 && r < 0.45) (type = "leave"), (struck = false);
    else if (r < 0.62) (type = "block"), (dir = lerp(-0.5, 0.5, rnd()));
    else if (r < 0.82) (type = Math.abs(dir) > 0.9 ? (dir < 0 ? "cut" : "pull") : "drive"), (dir = dir * 0.9);
    else (type = "miss"), (struck = false);
  } else {
    runs = batRuns;
    if (batRuns === 6) type = Math.abs(dir) > 1 ? "pull" : "loft";
    else if (Math.abs(dir) > 0.95) type = dir < 0 ? "cut" : "pull";
    else type = "drive";
  }
  if (type === "cut") dir = Math.min(dir, -0.95);
  if (type === "pull") dir = Math.max(dir, 0.95);
  // A firm dot straight to a close fielder becomes a diving stop.
  const dive = kind === "dot" && type !== "block" && struck && rnd() < 0.7;
  return { type, dir, struck, runs, batRuns, dive };
}

// ---- The batter's bat ---------------------------------------------------------------
// Bat poses in the batter's frame: F toward the bowler (+z), O the off side (-x), U up.
// g = where the hands hold the handle, d = the way the blade points (handle to toe).

const KEYS = {
  stance: { g: [0.02, 0.24, 0.76], d: [-0.06, 0.1, -1] },
  tap: { g: [0.02, 0.24, 0.8], d: [-0.3, 0.12, -1] },
  backlift: { g: [-0.1, 0.18, 1.2], d: [-0.6, 0.38, 0.7] },
  leave: { g: [-0.06, 0.04, 1.52], d: [-0.45, 0.22, 0.85] },
  drive: { impact: { g: [0.42, 0.2, 0.64], d: [0.15, 0.05, -1] }, follow: { g: [0.12, -0.06, 1.42], d: [-0.75, -0.3, 0.5] } },
  loft: { impact: { g: [0.44, 0.2, 0.74], d: [0.3, 0.05, -1] }, follow: { g: [0.08, -0.12, 1.62], d: [-0.55, -0.25, 0.85] } },
  block: { impact: { g: [0.36, 0.16, 0.74], d: [0.2, 0.02, -1] }, follow: { g: [0.36, 0.16, 0.76], d: [0.22, 0.02, -1] } },
  miss: { impact: { g: [0.38, 0.28, 0.7], d: [0.1, 0.25, -1] }, follow: { g: [0.15, 0.05, 1.3], d: [-0.7, -0.2, 0.5] } },
  cut: { impact: { g: [0.22, 0.52, 0.98], d: [0.05, 0.92, -0.35] }, follow: { g: [-0.08, 0.32, 1.18], d: [-0.8, 0.45, -0.1] } },
  pull: { impact: { g: [0.28, 0.12, 1.12], d: [0.12, -0.96, 0.05] }, follow: { g: [-0.06, -0.12, 1.36], d: [-0.82, -0.35, 0.3] } },
};

const F = v3(0, 0, 1);
const O = v3(-1, 0, 0);
function fromFrame([f, o, u], yaw, out = new THREE.Vector3()) {
  // Rotate the frame about U by `yaw` (toward the leg side for +yaw).
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const fx = F.x * c + F.z * s;
  const fz = -F.x * s + F.z * c;
  const ox = O.x * c + O.z * s;
  const oz = -O.x * s + O.z * c;
  return out.set(fx * f + ox * o, u, fz * f + oz * o);
}

// ---- The stage -----------------------------------------------------------------------

export class Stage {
  constructor(canvas, { home, away, homeColor, awayColor, lowPower }) {
    this.canvas = canvas;
    this.quality = { high: !lowPower };
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, powerPreference: "high-performance", alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.3 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    if (!lowPower) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    this.scene = new THREE.Scene();
    this.sky = skyTexture();
    this.scene.background = this.sky;
    this.scene.fog = new THREE.Fog("#101a2c", 110, 230);
    this.camera = new THREE.PerspectiveCamera(FOV_BROADCAST, 16 / 9, 0.1, 500);

    // Floodlight: a strong key from one corner (the shadows), a softer fill from the opposite
    // side, sky and bounce.
    this.scene.add(new THREE.HemisphereLight("#b8c8ff", "#28401f", 0.75));
    const key = new THREE.DirectionalLight("#fff4e0", 2.4);
    key.position.set(-40, 60, 34);
    key.target.position.set(0, 0, -2);
    if (!lowPower) {
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      const c = key.shadow.camera;
      c.left = -36;
      c.right = 36;
      c.top = 36;
      c.bottom = -36;
      c.near = 10;
      c.far = 160;
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.03;
    }
    this.scene.add(key, key.target);
    const fill = new THREE.DirectionalLight("#dfe8ff", 1.0);
    fill.position.set(42, 50, -30);
    this.scene.add(fill);
    const rim = new THREE.DirectionalLight("#9ab8ff", 0.55);
    rim.position.set(30, 25, 60);
    this.scene.add(rim);

    this.palette = { rope: "#1c3f8f", home: homeColor, away: awayColor };
    this.stadium = buildStadium(this.scene, this.palette, this.quality, home, away);

    // Soft shadows on the ground: one blob per floodlight under each player (the four-way
    // shadows of a night match), and a contact shadow. Real shadows add to these on capable devices.
    this.shadowTex = softDisc(1, 0.5);
    this.shadowMat = new THREE.MeshBasicMaterial({ map: this.shadowTex, color: "#000000", transparent: true, opacity: 0.28, depthWrite: false });
    this.contactMat = new THREE.MeshBasicMaterial({ map: this.shadowTex, color: "#000000", transparent: true, opacity: 0.5, depthWrite: false });
    this.shadowGeo = new THREE.PlaneGeometry(1, 1);

    this.far = makeStumps();
    this.far.group.position.z = STUMPS_FAR;
    this.near = makeStumps();
    this.near.group.position.z = STUMPS_NEAR;
    this.scene.add(this.far.group, this.near.group);

    this.teams = { home, away };
    this.setSides("home");

    // The ball, a halo so it reads at night, its shadow, the bounce dust, and the tracking trail.
    this.ballTex = ballTexture();
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 18, 12), new THREE.MeshStandardMaterial({ map: this.ballTex, roughness: 0.45, emissive: "#ffffff", emissiveIntensity: 0.25 }));
    this.ball.castShadow = true;
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.shadowTex, color: "#e9f6ff", transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.halo.scale.set(0.45, 0.45, 1);
    this.ball.add(this.halo);
    this.scene.add(this.ball);
    this.ballShadow = new THREE.Mesh(this.shadowGeo, new THREE.MeshBasicMaterial({ map: this.shadowTex, color: "#000000", transparent: true, opacity: 0.55, depthWrite: false }));
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.ballShadow);
    this.dust = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.shadowTex, color: "#d9c9a0", transparent: true, opacity: 0, depthWrite: false }));
    this.scene.add(this.dust);
    this.track = null; // the Hawk-Eye trail mesh for the current ball

    this.size = { w: 0, h: 0 };
    this.timeline = null; // { startAt, revealAt, landAt?, outcome?, seed, delivery }
    this.cam = { pos: v3(...CAM_POS), look: v3(...CAM_LOOK), fov: FOV_BROADCAST };
    this.lastNow = 0;
    this.anchor = "main";
    this.info = null; // what the overlay shows: the pitch map and the shot
  }

  /** Who bats (their kit on the batters) and who bowls and fields. */
  setSides(batting) {
    if (this.batting === batting) return;
    this.batting = batting;
    const batColor = batting === "home" ? this.palette.home : this.palette.away;
    const fieldColor = batting === "home" ? this.palette.away : this.palette.home;
    if (this.cast) for (const p of this.cast.all) this.scene.remove(p.root);
    const skin = ["#c98d5f", "#a86d45", "#e0ad83", "#8c5a37", "#b98059"];
    const n = seeded(batting === "home" ? 3 : 4);
    const num = () => 1 + Math.floor(n() * 98);
    const batKit = (i) => ({ shirt: batColor, trousers: batColor, trim: "#ffffff", number: num(), skin: skin[i % skin.length], helmet: "#141a26", pads: true, gloves: "#f4f4f4", bat: batColor });
    const fieldKit = (i, cap = true) => ({ shirt: fieldColor, trousers: fieldColor, trim: "#ffffff", number: num(), skin: skin[(i + 1) % skin.length], cap: cap ? shade(fieldColor) : null });
    const striker = makePlayer(batKit(0));
    const runner = makePlayer(batKit(1));
    const bowler = makePlayer(fieldKit(2));
    const keeper = makePlayer({ ...fieldKit(3, false), helmet: shade(fieldColor), pads: true, keeperGloves: "#f2c230" });
    const umpire = makePlayer({ shirt: "#20262f", trousers: "#2b2f36", trim: "#e6e6e6", skin: skin[2], cap: "#f1f1f1" });
    const fielders = FIELD.map((_, i) => makePlayer(fieldKit(i + 4)));
    this.cast = { striker, runner, bowler, keeper, umpire, fielders, all: [striker, runner, bowler, keeper, umpire, ...fielders] };
    for (const p of this.cast.all) {
      p.shadows = [];
      for (let i = 0; i < 4; i++) {
        const s = new THREE.Mesh(this.shadowGeo, this.shadowMat);
        s.rotation.x = -Math.PI / 2;
        p.shadows.push(s);
        this.scene.add(s);
      }
      p.contact = new THREE.Mesh(this.shadowGeo, this.contactMat);
      p.contact.rotation.x = -Math.PI / 2;
      this.scene.add(p.contact);
      this.scene.add(p.root);
    }
  }

  resize(w, h) {
    if (w === this.size.w && h === this.size.h) return;
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /**
   * The ball now being bowled (or the last one): `startAt`/`revealAt` on this device's clock.
   * `outcome` arrives later (at the reveal) with `play(…, outcome)` again.
   */
  play(t) {
    this.timeline = t;
  }

  dispose() {
    this.renderer.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose?.();
      if (o.material) for (const m of [].concat(o.material)) m.dispose?.();
    });
    for (const t of this.stadium.textures) t.dispose();
    this.sky.dispose();
    this.ballTex.dispose();
    this.shadowTex.dispose();
    disposeMaterials();
  }

  // ---- One frame ---------------------------------------------------------------------

  render(now) {
    const dt = clamp((now - (this.lastNow || now)) / 1000, 0, 0.1);
    this.lastNow = now;
    const c = this.cast;
    for (const p of c.all) resetPose(p);
    this.resetStumps();
    this.ball.visible = false;
    this.ballShadow.visible = false;
    this.dust.material.opacity = 0;
    if (this.track) this.track.visible = false;

    // Everyone at their marks.
    const look = v3(...CAM_LOOK);
    const pos = v3(...CAM_POS);
    let shot = null;
    this.idle(now);

    const tl = this.timeline;
    let info = null;
    if (tl) {
      const R = (tl.revealAt - tl.startAt) / 1000; // run-up to arrival, seconds
      const t = (now - tl.startAt) / 1000;
      const landAt = Math.max(tl.revealAt, tl.landAt ?? 0);
      const landed = Boolean(tl.outcome) && now >= landAt;
      const d = deliveryPlan(tl);
      this.delivery(t, R, tl, landed);
      if (landed) shot = this.aftermath((now - landAt) / 1000, tl, look, pos);
      info = { delivery: tl.delivery, seed: tl.seed, released: t >= R - FLIGHT, pitched: t >= R - FLIGHT + d.t1, landed, sinceLand: landed ? (now - landAt) / 1000 : null, pitch: { x: d.bounce.x, z: d.pitchZ }, zone: d.zone, speedKmh: d.speedKmh, line: d.lineX, shot: landed ? this.shotInfo(tl) : null };
    }
    this.info = info;

    // Camera: the broadcast view (long lens, high behind the bowler, breathing a little), or the
    // framing a shot asked for. Springs damp per second, so every frame rate moves the same.
    const framed = Boolean(shot?.framed);
    if (!framed) {
      const breathe = Math.sin(now / 2600) * 0.3;
      pos.set(CAM_POS[0] + breathe, CAM_POS[1], CAM_POS[2]);
      look.set(...CAM_LOOK);
    }
    const fov = framed ? (shot.fov ?? FOV_SHOT) : tl && this.inFlight ? FOV_FLIGHT : FOV_BROADCAST;
    // A change of camera position (reverse angle, close-up, overhead) is a cut, not a fly-through.
    const anchor = framed ? (shot.anchor ?? "main") : "main";
    const cut = anchor !== this.anchor;
    this.anchor = anchor;
    const k = cut ? 1 : 1 - Math.exp(-dt * 3.2);
    const kl = cut ? 1 : 1 - Math.exp(-dt * 4.5);
    this.cam.pos.lerp(pos, k);
    this.cam.look.lerp(look, kl);
    this.cam.fov += (fov - this.cam.fov) * (cut ? 1 : 1 - Math.exp(-dt * 3));
    this.camera.fov = this.cam.fov;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.cam.pos);
    if (shot?.shake) {
      const a = shot.shake;
      this.camera.position.x += Math.sin(now * 0.09) * a;
      this.camera.position.y += Math.cos(now * 0.11) * a;
    }
    this.camera.lookAt(this.cam.look);
    if (this.debugCam) {
      // Dev preview only: a fixed camera for checking poses.
      this.camera.position.set(...this.debugCam.pos);
      this.camera.fov = this.debugCam.fov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(...this.debugCam.look);
    }

    // Crowd flashes and the boards.
    const roar = shot?.roar ?? 0;
    this.stadium.flashes.material.opacity = 0.15 + roar * 0.7 + Math.max(0, Math.sin(now / 90)) * 0.15 * roar;
    this.stadium.flashes.material.size = 0.7 + Math.sin(now / 70) * 0.2;
    this.stadium.boardTex.offset.x = (now / 60000) % 1;

    this.groundShadows();
    this.renderer.render(this.scene, this.camera);
  }

  resetStumps() {
    for (const set of [this.far, this.near]) {
      set.stumps.forEach((s, i) => {
        s.rotation.set(0, 0, 0);
        s.position.set([-0.114, 0, 0.114][i], 0.355, 0);
      });
      set.bails.forEach((b, i) => {
        b.position.set([-0.058, 0.058][i], 0.72, 0);
        b.rotation.set(0, 0, Math.PI / 2);
      });
      set.bailMat.emissiveIntensity = 0;
    }
  }

  /** Blob shadows: four faint ones away from the floodlights and a dark contact one. */
  groundShadows() {
    const towers = this.stadium.towers;
    for (const p of this.cast.all) {
      const at = p.root.position;
      p.root.updateWorldMatrix(true, true);
      const hip = new THREE.Vector3().setFromMatrixPosition(p.pelvis.matrixWorld);
      const lift = clamp((hip.y - 0.25) / 0.8, 0.3, 1.1);
      p.contact.position.set(hip.x, 0.012, hip.z);
      p.contact.scale.set(0.75, 0.75, 1);
      p.shadows.forEach((s, i) => {
        const tw = towers[i];
        const dx = at.x - tw.x;
        const dz = at.z - tw.z;
        const len = Math.hypot(dx, dz) || 1;
        const reach = 1.1 * lift;
        s.position.set(hip.x + (dx / len) * reach * 0.9, 0.01 + i * 0.0005, hip.z + (dz / len) * reach * 0.9);
        s.rotation.z = Math.atan2(dx, dz);
        s.scale.set(0.5, 2.2 * lift, 1);
      });
    }
  }

  /** Where everyone stands between balls, and the batter's stance. */
  idle(now) {
    const { striker, runner, keeper, umpire, bowler, fielders } = this.cast;
    // Non-striker: backing up at the bowler's end, bat grounded.
    runner.root.position.set(1.15, 0, STUMPS_NEAR - 1.4);
    runner.root.rotation.y = Math.PI;
    stand(runner, 0.13);
    this.holdBat(runner, { g: [0.2, -0.05, 0.85], d: [0.2, 0.1, -1] }, Math.PI, runner.root.position);
    // Keeper crouched behind the stumps.
    keeper.root.position.set(0.25, 0, KEEPER_Z);
    keeper.root.rotation.y = 0;
    this.crouch(keeper);
    // Umpire behind the stumps at the bowler's end.
    umpire.root.position.set(-0.2, 0, STUMPS_NEAR + 1.9);
    umpire.root.rotation.y = Math.PI;
    stand(umpire, 0.14);
    umpire.spine.rotation.x = 0.28;
    umpire.pelvis.position.y -= 0.06;
    umpire.armL.shoulder.rotation.set(-0.35, 0, -0.35);
    umpire.armR.shoulder.rotation.set(-0.35, 0, 0.35);
    umpire.armL.elbow.rotation.x = -1.3;
    umpire.armR.elbow.rotation.x = -1.3;
    // Bowler at the top of the run-up.
    bowler.root.position.set(-0.6, 0, STUMPS_NEAR + 16);
    bowler.root.rotation.y = Math.PI;
    stand(bowler, 0.13);
    fielders.forEach((f, i) => {
      const [x, z] = FIELD[i];
      f.root.position.set(x, 0, z);
      f.root.rotation.y = Math.atan2(-x, BATTER_Z - z);
      stand(f, 0.15);
    });
    // Batter: in the stance, breathing, tapping the bat.
    this.stance(striker, now / 1000, 0);
  }

  crouch(p, rise = 0) {
    const yaw = p.root.rotation.y;
    const c = p.root.position;
    p.pelvis.position.y = lerp(0.55, PELVIS_Y - 0.12, rise);
    p.spine.rotation.x = lerp(0.55, 0.25, rise);
    footTo(p, "L", v3(c.x + Math.cos(yaw) * 0.28, 0, c.z - Math.sin(yaw) * 0.28), yaw + 0.5);
    footTo(p, "R", v3(c.x - Math.cos(yaw) * 0.28, 0, c.z + Math.sin(yaw) * 0.28), yaw - 0.5);
    p.armL.shoulder.rotation.set(-0.9 - rise * 0.4, 0, -0.25);
    p.armR.shoulder.rotation.set(-0.9 - rise * 0.4, 0, 0.25);
    p.armL.elbow.rotation.x = -0.6;
    p.armR.elbow.rotation.x = -0.6;
  }

  /** The batter's stance at the crease (t seconds, for breathing and taps); `lift` 0..1 picks the bat up. */
  stance(p, t, lift, trigger = 0) {
    const S = v3(0.36 - trigger * 0.06, 0, BATTER_Z - trigger * 0.04);
    p.root.position.copy(S);
    p.root.rotation.y = -Math.PI / 2 + 0.22;
    p.pelvis.position.y = PELVIS_Y - 0.14 + Math.sin(t * 2.1) * 0.006;
    p.spine.rotation.x = 0.4;
    p.spine.rotation.y = 0.05;
    footTo(p, "L", v3(S.x - 0.02, 0, S.z + 0.25), -Math.PI / 2 + 0.15);
    footTo(p, "R", v3(S.x + 0.02, 0, S.z - 0.22), -Math.PI / 2 - 0.05);
    // Taps the bat, then the backlift.
    const tap = lift > 0 ? 0 : Math.max(0, Math.sin(t * 5.2)) ** 2 * (Math.sin(t * 0.7) > -0.2 ? 1 : 0);
    const k = mixKeys(KEYS.stance, KEYS.tap, tap);
    this.holdBat(p, mixKeys(k, KEYS.backlift, ease(lift)), 0, S);
    lookAt(p, v3(0, 1.9, STUMPS_NEAR));
  }

  /** Poses the bat from a key ({g, d} in the batter's frame, turned by `yaw`) and puts both hands on the handle. */
  holdBat(p, key, yaw, origin) {
    if (!p.bat) return;
    const gp = fromFrame(key.g, yaw).add(origin);
    const dir = fromFrame(key.d, yaw).normalize();
    // Elbows out and back.
    p.root.updateWorldMatrix(true, true);
    const back = fromFrame([-0.6, -0.4, 0.2], yaw).add(origin).setY(1.1);
    const top = gp.clone().addScaledVector(dir, -0.05);
    handTo(p, "L", top, back.clone().add(v3(0, 0, 0)));
    const hl = handWorld(p, "L");
    const low = hl.clone().addScaledVector(dir, 0.11);
    handTo(p, "R", low, back.clone().add(v3(0, -0.3, 0)));
    // The bat follows the top hand, so they never part.
    const face = fromFrame([1, 0.15, 0], yaw);
    face.addScaledVector(dir, -face.dot(dir)).normalize();
    const yAxis = dir.clone().negate();
    const xAxis = new THREE.Vector3().crossVectors(yAxis, face).normalize();
    const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);
    const m = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
    const worldQ = new THREE.Quaternion().setFromRotationMatrix(m);
    const worldPos = hl.clone().addScaledVector(dir, -0.07);
    // The bat is a child of the root: convert.
    const inv = p.root.matrixWorld.clone().invert();
    p.bat.position.copy(worldPos.applyMatrix4(inv));
    const rq = new THREE.Quaternion();
    p.root.getWorldQuaternion(rq);
    p.bat.quaternion.copy(rq.invert().multiply(worldQ));
  }

  /** Run-up, gather, release and flight up to the batter (t in seconds from the run-up). */
  delivery(t, R, tl, landed) {
    const { striker, bowler, fielders, keeper, runner } = this.cast;
    const d = deliveryPlan(tl);
    const releaseAt = R - FLIGHT;
    const strideAt = releaseAt - GATHER;
    this.inFlight = t >= releaseAt && t < R;

    // ---- Bowler
    const runStart = v3(-0.6, 0, STUMPS_NEAR + 16);
    const runEnd = v3(-0.42, 0, STUMPS_NEAR + 1.6);
    const run = line(runStart, runEnd);
    if (t < strideAt) {
      // Accelerating from a walk to full pace, reaching the gather on time.
      const T = Math.max(strideAt, 0.5);
      const v0 = 1.6;
      const acc = Math.max(0.5, (2 * (run.len - v0 * T)) / (T * T));
      const s = travelled(t, v0, acc, 99);
      if (t > 0) gait(bowler, run, s, speedAt(t, v0, acc, 99));
      bowler.armR.shoulder.rotation.x = clamp(bowler.armR.shoulder.rotation.x, -1, 1);
      lookAt(bowler, v3(0, 0.5, BATTER_Z));
    } else if (t < releaseAt + 1.6) {
      this.bowl(bowler, t - strideAt, runEnd);
    } else {
      // Walking back to the mark after the follow-through.
      const end = v3(-2.1, 0, STUMPS_NEAR - 5.5);
      const back = line(end, v3(-1.2, 0, STUMPS_NEAR + 6));
      const s = travelled(t - releaseAt - 1.6, 0, 2, 1.6);
      gait(bowler, back, s, 1.5);
    }

    // ---- Fielders walk in with the bowler, then set.
    if (t > 0) {
      const walk = clamp(t / R, 0, 1);
      fielders.forEach((f, i) => {
        const [x, z] = FIELD[i];
        const r = Math.hypot(x, z - BATTER_Z) || 1;
        const from = v3(x, 0, z);
        const to = v3(x - (x / r) * 3, 0, z - ((z - BATTER_Z) / r) * 3);
        const s = travelled(Math.min(t, R - 0.3), 0.6, 1.2, 1.7);
        const path = line(from, to);
        gait(f, path, Math.min(s, path.len + 2), walk < 0.92 ? 1.6 : 0.3);
        f.root.rotation.y = Math.atan2(-to.x, BATTER_Z - to.z);
        if (t > R - 0.4) {
          f.pelvis.position.y -= 0.1 * ease((t - (R - 0.4)) / 0.3);
          f.spine.rotation.x += 0.25 * ease((t - (R - 0.4)) / 0.3);
        }
        lookAt(f, v3(0, 1, BATTER_Z));
      });
      // The non-striker backs up as the ball is bowled.
      const backUp = clamp((t - (releaseAt - 0.6)) / 0.8, 0, 1);
      if (backUp > 0) {
        runner.root.position.set(1.15, 0, STUMPS_NEAR - 1.4 - backUp * 1.2);
        stand(runner, 0.13);
        this.holdBat(runner, { g: [0.2, -0.05, 0.85], d: [0.3, 0.1, -1] }, Math.PI, runner.root.position);
      }
      // The keeper rises as the ball comes.
      if (t > releaseAt) this.crouch(keeper, ease((t - releaseAt) / FLIGHT) * 0.5);
    }

    // ---- Batter: taps, a trigger step as the bowler gathers, the backlift through the flight.
    const lift = clamp((t - (releaseAt - 0.15)) / (FLIGHT + 0.05), 0, 1);
    const trigger = ease(clamp((t - (strideAt + 0.1)) / 0.3, 0, 1));
    this.stance(striker, t, landed ? 1 : lift, trigger);

    // ---- The ball in flight: release, bounce (dust), and on to the batter.
    if (t >= releaseAt && t < R) {
      const k = (t - releaseAt) / FLIGHT;
      const p = d.at(k);
      this.showBall(p, t * 30);
      this.drawTrack(tl, k);
      if (t >= releaseAt + d.t1) this.puff(d.bounce, t - releaseAt - d.t1);
    }
    if (!landed && t >= R && t < R + 1.5) this.showBall(d.arrive, 0); // waiting for the result
  }

  /** The bound, delivery stride, arm over the top, release and follow-through (u = seconds from the gather). */
  bowl(p, u, runEnd) {
    const g = clamp(u / GATHER, 0, 1); // the gather to release
    const after = Math.max(0, u - GATHER); // seconds since release
    const yaw = Math.PI;
    p.root.rotation.y = yaw;
    // Body travels forward through the bound and the stride, then the follow-through veers off the pitch.
    const zFront = STUMPS_NEAR - 1.05;
    const z = lerp(runEnd.z, zFront + 0.25, easeOut(g));
    p.root.position.set(lerp(runEnd.x, -0.35, g), 0, z);
    const bound = Math.sin(Math.PI * clamp(g / 0.6, 0, 1));
    p.pelvis.position.y = PELVIS_Y - 0.06 + bound * 0.16 - (g > 0.85 ? (g - 0.85) * 0.6 : 0);
    // Side-on at the gather (left shoulder to the batter), chest through to the front after release.
    const open = after > 0 ? easeOut(after / 0.35) : 0;
    p.pelvis.rotation.y = lerp(-1.1, -0.2, g * 0.6) + open * 0.9;
    p.spine.rotation.y = lerp(-0.25, 0, g) + open * 0.45;
    p.spine.rotation.x = lerp(-0.12, -0.2, g) + open * 0.75;
    // Arms: the front arm points high at the batter then pulls down; the bowling arm goes back,
    // up and over straight, releasing just past vertical, then sweeps across the body.
    const arm = g < 1 ? lerp(0.2, Math.PI * 1.04, easeIn(g)) : Math.PI * 1.04 + easeOut(after / 0.45) * Math.PI * 0.9;
    p.armR.shoulder.rotation.set(arm, 0, after > 0 ? -0.35 * easeOut(after / 0.4) : 0.08);
    p.armR.elbow.rotation.x = 0;
    p.armL.shoulder.rotation.set(g < 0.7 ? lerp(-0.8, -2.8, ease(g / 0.7)) : lerp(-2.8, 0.6, ease((g - 0.7) / 0.3 + after * 2)), 0, -0.2);
    p.armL.elbow.rotation.x = -0.2 - (after > 0 ? 1 : 0) * 0.6;
    // Feet: last stride lands, both off the ground in the bound, back foot down side-on, front
    // foot braced on the crease at release; then the follow-through strides.
    if (after <= 0) {
      const backFoot = v3(lerp(runEnd.x, -0.38, g), Math.max(0, bound * 0.22 - (g > 0.55 ? 1 : 0)), lerp(runEnd.z, STUMPS_NEAR - 0.05, ease(clamp(g / 0.55, 0, 1))));
      if (g > 0.55) backFoot.y = 0;
      const frontFoot = v3(lerp(runEnd.x, -0.3, g), g < 0.92 ? Math.max(0.06, bound * 0.35) : 0, lerp(runEnd.z - 0.6, zFront, ease(g)));
      footTo(p, "R", backFoot, yaw - (g > 0.5 ? 1.3 : 0.2));
      footTo(p, "L", frontFoot, yaw - 0.25, g < 0.9 ? -0.4 : 0);
    } else {
      const fromPt = v3(-0.3, 0, zFront + 0.2);
      const to = v3(-2.1, 0, STUMPS_NEAR - 5.5);
      const path = line(fromPt, to);
      const s = travelled(after, 6, -3.2, 6);
      const ss = Math.min(s, 6 * 1.875 - 0.5 * 3.2 * 1.875 * 1.875); // decelerating to a stop
      gait(p, path, after < 1.875 ? ss : path.len + 4, Math.max(0.5, 6 - 3.2 * after));
      p.spine.rotation.x = 0.55 * (1 - clamp(after / 1.4, 0, 1)) + 0.05;
      if (after < 0.45) {
        p.armR.shoulder.rotation.set(arm, 0, -0.35);
        p.armR.elbow.rotation.x = -0.2;
      }
    }
    lookAt(p, v3(0, 0.6, BATTER_Z));
  }

  showBall(p, spin = 0) {
    this.ball.visible = true;
    this.ball.position.copy(p);
    this.ball.rotation.set(spin, spin * 0.3, 0);
    // The shadow straight below: smaller and fainter as the ball rises.
    const h = Math.max(0, p.y);
    this.ballShadow.visible = true;
    this.ballShadow.position.set(p.x + h * 0.25, 0.015, p.z + h * 0.18);
    const s = 0.14 + h * 0.05;
    this.ballShadow.scale.set(s, s, 1);
    this.ballShadow.material.opacity = clamp(0.6 - h * 0.05, 0.12, 0.6);
  }

  puff(at, age) {
    if (age > 0.6) return;
    this.dust.position.set(at.x, 0.12 + age * 0.3, at.z);
    const s = 0.3 + age * 1.4;
    this.dust.scale.set(s, s * 0.6, 1);
    this.dust.material.opacity = 0.55 * (1 - age / 0.6);
  }

  /** The Hawk-Eye trail: the ball's path so far (k = how much of the flight), carried on to the stumps for some outcomes. */
  drawTrack(tl, k, extend = null) {
    const d = deliveryPlan(tl);
    const key = `${tl.seed}:${extend ? "x" : ""}`;
    if (!this.track || this.track.userData.key !== key) {
      if (this.track) {
        this.scene.remove(this.track);
        this.track.geometry.dispose();
      }
      const pts = [];
      for (let i = 0; i <= 40; i++) pts.push(d.at(i / 40));
      if (extend) for (let i = 1; i <= 10; i++) pts.push(d.arrive.clone().lerp(extend, i / 10));
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, pts.length * 2, 0.035, 6, false);
      if (!this.trackMat) this.trackMat = new THREE.MeshBasicMaterial({ color: "#ff3d3d", transparent: true, opacity: 0.55, depthWrite: false });
      this.track = new THREE.Mesh(geo, this.trackMat);
      this.track.userData = { key, flightShare: 40 / (pts.length - 1) };
      this.scene.add(this.track);
    }
    this.track.visible = true;
    const share = k * this.track.userData.flightShare;
    const total = this.track.geometry.index.count;
    this.track.geometry.setDrawRange(0, Math.floor((clamp(share, 0, 1) * total) / 6) * 6);
  }

  /** The shot as the overlay's wagon wheel shows it. */
  shotInfo(tl) {
    const s = shotPlan(tl);
    return { type: s.type, dir: s.dir, runs: s.runs, struck: s.struck };
  }

  /**
   * What happens after the ball reaches the batter. `s` = seconds since the reveal. Returns the
   * camera plan for this frame (it writes into `look` and `pos`).
   */
  aftermath(s, tl, look, pos) {
    const { striker, runner, bowler, keeper, umpire, fielders } = this.cast;
    const o = tl.outcome;
    const d = deliveryPlan(tl);
    const plan = shotPlan(tl);
    const rnd = seeded(tl.seed * 13 + 5);
    // A struck ball freezes for a beat at impact.
    const se = plan.struck && s > IMPACT ? Math.max(IMPACT, s - HITSTOP) : s;
    const after = Math.max(0, se - IMPACT); // seconds since contact
    const S = v3(0.36, 0, BATTER_Z);
    const yaw = plan.type === "cut" ? (plan.dir + 1.35) * 0.4 : plan.type === "pull" ? (plan.dir - 1.2) * 0.4 : clamp(plan.dir, -0.8, 0.8) * 0.75;
    const keys = KEYS[plan.type];

    // ---- The batter's shot
    const swing = (striker) => {
      striker.root.position.copy(S);
      striker.root.rotation.y = -Math.PI / 2 + 0.22;
      const front = plan.type === "cut" || plan.type === "pull" ? -0.12 : plan.type === "leave" ? 0.05 : 0.42;
      const stride = ease(clamp(se / 0.18, 0, 1));
      const lunge = front * stride;
      striker.pelvis.position.y = PELVIS_Y - 0.14 - Math.abs(lunge) * 0.22;
      striker.pelvis.position.x = 0;
      striker.root.position.z += lunge * 0.45;
      striker.spine.rotation.x = 0.4 + (front > 0.2 ? 0.18 * stride : 0);
      footTo(striker, "L", v3(S.x - 0.02 - (plan.type === "pull" ? -0.15 : 0) * stride, 0, S.z + 0.25 + lunge), -Math.PI / 2 + 0.15 + yaw * 0.5 * stride);
      footTo(striker, "R", v3(S.x + 0.02 + (plan.type === "cut" ? -0.18 : 0) * stride, 0, S.z - 0.22 + Math.min(0, lunge) * 0.8), -Math.PI / 2 - 0.05);
      let key;
      if (plan.type === "leave") key = mixKeys(KEYS.backlift, KEYS.leave, ease(se / 0.2));
      else if (se < IMPACT) key = mixKeys(KEYS.backlift, keys.impact, easeIn(se / IMPACT));
      else key = mixKeys(keys.impact, keys.follow, easeOut(after / 0.38));
      // Chest opens through the shot.
      striker.spine.rotation.y = plan.type === "leave" ? 0.05 : lerp(-0.15, 0.85, ease(se / 0.4)) * (plan.type === "block" ? 0.3 : 1);
      this.holdBat(striker, key, yaw, striker.root.position);
      lookAt(striker, plan.struck ? this.ball.position.clone() : v3(d.arrive.x, 0.3, d.arrive.z));
    };
    swing(striker);

    // The ball from the arrival point to contact.
    const contact = v3(d.arrive.x + (plan.type === "cut" ? -0.35 : plan.type === "pull" ? 0.25 : 0), clamp(d.arrive.y, 0.35, 1.1), BATTER_Z + 0.55);
    const preImpact = (k) => d.arrive.clone().lerp(contact, k);
    const kind = o.kind;
    let cam = null;

    // Runs between the wickets: both batters, shuttle by shuttle.
    const runBetween = (n, from) => {
      if (n <= 0 || s < from) return;
      const a = STUMPS_FAR + 1.6;
      const b = STUMPS_NEAR - 1.6;
      const leg = Math.abs(b - a);
      const tt = s - from;
      const dist = travelled(tt, 1.5, 7, 6.6);
      const total = leg * n;
      const shuttle = (startZ, x) => ({
        len: total,
        at: (q, out = new THREE.Vector3()) => {
          const qq = clamp(q, 0, total);
          const i = Math.min(Math.floor(qq / leg), n - 1);
          const f = qq - i * leg;
          const fromZ = i % 2 === 0 ? startZ : startZ === a ? b : a;
          const toZ = fromZ === a ? b : a;
          return out.set(x, 0, lerp(fromZ, toZ, f / leg));
        },
        headingAt: (q) => {
          const qq = clamp(q, 0, total - 0.01);
          const i = Math.min(Math.floor(qq / leg), n - 1);
          const fromZ = i % 2 === 0 ? startZ : startZ === a ? b : a;
          return fromZ === a ? 0 : Math.PI;
        },
      });
      for (const [p, startZ, x] of [
        [striker, a, 0.7],
        [runner, b, -0.7],
      ]) {
        resetPose(p);
        gait(p, shuttle(startZ, x), dist, dist < total ? speedAt(tt, 1.5, 7, 6.6) : 0.2);
        // Bat carried in the bottom hand.
        p.root.updateWorldMatrix(true, true);
        const h = p.root.rotation.y;
        this.holdBat(p, { g: [0.12, -0.25, 0.95], d: [0.5, -0.15, -0.6] }, h, p.root.position);
      }
    };

    // The nearest fielder runs to where the ball is going, picks it up and throws it in.
    const chase = (target, startAt, arriveBy) => {
      let best = 0;
      let bd = Infinity;
      fielders.forEach((f, i) => {
        const dd = f.root.position.distanceTo(target);
        if (dd < bd) {
          bd = dd;
          best = i;
        }
      });
      const f = fielders[best];
      const from = f.root.position.clone();
      const path = line(from, target);
      const tt = Math.max(0, s - startAt);
      const sp = clamp(path.len / Math.max(arriveBy - startAt, 0.6), 3, 8);
      const dist = travelled(tt, 1, 9, sp);
      resetPose(f);
      gait(f, path, dist, dist < path.len ? speedAt(tt, 1, 9, sp) : 0.3);
      lookAt(f, this.ball.position.clone());
      return { f, reached: dist >= path.len, at: path.at(dist) };
    };
    const throwIn = (f, from, to, t0, dur) => {
      // Over-arm throw: arm back, whip through, ball on a flat arc.
      const tt = s - t0;
      if (tt < 0) return false;
      f.root.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      const wind = clamp(tt / 0.25, 0, 1);
      const whip = clamp((tt - 0.25) / 0.15, 0, 1);
      f.armR.shoulder.rotation.set(lerp(0, 2.3, wind) - whip * 3.6, 0, 0.2);
      f.armR.elbow.rotation.x = -0.9 * (1 - whip);
      f.armL.shoulder.rotation.set(-1.6 * wind * (1 - whip), 0, -0.2);
      f.spine.rotation.y = lerp(-0.5, 0.5, whip);
      if (tt < 0.4) return false;
      const k = clamp((tt - 0.4) / dur, 0, 1);
      const p = arc(v3(from.x, 1.9, from.z), v3(to.x, 0.9, to.z), dur, 5)(k);
      this.showBall(p, tt * 25);
      return k >= 1;
    };
    // The keeper gathers a ball that reaches him.
    const keeperTakes = (at, t0) => {
      const k = clamp((s - t0) / 0.25, 0, 1);
      keeper.root.position.x = lerp(0.25, at.x, ease(k));
      this.crouch(keeper, 0.6);
      handTo(keeper, "L", at.clone().add(v3(0.08, 0, 0.05)), keeper.root.position.clone().add(v3(1, 0.3, -1)));
      handTo(keeper, "R", at.clone().add(v3(-0.08, 0, 0.05)), keeper.root.position.clone().add(v3(-1, 0.3, -1)));
    };
    const celebrate = (p, t0, jump = true) => {
      const k = clamp((s - t0) / 0.35, 0, 1);
      if (k <= 0) return;
      p.armL.shoulder.rotation.set(-2.9 * ease(k), 0, -0.35 * k);
      p.armR.shoulder.rotation.set(-2.9 * ease(k), 0, 0.35 * k);
      p.armL.elbow.rotation.x = -0.15;
      p.armR.elbow.rotation.x = -0.15;
      if (jump) {
        const hop = Math.max(0, Math.sin((s - t0) * 7)) * 0.18 * (s - t0 < 1.6 ? 1 : 0);
        p.root.position.y = hop;
      }
    };
    const umpireSignal = (sign, t0) => {
      const k = ease(clamp((s - t0) / 0.4, 0, 1));
      if (k <= 0) return;
      const u = umpire;
      if (sign === "out") u.armR.shoulder.rotation.set(-2.9 * k, 0, 0.1), (u.armR.elbow.rotation.x = 0);
      else if (sign === "six") {
        u.armL.shoulder.rotation.set(-3 * k, 0, -0.1);
        u.armR.shoulder.rotation.set(-3 * k, 0, 0.1);
        u.armL.elbow.rotation.x = u.armR.elbow.rotation.x = 0;
      } else if (sign === "four") {
        const wave = Math.sin((s - t0) * 9) * 0.5;
        u.armR.shoulder.rotation.set(-1.4 * k, 0, (0.4 + wave) * k);
        u.armR.elbow.rotation.x = 0;
      } else if (sign === "wide") {
        u.armL.shoulder.rotation.set(0, 0, -1.55 * k);
        u.armR.shoulder.rotation.set(0, 0, 1.55 * k);
        u.armL.elbow.rotation.x = u.armR.elbow.rotation.x = 0;
      } else if (sign === "noball") {
        u.armL.shoulder.rotation.set(0, 0, -1.55 * k);
        u.armL.elbow.rotation.x = 0;
      }
    };
    // Following the ball: the main camera (behind the bowler, a little higher) pans and zooms to
    // keep about `width` metres of field round the ball in shot. A ball going back past the
    // bowler cuts to the reverse angle behind the batter instead.
    const watch = (p, end, width = 34) => {
      const reverse = end.z > 12;
      if (reverse) pos.set(-end.x * 0.25, 17, -58);
      else pos.set(end.x * 0.15, 13, 52);
      look.set(p.x, Math.max(p.y * 0.6, 0.5), p.z);
      const fov = clamp((2 * Math.atan(width / 2 / pos.distanceTo(look)) * 180) / Math.PI, 12, 48);
      return { framed: true, fov, anchor: reverse ? "reverse" : "main" };
    };
    const closeUp = (who) => {
      const at = who.root.position;
      look.set(at.x, 1.35, at.z);
      pos.set(at.x - 1.6, 1.7, at.z + 3.4);
      return { framed: true, fov: 36, anchor: "close", roar: 0.6 };
    };
    const shakeAt = (amp) => (plan.struck && s > IMPACT && s < IMPACT + 0.35 ? amp * (1 - (s - IMPACT) / 0.35) : 0);

    // ---- Before contact: the ball meets the bat (or passes it).
    if (se < IMPACT && plan.struck) {
      this.showBall(preImpact(se / IMPACT), se * 30);
      this.drawTrack(tl, 1);
      return { roar: 0 };
    }

    // ---- Wide
    if (kind === "wide") {
      const k = clamp(s / 0.45, 0, 1);
      const end = v3(d.arrive.x - 1.35, 0.7, KEEPER_Z + 0.35); // swinging away past off stump to the keeper
      this.showBall(d.arrive.clone().lerp(end, k), s * 20);
      keeperTakes(end, 0);
      this.drawTrack(tl, 1);
      umpireSignal("wide", 0.6);
      runBetween(plan.runs, 0.8);
      return null;
    }

    // ---- Wickets
    if (kind === "wicket") {
      const how = o.dismissal ?? "BOWLED";
      let roar = 1;
      if (how === "BOWLED" || how === "HIT_WICKET") {
        const stumpsAt = v3(0, 0.45, STUMPS_FAR);
        const k = clamp(s / 0.22, 0, 1);
        if (s < 0.22) this.showBall(d.arrive.clone().lerp(stumpsAt, k), s * 30);
        this.drawTrack(tl, 1, stumpsAt);
        const hit = clamp((s - 0.22) / 0.9, 0, 1);
        if (s >= 0.22) {
          this.far.stumps[1].rotation.x = -0.6 * easeOut(hit);
          this.far.stumps[0].rotation.x = -0.3 * easeOut(hit);
          this.far.stumps[0].rotation.z = 0.25 * easeOut(hit);
          this.far.stumps[2].rotation.x = -0.35 * easeOut(hit);
          this.far.stumps[2].rotation.z = -0.2 * easeOut(hit);
          this.far.bails.forEach((b, i) => {
            b.position.set((i ? 0.45 : -0.4) * hit, 0.72 + Math.sin(hit * Math.PI) * 1.2 - hit * 0.7, -2.4 * hit);
            b.rotation.set(hit * 9, hit * 5 * (i ? 1 : -1), Math.PI / 2);
          });
          this.far.bailMat.emissiveIntensity = 2.5 * (1 - hit * 0.6);
          this.showBall(v3(0, BALL_R, STUMPS_FAR - 0.5 - easeOut(hit) * 3.5), s * 10);
        }
        celebrate(bowler, 0.5);
      } else if (how === "CAUGHT") {
        const dist = lerp(16, 32, rnd());
        const target = v3(contact.x + Math.sin(plan.dir) * dist, 2.1, contact.z + Math.cos(plan.dir) * dist);
        const T = 1.9;
        const k = clamp(after / T, 0, 1);
        const p = arc(contact, target, T, 7.5)(k);
        const { f, reached } = chase(v3(target.x, 0, target.z), IMPACT + HITSTOP, IMPACT + HITSTOP + T - 0.2);
        if (k < 1) this.showBall(p, after * 20);
        else {
          f.root.position.set(target.x, 0, target.z);
          this.showBall(v3(target.x, 2.05, target.z), 0);
        }
        // Hands up under the ball as it comes down.
        if (reached || k > 0.7) {
          const ball = this.ball.position;
          handTo(f, "L", ball.clone().add(v3(0.06, -0.05, 0)), f.root.position.clone().add(v3(1, 0.5, -1)));
          handTo(f, "R", ball.clone().add(v3(-0.06, -0.05, 0)), f.root.position.clone().add(v3(-1, 0.5, -1)));
        }
        if (k >= 1) celebrate(f, IMPACT + HITSTOP + T + 0.2);
        celebrate(bowler, IMPACT + HITSTOP + T + 0.1);
        if (after < T + 0.3) cam = watch(this.ball.position, target, 26);
      } else if (how === "LBW") {
        const pad = v3(S.x - 0.12, 0.42, S.z + 0.6);
        const k = clamp(s / 0.14, 0, 1);
        if (s < 0.14) this.showBall(d.arrive.clone().lerp(pad, k), s * 30);
        else {
          const r2 = clamp((s - 0.14) / 0.7, 0, 1);
          this.showBall(arc(pad, v3(pad.x + 0.9, BALL_R, pad.z + 2.2), 0.7)(r2), s * 12);
        }
        this.drawTrack(tl, 1, v3(0, 0.5, STUMPS_FAR));
        celebrate(bowler, 0.25, false);
        bowler.root.rotation.y = Math.PI * 0.8;
        umpireSignal("out", 1.1);
      } else if (how === "STUMPED") {
        striker.root.position.z += 0.9 * ease(clamp(s / 0.3, 0, 1));
        const take = v3(0.15, 0.6, KEEPER_Z + 0.5);
        const k = clamp(s / 0.35, 0, 1);
        if (s < 0.35) this.showBall(d.arrive.clone().lerp(take, k), s * 30);
        keeperTakes(take, 0.1);
        const whip = clamp((s - 0.5) / 0.3, 0, 1);
        if (whip > 0) {
          keeper.root.position.z = lerp(KEEPER_Z, STUMPS_FAR - 0.6, ease(whip));
          this.showBall(take.clone().lerp(v3(0, 0.7, STUMPS_FAR - 0.2), ease(whip)), 0);
        }
        const hit = clamp((s - 0.8) / 0.7, 0, 1);
        if (hit > 0) {
          this.far.bails.forEach((b, i) => {
            b.position.set((i ? 0.3 : -0.3) * hit, 0.72 + Math.sin(hit * Math.PI) * 0.6, 0.8 * hit);
            b.rotation.set(hit * 6, 0, Math.PI / 2);
          });
          this.far.bailMat.emissiveIntensity = 2.5 * (1 - hit * 0.6);
        }
        celebrate(keeper, 1.0, false);
      } else {
        // Run out: pushed into the field, a quick single, the throw beats the runner.
        const target = v3(contact.x + Math.sin(plan.dir) * 15, 0, contact.z + Math.cos(plan.dir) * 15);
        const T = 1.0;
        const k = clamp(after / T, 0, 1);
        if (k < 1) this.showBall(contact.clone().lerp(target, easeOut(k)).setY(BALL_R), after * 25);
        const { f } = chase(target, IMPACT + 0.15, IMPACT + T);
        const done = throwIn(f, target, v3(0, 0.8, STUMPS_NEAR), IMPACT + T + 0.05, 0.5);
        if (s < 2.1) runBetween(1, 0.3);
        const hit = clamp((s - (IMPACT + T + 0.95)) / 0.7, 0, 1);
        if (done || hit > 0) {
          this.near.bails.forEach((b, i) => {
            b.position.set((i ? 0.35 : -0.35) * hit, 0.72 + Math.sin(hit * Math.PI) * 0.8, 1.4 * hit);
          });
          this.near.bailMat.emissiveIntensity = 2.5 * (1 - hit * 0.6);
        }
        if (s < 2.2) {
          // From high above the bowler's end: the whole run and the throw.
          pos.set(0, 40, 34);
          look.set(0, 0, -2);
          cam = { framed: true, fov: 40, anchor: "top" };
        }
        roar = 0.8;
      }
      // Celebration, then a close-up of the batter on the way off.
      if (s > 1.0) fielders.slice(1, 4).forEach((f) => celebrate(f, 1.0));
      if (s > 2.4 && s < 4.6) {
        striker.neck.rotation.set(0.4, 0, 0);
        striker.spine.rotation.x = 0.2;
        return closeUp(striker);
      }
      return { ...(cam ?? {}), roar };
    }

    // ---- Dots, byes and no-balls with nothing off the bat
    const n = o.runs;
    if (!plan.struck) {
      // Left alone or missed: the keeper takes it, or (byes) it beats him.
      const byes = kind === "extra" && !o.label.startsWith("nb") && n > 0;
      if (byes) {
        const k = clamp(s / 1.4, 0, 1);
        this.showBall(v3(d.arrive.x - k * 7, BALL_R, lerp(d.arrive.z, STUMPS_FAR - 20, easeOut(k))), s * 15);
        const dive = clamp(s / 0.3, 0, 1);
        keeper.pelvis.rotation.z = 1.2 * dive;
        keeper.pelvis.position.y = lerp(0.55, 0.3, dive);
        runBetween(n, 0.3);
        chase(v3(d.arrive.x - 7, 0, STUMPS_FAR - 20), 0.3, 1.6);
        return null;
      }
      const end = v3(d.arrive.x * 0.8, 0.62, KEEPER_Z + 0.35);
      const k = clamp(s / 0.35, 0, 1);
      if (s < 0.35) this.showBall(d.arrive.clone().lerp(end, k), s * 30);
      else if (s < 0.9) this.showBall(end, 0);
      keeperTakes(end, 0);
      this.drawTrack(tl, 1);
      if (o.label.startsWith("nb")) umpireSignal("noball", 0.5);
      return null;
    }

    if (batRunsOf(o) === 0) {
      // A dot off the bat: blocked back down the pitch, or a firm shot stopped with a dive.
      if (plan.dive) {
        const fi = plan.dir < 0 ? 2 : 5; // point or mid-wicket
        const f = fielders[fi];
        const base = f.root.position.clone();
        const target = v3(base.x + (plan.dir < 0 ? 1.4 : -1.4), BALL_R, base.z + 1.2);
        const T = 0.55;
        const k = clamp(after / T, 0, 1);
        this.showBall(contact.clone().lerp(target, k).setY(BALL_R + Math.sin(k * Math.PI) * 0.3), after * 30);
        // The dive: launch sideways, body flat, arms out, land and roll up.
        const dv = clamp((after - 0.15) / 0.35, 0, 1);
        const lie = clamp((after - 0.5) / 1.0, 0, 1);
        f.root.position.lerpVectors(base, v3(target.x, 0, target.z), ease(dv));
        f.root.rotation.y = Math.atan2(contact.x - base.x, contact.z - base.z);
        const side = plan.dir < 0 ? -1 : 1;
        f.pelvis.rotation.z = side * 1.35 * ease(dv) * (1 - ease(clamp((after - 1.4) / 0.5, 0, 1)));
        f.pelvis.position.y = lerp(PELVIS_Y - 0.12, 0.28, ease(dv)) + ease(clamp((after - 1.4) / 0.5, 0, 1)) * (PELVIS_Y - 0.4);
        f.armL.shoulder.rotation.set(-2.6 * dv, 0, -0.3);
        f.armR.shoulder.rotation.set(-2.6 * dv, 0, 0.3);
        f.legL.hip.rotation.set(0.2 * dv, 0, 0);
        f.legR.hip.rotation.set(-0.2 * dv, 0, 0);
        if (k >= 1 && lie < 1) this.showBall(handWorld(f, "L"), 0);
        if (after < 1.4) cam = watch(f.root.position.clone().lerp(contact, 0.4), target, 22);
        return { ...(cam ?? {}), roar: 0.25, shake: shakeAt(0.02) };
      }
      const toward = plan.type === "block" ? 2.6 : 5;
      const target = v3(contact.x + Math.sin(plan.dir) * toward, BALL_R, contact.z + Math.cos(plan.dir) * toward);
      const k = clamp(after / 1.1, 0, 1);
      this.showBall(contact.clone().lerp(target, easeOut(k)).setY(BALL_R + Math.max(0, 0.25 - k) * 1.2), after * 18);
      if (s > 1.2) {
        const walk = line(bowler.root.position.clone(), v3(target.x, 0, target.z));
        gait(bowler, walk, travelled(s - 1.2, 0.5, 2, 2), 1.8);
      }
      return { roar: 0, shake: shakeAt(0.015) };
    }

    // ---- Runs off the bat
    const runs = batRunsOf(o);
    if (runs === 6) {
      const dist = BOUNDARY + lerp(10, 26, rnd());
      const T = 2.7;
      const k = clamp(after / T, 0, 1);
      const end = v3(contact.x + Math.sin(plan.dir) * dist, 14, contact.z + Math.cos(plan.dir) * dist);
      const p = arc(contact, end, T, 7)(k);
      if (k < 1) this.showBall(p, after * 25);
      fielders.forEach((f) => lookAt(f, this.ball.position.clone()));
      umpireSignal("six", 2.2);
      cam = watch(p, end, 30 + p.y * 1.2);
      return { ...cam, roar: clamp(after / 1.4, 0, 1), shake: shakeAt(0.05) };
    }
    if (runs === 4) {
      const dist = BOUNDARY - contact.z * Math.cos(plan.dir) + 1;
      const T = 1.8;
      const k = clamp(after / T, 0, 1);
      const p = contact.clone().lerp(v3(contact.x + Math.sin(plan.dir) * dist, BALL_R, contact.z + Math.cos(plan.dir) * dist), easeOut(k));
      p.y = BALL_R + Math.max(0, 0.3 - k) * (plan.type === "cut" ? 0.4 : 1.6);
      if (k < 1) this.showBall(p, after * 30);
      const rope = v3(Math.sin(plan.dir) * (BOUNDARY - 2.5), 0, contact.z + Math.cos(plan.dir) * (BOUNDARY - 2.5));
      const { f, reached } = chase(rope, IMPACT + 0.2, IMPACT + T - 0.1);
      if (reached) {
        // A despairing dive at the rope.
        const dv = clamp((after - T + 0.4) / 0.35, 0, 1);
        f.pelvis.rotation.x = 1.2 * dv;
        f.pelvis.position.y = lerp(f.pelvis.position.y, 0.3, dv);
        f.armL.shoulder.rotation.set(-2.8 * dv, 0, -0.2);
        f.armR.shoulder.rotation.set(-2.8 * dv, 0, 0.2);
      }
      umpireSignal("four", T + 0.4);
      cam = watch(p, rope, 34);
      return { ...cam, roar: clamp(after / 1.2, 0, 1), shake: shakeAt(0.035) };
    }
    // 1, 2 or 3: placed into the gap, fielded, returned.
    const dist = lerp(18, 32, rnd()) + runs * 4;
    const T = 1.6;
    const end = v3(contact.x + Math.sin(plan.dir) * dist, BALL_R, contact.z + Math.cos(plan.dir) * dist);
    const k = clamp(after / T, 0, 1);
    const { f, reached } = chase(v3(end.x, 0, end.z), IMPACT + 0.25, IMPACT + T + 0.2);
    const ballAt = contact.clone().lerp(end, easeOut(k));
    ballAt.y = BALL_R + Math.max(0, 0.25 - k) * 1.2;
    const throwStart = IMPACT + T + 0.35 + runs * 0.75;
    if (!reached || s < throwStart) {
      if (k < 1 || !reached) this.showBall(ballAt, after * 25);
      else this.showBall(handWorld(f, "R"), 0);
      if (reached && s < throwStart) {
        f.pelvis.position.y = PELVIS_Y - 0.35;
        f.spine.rotation.x = 0.9;
      }
    } else {
      throwIn(f, f.root.position.clone(), v3(0, 0.8, runs % 2 ? STUMPS_NEAR : STUMPS_FAR), throwStart, 0.7);
    }
    runBetween(runs, 0.3);
    if (s < 2.6) cam = watch(this.ball.position, end, 34);
    return { ...(cam ?? {}), roar: 0.1, shake: shakeAt(0.02) };
  }
}

/** Runs off the bat: a no-ball's "nb+4" scores 4 off the bat; byes, leg byes and wides none. */
const batRunsOf = (o) => (o.kind === "extra" ? Number(/^nb\+(\d)$/.exec(o.label)?.[1] ?? 0) : o.kind === "wide" ? 0 : o.runs);

function mixKeys(a, b, t) {
  const g = a.g.map((v, i) => lerp(v, b.g[i], t));
  const d = a.d.map((v, i) => lerp(v, b.d[i], t));
  // A swing travels on an arc: lift the hands a little through the middle.
  g[2] += Math.sin(Math.PI * clamp(t, 0, 1)) * 0.08;
  return { g, d };
}

function shade(hex) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(0.55);
  return `#${c.getHexString()}`;
}
