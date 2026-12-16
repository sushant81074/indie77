import * as THREE from "three";

import { batTexture, padTexture, shirtTexture } from "./textures";

// ---------------------------------------------------------------------------
// Cricketers: proportioned models built from shaped parts, and the tools that
// pose them.
//
// - Joints are groups: pelvis > spine > neck / shoulders > elbows > hands, and
//   pelvis > hips > knees > ankles. The front of a player is local +z, the
//   player's left is local +x.
// - Feet and the batter's hands are placed by two-bone IK (`reach`), so a
//   planted foot stays exactly where it is while the body moves.
// - `gait` turns "distance travelled along a path" into footfalls: the stance
//   foot is fixed on the ground for its whole step and the stride lengthens with
//   speed, so nobody slides over the grass.
// ---------------------------------------------------------------------------

export const LEN = { upper: 0.29, fore: 0.27, thigh: 0.45, shin: 0.45, ankle: 0.085 };
export const PELVIS_Y = LEN.thigh + LEN.shin + LEN.ankle + 0.04; // standing tall

const UP = new THREE.Vector3(0, 1, 0);
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpQ2 = new THREE.Quaternion();
const vA = new THREE.Vector3();
const vB = new THREE.Vector3();
const vC = new THREE.Vector3();
const vD = new THREE.Vector3();
const vX = new THREE.Vector3();
const vY = new THREE.Vector3();
const vZ = new THREE.Vector3();

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ---- Parts -------------------------------------------------------------------------

const matCache = new Map();
function mat(key, make) {
  if (!matCache.has(key)) matCache.set(key, make());
  return matCache.get(key);
}
export const fabric = (color, roughness = 0.82) => mat(`f:${color}:${roughness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 }));
const plastic = (color) => mat(`p:${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.1 }));
const metal = (color) => mat(`m:${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.75 }));
export function disposeMaterials() {
  for (const m of matCache.values()) {
    m.map?.dispose();
    m.dispose();
  }
  matCache.clear();
}

/** A tapered limb hanging down from its joint. */
function taper(length, rTop, rBottom, material, segments = 10) {
  const g = new THREE.CylinderGeometry(rBottom, rTop, length, segments, 1);
  // CylinderGeometry's top radius is the first argument; flip so the joint end is thicker.
  g.rotateX(Math.PI);
  g.translate(0, -length / 2, 0);
  const capTop = new THREE.SphereGeometry(rTop, segments, 6);
  const m = new THREE.Mesh(g, material);
  m.add(new THREE.Mesh(capTop, material));
  return m;
}

function lathe(points, material, segments = 20) {
  return new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments), material);
}

/** A willow bat: rubber-gripped handle, a blade with shoulders, a rounded toe, and a spine down the back. Origin = top of the handle, blade along -y. */
export function makeBat(accent) {
  const bat = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.016, 0.3, 10), fabric("#1d2330", 0.9));
  handle.position.y = -0.15;
  bat.add(handle);
  const shape = new THREE.Shape();
  const w = 0.054;
  shape.moveTo(-0.012, 0);
  shape.quadraticCurveTo(-w, -0.012, -w, -0.06);
  shape.lineTo(-w, -0.53);
  shape.quadraticCurveTo(-w, -0.56, -w + 0.02, -0.56);
  shape.lineTo(w - 0.02, -0.56);
  shape.quadraticCurveTo(w, -0.56, w, -0.53);
  shape.lineTo(w, -0.06);
  shape.quadraticCurveTo(w, -0.012, 0.012, 0);
  shape.closePath();
  const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 6 });
  blade.translate(0, -0.29, -0.013);
  // UVs from the face outline: map the willow texture across the blade.
  const pos = blade.attributes.position;
  const uv = blade.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w) / (2 * w), 1 + (pos.getY(i) + 0.29) / 0.56);
  const face = mat(`bat:${accent}`, () => new THREE.MeshStandardMaterial({ map: batTexture(accent), roughness: 0.6 }));
  bat.add(new THREE.Mesh(blade, face));
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, 0.42, 10, 1, false, 0, Math.PI), face);
  spine.rotation.y = Math.PI / 2;
  spine.position.set(0, -0.62, -0.012);
  spine.scale.set(1, 1, 0.7);
  bat.add(spine);
  return bat;
}

/**
 * A cricketer. kit = { shirt, trousers, skin, trim?, number?, helmet?, cap?, pads?, gloves?, keeperGloves?, bat? (accent colour), hair? }.
 */
export function makePlayer(kit) {
  const root = new THREE.Group();
  const pelvis = new THREE.Group();
  pelvis.position.y = PELVIS_Y;
  root.add(pelvis);

  const shirtMat = mat(`shirt:${kit.shirt}:${kit.number}:${kit.trim}`, () => new THREE.MeshStandardMaterial({ map: shirtTexture(kit.shirt, kit.number, kit.trim ?? "#ffffff"), roughness: 0.85 }));
  const trousers = fabric(kit.trousers, 0.85);
  const skin = mat(`skin:${kit.skin}`, () => new THREE.MeshStandardMaterial({ color: kit.skin, roughness: 0.62 }));

  // Hips and seat.
  const hips = lathe(
    [
      [0.0, -0.1],
      [0.13, -0.09],
      [0.165, -0.02],
      [0.16, 0.06],
      [0.0, 0.06],
    ],
    trousers,
    16,
  );
  hips.scale.z = 0.78;
  pelvis.add(hips);

  const spine = new THREE.Group();
  spine.position.y = 0.05;
  pelvis.add(spine);
  const torso = lathe(
    [
      [0.0, 0.0],
      [0.155, 0.0],
      [0.162, 0.1],
      [0.178, 0.22],
      [0.198, 0.34],
      [0.205, 0.43],
      [0.192, 0.5],
      [0.15, 0.555],
      [0.065, 0.585],
      [0.0, 0.59],
    ],
    shirtMat,
    22,
  );
  torso.scale.z = 0.66;
  spine.add(torso);

  const neck = new THREE.Group();
  neck.position.y = 0.58;
  spine.add(neck);
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.1, 10), skin);
  neckMesh.position.y = 0.03;
  neck.add(neckMesh);
  const head = new THREE.Group();
  head.position.y = 0.17;
  neck.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), skin);
  skull.scale.set(0.93, 1.12, 1.02);
  head.add(skull);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.04, 6), skin);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.005, 0.1);
  head.add(nose);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), skin);
    ear.scale.set(0.5, 1, 0.8);
    ear.position.set(0.094 * s, 0, 0);
    head.add(ear);
  }
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.104, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), fabric(kit.hair ?? "#1b1410", 0.95));
  hair.scale.set(0.95, 1.1, 1.04);
  hair.position.y = 0.012;
  head.add(hair);
  if (kit.helmet) {
    const shell = plastic(kit.helmet);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.125, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), shell);
    dome.scale.set(0.95, 1.05, 1.08);
    dome.position.y = 0.012;
    head.add(dome);
    const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.012, 20, 1, false, -Math.PI * 0.32, Math.PI * 0.64), shell);
    peak.position.set(0, 0.03, 0.02);
    peak.rotation.x = 0.18;
    head.add(peak);
    const grilleMat = metal("#c8ced8");
    for (const [y, r] of [
      [-0.02, 0.12],
      [-0.062, 0.115],
    ]) {
      const bar = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0055, 5, 18, Math.PI * 0.8), grilleMat);
      bar.rotation.set(Math.PI / 2, 0, Math.PI * 0.1);
      bar.position.set(0, y, 0.012);
      head.add(bar);
    }
    for (const x of [-0.03, 0.03]) {
      const v = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.07, 5), grilleMat);
      v.position.set(x, -0.045, 0.125);
      head.add(v);
    }
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.06, 14, 1, true, Math.PI * 0.65, Math.PI * 0.7), shell);
    guard.position.set(0, -0.06, -0.02);
    head.add(guard);
  } else if (kit.cap) {
    const capMat = fabric(kit.cap, 0.7);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.108, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat);
    crown.scale.set(0.96, 0.9, 1.04);
    crown.position.y = 0.02;
    head.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.008, 18, 1, false, -Math.PI * 0.28, Math.PI * 0.56), capMat);
    brim.position.set(0, 0.025, 0.05);
    brim.rotation.x = 0.12;
    head.add(brim);
  }

  const gloveMat = kit.keeperGloves ? plastic(kit.keeperGloves) : kit.gloves ? fabric(kit.gloves, 0.7) : skin;
  const arm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.215 * side, 0.5, 0);
    spine.add(shoulder);
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 8), shirtMat);
    shoulder.add(deltoid);
    const sleeve = taper(0.16, 0.066, 0.058, shirtMat);
    shoulder.add(sleeve);
    shoulder.add(taper(LEN.upper, 0.05, 0.042, skin));
    const elbow = new THREE.Group();
    elbow.position.y = -LEN.upper;
    shoulder.add(elbow);
    elbow.add(taper(LEN.fore, 0.043, 0.033, skin));
    const hand = new THREE.Group();
    hand.position.y = -LEN.fore;
    elbow.add(hand);
    const big = kit.keeperGloves ? 1.5 : kit.gloves ? 1.15 : 1;
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.03 * big, 0.05 * big, 4, 8), gloveMat);
    palm.position.y = -0.045 * big;
    palm.scale.set(1, 1, 0.75);
    hand.add(palm);
    return { shoulder, elbow, hand };
  };

  const padMat = kit.pads ? mat("pads", () => new THREE.MeshStandardMaterial({ map: padTexture(), roughness: 0.7 })) : null;
  const shoeMat = fabric("#f4f5f7", 0.55);
  const soleMat = fabric("#222833", 0.9);
  const leg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(0.095 * side, -0.04, 0);
    pelvis.add(hip);
    hip.add(taper(LEN.thigh, 0.082, 0.06, trousers));
    const knee = new THREE.Group();
    knee.position.y = -LEN.thigh;
    hip.add(knee);
    knee.add(taper(LEN.shin, 0.06, 0.042, trousers));
    if (padMat) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.6, 0.09, 1, 1, 1), padMat);
      pad.position.set(0, -0.25, 0.055);
      knee.add(pad);
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.17, 12), padMat);
      roll.rotation.z = Math.PI / 2;
      roll.position.set(0, 0.06, 0.07);
      knee.add(roll);
    }
    const ankle = new THREE.Group();
    ankle.position.y = -LEN.shin;
    knee.add(ankle);
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.17, 4, 8), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.scale.set(1.05, 1, 0.75);
    shoe.position.set(0, -0.05, 0.05);
    ankle.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.016, 0.27), soleMat);
    sole.position.set(0, -0.082, 0.05);
    ankle.add(sole);
    return { hip, knee, ankle };
  };

  const rig = { root, pelvis, spine, neck, head, armL: arm(1), armR: arm(-1), legL: leg(1), legR: leg(-1), bat: null, kit };
  if (kit.bat) {
    rig.bat = makeBat(kit.bat);
    root.add(rig.bat); // posed in world terms; hands are fixed to it by IK
  }
  root.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  return rig;
}

// ---- Posing ------------------------------------------------------------------------

/** Puts every joint back to standing, arms down. */
export function resetPose(p) {
  p.root.rotation.set(0, 0, 0);
  p.pelvis.position.set(0, PELVIS_Y, 0);
  p.pelvis.rotation.set(0, 0, 0);
  p.spine.rotation.set(0, 0, 0);
  p.neck.rotation.set(0, 0, 0);
  for (const a of [p.armL, p.armR]) {
    a.shoulder.quaternion.identity();
    a.elbow.quaternion.identity();
    a.hand.quaternion.identity();
  }
  for (const l of [p.legL, p.legR]) {
    l.hip.quaternion.identity();
    l.knee.quaternion.identity();
    l.ankle.quaternion.identity();
  }
  p.armL.shoulder.rotation.set(0.05, 0, -0.12);
  p.armR.shoulder.rotation.set(0.05, 0, 0.12);
  p.armL.elbow.rotation.x = -0.25;
  p.armR.elbow.rotation.x = -0.25;
}

/**
 * Two-bone IK: turns `upper` and bends `lower` so the end of `lower` reaches `target` (world),
 * the middle joint pointing toward `pole` (world). bend = +1 when the lower bone folds to
 * local +z (elbows), -1 to local -z (knees).
 */
export function reach(upper, lower, a, b, target, pole, bend) {
  const parent = upper.parent;
  parent.updateWorldMatrix(true, false);
  tmpM.copy(parent.matrixWorld).invert();
  const t = vA.copy(target).applyMatrix4(tmpM).sub(upper.position);
  const p = vB.copy(pole).applyMatrix4(tmpM).sub(upper.position);
  const L = clamp(t.length(), 1e-4, (a + b) * 0.9995);
  const d = t.normalize();
  const cosA = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1);
  const cosB = clamp((a * a + b * b - L * L) / (2 * a * b), -1, 1);
  const sinA = Math.sqrt(1 - cosA * cosA);
  const n = p.addScaledVector(d, -p.dot(d));
  if (n.lengthSq() < 1e-8) n.set(0, 0, 1).addScaledVector(d, -d.z);
  n.normalize();
  const u = vC.copy(d).multiplyScalar(cosA).addScaledVector(n, sinA); // upper bone direction
  const w = vD.copy(d).addScaledVector(u, -d.dot(u));
  if (w.lengthSq() < 1e-8) w.copy(n).negate();
  w.normalize();
  vY.copy(u).negate();
  vZ.copy(w).multiplyScalar(bend);
  vX.crossVectors(vY, vZ).normalize();
  tmpM.makeBasis(vX, vY, vZ);
  upper.quaternion.setFromRotationMatrix(tmpM);
  lower.quaternion.setFromAxisAngle(vX.set(1, 0, 0), -bend * (Math.PI - Math.acos(cosB)));
}

/** World quaternion of a yaw (rotation about up). */
const yawQ = (yaw, out = tmpQ2) => out.setFromAxisAngle(UP, yaw);

/** Plants a foot: IK the leg to `at` (world, ankle height added), knee forward, sole flat at `yaw` (+ toe `pitch`). */
export function footTo(p, side, at, yaw, pitch = 0) {
  const leg = side === "L" ? p.legL : p.legR;
  const target = vA.set(at.x, at.y + LEN.ankle, at.z);
  // Knee pole: well in front of the knee along the foot's direction.
  const fwd = vB.set(Math.sin(yaw), 0, Math.cos(yaw));
  leg.hip.updateWorldMatrix(true, false);
  const hipW = new THREE.Vector3().setFromMatrixPosition(leg.hip.matrixWorld);
  const pole = hipW.clone().add(fwd.multiplyScalar(2)).add(vC.set(0, -0.4, 0));
  reach(leg.hip, leg.knee, LEN.thigh, LEN.shin, target.clone(), pole, -1);
  // Keep the shoe flat on the ground whatever the leg does.
  leg.knee.updateWorldMatrix(true, false);
  leg.knee.getWorldQuaternion(tmpQ).invert();
  const want = yawQ(yaw).clone().multiply(new THREE.Quaternion().setFromAxisAngle(vD.set(1, 0, 0), pitch));
  leg.ankle.quaternion.copy(tmpQ).multiply(want);
}

/** Puts a hand at `at` (world) with the elbow toward `pole` (world). */
export function handTo(p, side, at, pole) {
  const arm = side === "L" ? p.armL : p.armR;
  reach(arm.shoulder, arm.elbow, LEN.upper, LEN.fore, at, pole, 1);
}

export const handWorld = (p, side, out = new THREE.Vector3()) => {
  const arm = side === "L" ? p.armL : p.armR;
  arm.hand.updateWorldMatrix(true, false);
  return out.setFromMatrixPosition(arm.hand.matrixWorld);
};

/** Turns the head toward a world point (within a natural range). */
export function lookAt(p, target) {
  p.neck.updateWorldMatrix(true, false);
  const local = p.neck.parent.worldToLocal(vA.copy(target));
  const yaw = Math.atan2(local.x, local.z);
  const pitch = -Math.atan2(local.y - p.neck.position.y - 0.17, Math.hypot(local.x, local.z));
  p.neck.rotation.set(clamp(pitch, -0.6, 0.7), clamp(yaw, -1.35, 1.35), 0);
}

/**
 * A path on the ground from `a` to `b` (Vector3s), as a function of distance. Beyond the end it
 * stays at `b`, so feet that are still stepping finish at the end.
 */
export function line(a, b) {
  const len = a.distanceTo(b);
  const heading = Math.atan2(b.x - a.x, b.z - a.z);
  return { len, heading, at: (s, out = new THREE.Vector3()) => out.lerpVectors(a, b, len ? clamp(s / len, 0, 1) : 0), headingAt: () => heading };
}

/**
 * Footfalls along `path` at distance `s` with the runner going `speed` m/s: places both feet
 * (stance foot fixed for its whole step, swing foot lifted), bobs the pelvis, leans, and
 * swings the arms against the legs. `still` (0..1) settles into standing.
 */
export function gait(p, path, s, speed) {
  const stride = clamp(0.62 + speed * 0.19, 0.62, 2.1); // one step
  const k = Math.floor(s / stride);
  const u = s / stride - k;
  const stanceL = k % 2 === 0;
  const body = path.at(Math.min(s, path.len));
  const heading = path.headingAt(Math.min(s, path.len));
  p.root.position.copy(body);
  p.root.rotation.y = heading;
  const run = clamp((speed - 2) / 4, 0, 1); // 0 walking .. 1 sprinting
  const side = (foot) => (foot === "L" ? 1 : -1) * 0.1;
  const place = (foot, dist, lift) => {
    const at = path.at(dist, new THREE.Vector3());
    const h = path.headingAt(dist);
    at.x += Math.cos(h) * side(foot);
    at.z -= Math.sin(h) * side(foot);
    at.y = lift;
    return { at, h };
  };
  const stanceFoot = stanceL ? "L" : "R";
  const swingFoot = stanceL ? "R" : "L";
  const st = place(stanceFoot, (k + 0.5) * stride, 0);
  const lift = Math.sin(Math.PI * u) * (0.07 + run * 0.18);
  const from = place(swingFoot, (k - 0.5) * stride, 0);
  const to = place(swingFoot, (k + 1.5) * stride, 0);
  const e = u * u * (3 - 2 * u);
  const sw = { at: from.at.clone().lerp(to.at, e), h: to.h };
  sw.at.y = lift;
  const moving = s < path.len + stride * 1.6;
  // Pelvis: lowest at mid-stance, up in the flight; lean into the run.
  const bob = moving ? -Math.sin(Math.PI * u) * (0.025 + run * 0.035) + run * 0.02 : 0;
  p.pelvis.position.y = PELVIS_Y - 0.03 - run * 0.05 + bob;
  p.pelvis.rotation.x = moving ? 0.06 + run * 0.16 : 0;
  p.pelvis.rotation.y = moving ? (stanceL ? 1 : -1) * Math.sin(Math.PI * u) * 0.12 * (0.4 + run) : 0;
  p.spine.rotation.x = moving ? 0.05 + run * 0.12 : 0.02;
  p.spine.rotation.y = -p.pelvis.rotation.y * 1.6;
  footTo(p, stanceFoot, st.at, st.h);
  footTo(p, swingFoot, sw.at, sw.h, moving ? -0.35 * Math.sin(Math.PI * u) : 0);
  // Arms swing against the legs.
  const f = (2 * u - 1) * (stanceL ? 1 : -1);
  const amp = moving ? 0.35 + run * 0.65 : 0;
  p.armL.shoulder.rotation.set(-amp * f, 0, -0.12);
  p.armR.shoulder.rotation.set(amp * f, 0, 0.12);
  p.armL.elbow.rotation.x = moving ? -0.5 - run * 0.9 : -0.25;
  p.armR.elbow.rotation.x = moving ? -0.5 - run * 0.9 : -0.25;
  return { heading, stride, moving };
}

/** Distance covered after `t` s, starting at v0 and accelerating at `acc` up to `vmax`. */
export function travelled(t, v0, acc, vmax) {
  if (t <= 0) return 0;
  const tAcc = Math.max(0, (vmax - v0) / acc);
  if (t <= tAcc) return v0 * t + 0.5 * acc * t * t;
  return v0 * tAcc + 0.5 * acc * tAcc * tAcc + vmax * (t - tAcc);
}
export const speedAt = (t, v0, acc, vmax) => (t <= 0 ? v0 : Math.min(vmax, v0 + acc * t));

/** Stands a player with both feet planted either side of where it stands, knees soft. */
export function stand(p, spread = 0.13, crouch = 0) {
  p.root.updateWorldMatrix(true, false);
  const yaw = p.root.rotation.y;
  const c = p.root.position;
  const lx = Math.cos(yaw) * spread;
  const lz = -Math.sin(yaw) * spread;
  p.pelvis.position.y = PELVIS_Y - 0.025 - crouch;
  footTo(p, "L", vA.set(c.x + lx, 0, c.z + lz).clone(), yaw + 0.12);
  footTo(p, "R", vA.set(c.x - lx, 0, c.z - lz).clone(), yaw - 0.12);
}
