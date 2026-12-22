import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import operatorUrl from './assets/operator.glb?url';
import dawnUrl from './assets/dawn.exr?url';
import { clamp, damp, lerp, smooth, roadSdf, FRONT_Z } from './layout.js';
import { U } from './materials.js';
import { slide, floorAt, raycast, addBox } from './physics.js';
import { Atmosphere } from './atmosphere.js';
import { buildRoad } from './road.js';
import { buildGate, std } from './gate.js';
import { buildCampus } from './campus.js';
import { buildTrees } from './trees.js';
import { Character, rot } from './character.js';
import { buildGun } from './weapons.js';
import { Bike } from './bike.js';
import { Drones } from './drones.js';
import { FX } from './fx.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Batch } from './batch.js';

const $ = (i) => document.getElementById(i), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const AX = V(1), AY = V(0, 1), AZ = V(0, 0, 1), q0 = new THREE.Quaternion();
const mobile = matchMedia('(pointer:coarse)').matches, params = new URLSearchParams(location.search);
const wrap = (a) => ((((a + Math.PI) % 6.283185) + 6.283185) % 6.283185) - Math.PI;

const canvas = $('view'), renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(65, 1, 0.06, 1200);
const atmo = new Atmosphere(renderer, scene), snd = new Sound(), inp = new Input(canvas), hud = new Hud();
if (mobile) atmo.sun.shadow.mapSize.set(1024, 1024);

buildRoad(scene, atmo.lamps);
const gate = buildGate(scene, atmo.lamps), campus = buildCampus(scene, atmo.lamps), trees = buildTrees(scene, mobile ? 0.6 : 1), fx = new FX(scene), drones = new Drones(scene);
const START = { x: -0.6, z: 192, yaw: 0 };
const bike = new Bike(scene, 1.5, 188.5, Math.PI);

const targets = [];
{
  const B = new Batch(), steel = std('#b9b4a8', 0.45, 0.4), frame = std('#2c2f30', 0.6, 0.5), red = std('#a8231c', 0.5);
  for (const [x, z] of [[3.8, 160], [-3.6, 138], [3.9, 112], [3.7, 92], [-3.4, 62]]) {
    for (const s of [-1, 1]) { B.rod(frame, [x + s * 0.34, 0, z], [x + s * 0.34, 1.75, z], 0.022); B.rod(frame, [x + s * 0.34, 0.03, z - 0.35], [x + s * 0.34, 0.03, z + 0.35], 0.022); } B.rod(frame, [x - 0.34, 1.73, z], [x + 0.34, 1.73, z], 0.022); B.build(scene);
    const g = new THREE.Group(); B.cyl(steel, 0.2, 0.2, 0.014, 0, -0.4, 0, Math.PI / 2, 0, 0, 32); B.cyl(red, 0.07, 0.07, 0.016, 0, -0.4, 0.001, Math.PI / 2, 0, 0, 24); for (const s of [-1, 1]) B.rod(frame, [s * 0.1, 0, 0], [s * 0.1, -0.25, 0], 0.005); B.build(g); g.position.set(x, 1.72, z); scene.add(g); targets.push({ g, p: V(x, 1.32, z), a: 0, v: 0 });
  }
}
const crates = [];
{
  const B = new Batch(), od = std('#46503a', 0.7), tan = std('#c9bd8a', 0.7), met = std('#23261f', 0.5, 0.5);
  for (const [x, z] of [[4.1, 128], [-3.9, 52], [3.2, -8], [-24, -45], [52, -88], [-45, -118], [-90, -86.8], [9.5, -158]]) {
    const g = new THREE.Group(); B.box(od, 0.8, 0.34, 0.44, 0, 0.18, 0); B.box(od, 0.84, 0.06, 0.48, 0, 0.38, 0); for (const s of [-1, 1]) { B.box(met, 0.04, 0.42, 0.5, s * 0.28, 0.21, 0); B.box(met, 0.03, 0.05, 0.16, s * 0.42, 0.26, 0); } B.box(tan, 0.3, 0.1, 0.004, 0, 0.2, 0.223); B.build(g);
    g.position.set(x, 0, z); g.rotation.y = x * 7; scene.add(g); addBox(x, 0, z, 0.7, 0.4, 0.7, 'metal'); crates.push({ x, z, g, used: false });
  }
}

const P = { p: V(START.x, 0, START.z), v: V(), yaw: START.yaw, body: START.yaw, pitch: -0.03, stance: 0, cr: 0, pr: 0, mv: 0, run: 0, phase: 0, aim: 0, ads: false, adsT: 0, air: 0, ground: true, land: 0, lean: 0, hp: 100, dead: false, kits: 2, fpp: false, heal: 0, ride: false, sprint: 0, mx: 0, mz: 1, stepK: 0, lookIdle: 0, hurt: 0, hold: 0, dieT: 0 };
const W = { list: [buildGun('ar'), buildGun('dmr')], i: 0, cool: 0, rel: 0, swap: 0, auto: true, kick: 0, rx: 0, ry: 0, shots: 0, flash: 0, bolt: 0, hot: 0, dry: 0 };
const gun = () => W.list[W.i];
const muzzleLight = { p: [0, 0, 0], I: 0, c: [1, 0.72, 0.4], d: [0, -1, 0], w: -2 }, torch = { p: [0, 0, 0], I: 0, c: [1, 0.98, 0.92], d: [0, 0, 1], w: 0.8, on: false };
atmo.dyn = [muzzleLight, bike.light, torch];
let hero, time = 0, playing = false, todMode = 0, kills = 0, bullets = [], won = false, started = false;

const camDir = V(), camR = V(), pivot = V();
const panOf = (p) => { const d = p.clone().sub(cam.position).normalize(); return clamp(d.dot(camR), -0.9, 0.9); };
const amb = () => clamp(0.16 + atmo.tod * 0.6, 0.16, 1);

function damage(k, from) {
  if (P.dead || !playing) return;
  P.hp -= k; P.hurt = Math.min(1, P.hurt + 0.4); P.pitch += (Math.random() - 0.4) * 0.012; snd.hit('lowpass', 500, 0.12, 0.5, { f2: 120 });
  if (from) { const d = from.clone().sub(P.p); hud.hurt(Math.atan2(d.dot(camR), -(d.x * Math.sin(P.yaw) + d.z * Math.cos(P.yaw)))); }
  if (P.hp <= 0) { P.hp = 0; P.dead = true; P.dieT = 0; P.ads = false; if (P.ride) leaveBike(); }
}
const ctx = {
  smoke: (p) => fx.spawn(p, V((Math.random() - 0.5) * 0.4, 0.8, (Math.random() - 0.5) * 0.4), { life: 1.8, s: 0.16, gs: 0.7, c: [0.05, 0.05, 0.055].map((c) => c * (0.6 + amb())), a: 0.5, dr: 0.6 }),
  crash: (p) => { fx.burst(p, V(0, 1), 26, 4.5, { life: 0.6, s: 0.025, c: [8, 4, 1.4], g: 9, dr: 0.8 }); const d = p.distanceTo(cam.position); snd.impact('metal', d, panOf(p)); snd.hit('lowpass', 900, 0.4, Math.min(0.5, 8 / d), { f2: 90, pan: panOf(p), rev: 0.6 }); },
  shoot: (o, d, dist) => { bullets.push({ p: o.clone(), dir: d.clone(), vel: 420, trav: 0, max: 130, foe: true, tracer: true, w: 1.7, len: 5, col: new THREE.Color(9, 1.6, 0.6), from: o.clone(), dmg: 8 }); fx.burst(o, d, 2, 1, { life: 0.07, s: 0.14, c: [8, 4, 1.5] }); snd.far(Math.max(6, dist), panOf(o)); },
};

function fire() {
  const g = gun(), s = g.spec;
  if (W.cool > 1e-4 || W.rel > 0 || W.swap > 0 || P.ride || P.dead || P.heal > 0) return;
  if (g.ammo <= 0) { if (!W.dry) { snd.click(1800, 0.25); W.dry = 0.4; startReload(); } return; }
  g.ammo--; W.cool += 60 / s.rpm; W.hold = 1.3; W.shots++; W.flash = 0.045; W.bolt = 1; W.kick = 1;
  const steady = (P.pr > 0.5 ? 0.5 : P.cr > 0.5 ? 0.72 : 1) * (P.adsT > 0.6 ? 0.85 : 1.15);
  const base = (P.adsT > 0.6 ? 0.0004 : P.aim > 0.5 && inp.aim ? s.spread : s.spread * 2.3) * (1 + P.v.length() * 0.28) * steady + (P.ground ? 0 : 0.03) + W.hot * 0.0016;
  const h = raycast(cam.position, camDir, 420), foe = drones.hitTest(cam.position, camDir, h.t), D = Math.max(8, foe ? foe.t : h.t), pt = cam.position.clone().addScaledVector(camDir, D);
  hero.group.updateMatrixWorld(true);
  const mz = V(0, 0.034, s.muzzle).applyMatrix4(g.g.matrixWorld), from = P.adsT > 0.6 ? cam.position.clone().addScaledVector(camDir, 0.6).add(V(0, -0.05, 0)) : mz.clone(), dir = pt.sub(from).normalize();
  dir.y += (9.81 * Math.min(D, 100)) / (2 * s.v0 * s.v0); const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * base, up = V().crossVectors(camR, camDir); dir.addScaledVector(camR, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
  const o = cam.position.clone(), chest = P.p.clone().add(V(0, eyeH(), 0)), clip = raycast(chest, from.clone().sub(chest).normalize(), chest.distanceTo(from)); if (clip.mat) from.copy(P.adsT > 0.6 ? o : chest);
  bullets.push({ p: from, dir, v: dir.clone().multiplyScalar(s.v0), trav: 0, max: 900, dmg: s.dmg, drag: s.drag, tracer: W.shots % 3 === 0 || s.scope, w: 1, len: 14, col: new THREE.Color(5, 3.6, 1.8), from: from.clone() });
  const k = steady * (1 + Math.min(W.hot, 10) * 0.05); W.ry += s.recoil[0] * k * (0.85 + Math.random() * 0.3); W.rx += s.recoil[1] * k * (Math.sin(W.shots * 0.9) * 0.8 + (Math.random() - 0.5)); W.hot = Math.min(12, W.hot + 1);
  muzzleLight.p = mz.toArray(); fx.burst(mz, camDir, 2, 0.8, { life: 0.5, s: 0.05, gs: 0.4, c: [0.3, 0.3, 0.32].map((c) => c * amb()), a: 0.22, dr: 4 });
  const ej = V(-0.03, 0.045, 0.05).applyMatrix4(g.g.matrixWorld); fx.shell(ej, camR.clone().multiplyScalar(2.2 + Math.random()).add(V(0, 1.6 + Math.random(), 0)).add(P.v));
  snd.shot(g.kind); drones.noise(P.p, 70);
}
function startReload() { const g = gun(); if (W.rel || g.ammo >= g.spec.mag || g.reserve <= 0 || P.ride || W.swap) return; W.rel = 0.0001; W.relS = [0, 0, 0]; }
function leaveBike() { P.ride = false; bike.on = false; const s = Math.cos(bike.yaw), c = -Math.sin(bike.yaw); P.p.set(bike.p.x + s * 0.85, bike.p.y, bike.p.z + c * 0.85); slide(P.p, 0.32); P.v.set(Math.sin(bike.yaw) * bike.v * 0.3, 0, Math.cos(bike.yaw) * bike.v * 0.3); P.body = P.yaw; }

function interact() {
  if (P.ride) return { t: Math.abs(bike.v) < 4 ? 'Get off' : '', f: leaveBike };
  if (Math.hypot(P.p.x - bike.p.x, P.p.z - bike.p.z) < 1.9) return { t: 'Ride motorcycle', f: () => { P.ride = bike.on = true; P.ads = false; P.stance = 0; W.rel = 0; P.heal = 0; snd.hit('lowpass', 400, 0.5, 0.4); P.yaw = bike.yaw + Math.PI; P.pitch = -0.1; } };
  for (const c of crates) if (!c.used && Math.hypot(P.p.x - c.x, P.p.z - c.z) < 1.8) return { t: 'Take supplies', f: () => { c.used = true; W.list[0].reserve += 90; W.list[1].reserve += 20; P.kits++; c.g.children.forEach((m) => (m.scale.y = 0.96)); snd.click(900, 0.4); snd.click(1500, 0.3, 0.15); hud.feed('Supplies taken'); } };
  if (Math.abs(P.p.z) < 3.2 && Math.abs(P.p.x) < 7) return { t: gate.state.open ? 'Close gate' : 'Open gate', f: () => { gate.toggle(); snd.tone(240, 150, 1.1, 0.07, { type: 'sawtooth', rev: 0.4 }); snd.impact('metal', 3, 0); } };
  return null;
}
const eyeH = () => lerp(lerp(1.64, 1.12, P.cr), 0.42, P.pr) - P.land * 0.12;

const LH = { p: [0.022, -0.068, 0.235], f: [-0.5, 0.3, 0.8], n: [-0.35, 1, -0.2], c: 1 }, MAG = { p: [0.03, -0.19, 0.06], f: [-0.35, 0.75, 0.45], n: [-0.8, 0.2, 0.1], c: 0.8 }, BELT = { p: [0.1, -0.42, -0.05], f: [-0.2, -0.6, 0.6], n: [-0.8, 0, 0.2], c: 0.7 }, BOLT = { p: [0.02, 0.0, -0.13], f: [-0.5, 0.35, 0.8], n: [-0.7, -0.1, 0.3], c: 0.8 };
const mixH = (a, b, t) => { t = smooth(0, 1, t); return { p: a.p.map((v, i) => lerp(v, b.p[i], t)), f: a.f.map((v, i) => lerp(v, b.f[i], t)), n: a.n.map((v, i) => lerp(v, b.n[i], t)), c: lerp(a.c, b.c, t) }; };
function reloadHand(k) { const seg = [[0.12, LH, MAG], [0.18, MAG, MAG], [0.36, MAG, BELT], [0.44, BELT, BELT], [0.62, BELT, MAG], [0.7, MAG, MAG], [0.82, MAG, BOLT], [0.89, BOLT, BOLT], [1, BOLT, LH]]; let a = 0; for (const [b, x, y] of seg) { if (k <= b) return mixH(x, y, (k - a) / (b - a)); a = b; } return LH; }

function gunPose(rig) {
  const sh = rig.P.upperarm01_R, g = gun(), dy = wrap(P.yaw - P.body), aimQ = rot(AY, dy).multiply(rot(AX, -(P.pitch + W.ry * 0.3) - W.kick * 0.012)), T = (q, x, y, z) => V(x, y, z).applyQuaternion(q);
  const pr = P.pr, up = Math.max(P.aim, pr), sw = Math.sin(P.phase * 6.283) * P.mv, bobY = Math.cos(P.phase * 12.566) * 0.008 * P.mv;
  const pA = sh.clone().add(T(aimQ, 0.045, lerp(-0.005, 0.07, pr), 0.315 - W.kick * 0.022)); pA.y += Math.sin(time * 1.6) * 0.002;
  const qR = rot(AY, 0.62).multiply(rot(AX, 0.5 + P.pitch * -0.25)).multiply(rot(AZ, -0.12)), pR = sh.clone().add(V(0.1, -0.2 + bobY, 0.24));
  const qS = rot(AY, 0.95 + sw * 0.07).multiply(rot(AX, -0.42 + sw * 0.05)).multiply(rot(AZ, -0.35)), pS = sh.clone().add(V(0.09 + sw * 0.015, -0.27 + bobY * 2, 0.21));
  const p = pR.lerp(pS, P.sprint).lerp(pA, up), q = qR.slerp(qS, P.sprint).slerp(aimQ, up);
  if (P.adsT > 0.01) { const c = hero.inner.worldToLocal(cam.position.clone()), t = smooth(0.35, 1, P.adsT), s = g.spec; p.lerp(c.add(T(aimQ, bobY * 0.35, -s.sight + bobY * 0.4, s.eye - 0.03 - W.kick * 0.014)), t); }
  const r = W.rel ? smooth(0, 0.12, W.rel) * smooth(1, 0.9, W.rel) : 0; if (r) { q.multiply(rot(AZ, 0.32 * r)).multiply(rot(AX, -0.16 * r)); p.add(V(0.02 * r, -0.05 * r, -0.03 * r)); }
  const d = W.swap ? Math.sin(Math.PI * clamp(W.swap)) : 0, hl = P.heal ? 1 : 0; if (d || hl) { const k = Math.max(d, hl); q.multiply(rot(AX, 0.8 * k)); p.y -= 0.22 * k; p.z -= 0.05 * k; }
  if (P.dead) { q.multiply(rot(AX, 0.9)); p.y -= 0.2; }
  return { p, q };
}

function updatePlayer(dt) {
  const g = gun(), sens = (P.adsT > 0.5 ? cam.fov / 65 : inp.aim ? 0.75 : 1) * 0.0021, free = inp.has('AltLeft', 'AltRight');
  if (!P.dead) { P.yaw -= inp.dx * sens; P.pitch = clamp(P.pitch - inp.dy * sens, P.pr > 0.5 ? -0.5 : -1.25, 1.25); P.lookIdle = Math.abs(inp.dx) + Math.abs(inp.dy) > 1 ? 0 : P.lookIdle + dt; }
  const K = !P.dead, ix = K ? clamp((inp.has('KeyD', 'ArrowRight') ? 1 : 0) - (inp.has('KeyA', 'ArrowLeft') ? 1 : 0) + inp.mx, -1, 1) : 0, iz = K ? clamp((inp.has('KeyW', 'ArrowUp') ? 1 : 0) - (inp.has('KeyS', 'ArrowDown') ? 1 : 0) - inp.my, -1, 1) : 0;
  if (K) {
    if (inp.take('KeyF')) { const a = interact(); if (a?.t) a.f(); } if (inp.take('KeyV')) P.fpp = !P.fpp; if (inp.take('KeyL')) { torch.on = !torch.on; snd.click(2600, 0.12); }
    if (inp.take('KeyT')) { todMode = (todMode + 1) % 4; hud.feed(['Time follows you', 'Night', 'Dawn', 'Day'][todMode]); }
  }
  if (P.ride) {
    const bump = bike.update(dt, { thr: Math.max(0, iz), brake: Math.max(0, -iz), steer: -ix, hand: inp.has('Space') });
    if (bump > 5) { damage(bump * 3.2); snd.impact('metal', 1, 0); fx.burst(V(bike.p.x, 0.6, bike.p.z), V(0, 1), 16, 4, { life: 0.4, s: 0.02, c: [7, 4, 1.5], g: 9 }); }
    if (Math.abs(bike.slip) > 0.05 && Math.random() < 0.6) fx.spawn(V(bike.p.x - Math.sin(bike.yaw) * 0.7, 0.1, bike.p.z - Math.cos(bike.yaw) * 0.7), V(0, 0.4), { life: 1, s: 0.2, gs: 0.8, c: [0.4, 0.4, 0.42].map((c) => c * amb()), a: 0.25 });
    bike.ground = roadSdf(bike.p.x, bike.p.z); if (P.lookIdle > 0.9 && Math.abs(bike.v) > 1.5) { P.yaw += wrap(bike.yaw + Math.PI - P.yaw) * (1 - Math.exp(-3.2 * dt)); P.pitch = damp(P.pitch, -0.1, 2, dt); }
    P.p.copy(bike.p); P.body = bike.yaw + Math.PI; P.v.set(Math.sin(bike.yaw) * bike.v, 0, Math.cos(bike.yaw) * bike.v); P.cr = P.pr = P.aim = P.adsT = P.mv = 0; P.ads = false; P.lean = 0; return;
  }
  bike.on = false; bike.update(dt, {});
  if (K) {
    if (inp.take('KeyC')) P.stance = P.stance === 1 ? 0 : 1; if (inp.take('KeyZ')) P.stance = P.stance === 2 ? 0 : 2;
    if (inp.take('Space')) { if (P.stance) P.stance = 0; else if (P.ground && P.cr < 0.4) { P.v.y = 4.3; P.ground = false; } }
    if (inp.take('Ads')) P.ads = !P.ads; if (inp.take('KeyR')) startReload(); if (inp.take('KeyB') && g.spec.auto) { W.auto = !W.auto; snd.click(3000, 0.15); }
    const nx = inp.take('Next') || inp.take('Prev'), one = inp.take('Digit1') && W.i !== 0, two = inp.take('Digit2') && W.i !== 1; if ((nx || one || two) && !W.swap) { W.swap = 0.001; W.rel = 0; P.ads = false; W.to = 1 - W.i; snd.click(700, 0.2); }
    if (inp.take('KeyH') && P.kits > 0 && P.hp < 100 && !P.heal) { P.heal = 0.001; W.rel = 0; P.ads = false; hud.feed('Applying first aid'); }
  }
  const want = Math.hypot(ix, iz) > 0.12, sprintKey = (inp.has('ShiftLeft', 'ShiftRight') || inp.far) && iz > 0.5 && !inp.fire && !inp.aim && P.stance === 0 && !W.rel && !P.heal; if (sprintKey) P.ads = false;
  P.cr = damp(P.cr, P.stance === 1 ? 1 : 0, 9, dt); P.pr = damp(P.pr, P.stance === 2 ? 1 : 0, 5.5, dt); W.hold = Math.max(0, (W.hold || 0) - dt);
  P.sprint = damp(P.sprint, sprintKey && want ? 1 : 0, 8, dt); P.aim = damp(P.aim, K && (inp.aim || P.ads || W.hold > 0 || inp.fire || W.rel) ? 1 : 0, 13, dt); P.adsT = clamp(P.adsT + (P.ads && !W.rel ? dt : -dt) / 0.2);
  P.lean = damp(P.lean, K && P.pr < 0.5 ? (inp.has('KeyE') ? 1 : 0) - (inp.has('KeyQ') ? 1 : 0) : 0, 9, dt);
  const sp = (P.pr > 0.4 ? 0.75 : P.cr > 0.4 ? 2.1 : sprintKey ? 6.3 : P.aim > 0.5 || P.heal ? 2.3 : 4.2) * (iz < -0.1 ? 0.75 : 1), l = Math.max(1, Math.hypot(ix, iz)), s = Math.sin(P.yaw), c = Math.cos(P.yaw), tx = ((ix * c - iz * s) / l) * sp, tz = ((-ix * s - iz * c) / l) * sp, k = P.ground ? (want ? 9 : 11) : 1.5;
  P.v.x = damp(P.v.x, tx, k, dt); P.v.z = damp(P.v.z, tz, k, dt); P.p.x += P.v.x * dt; P.p.z += P.v.z * dt; slide(P.p, 0.3, lerp(1.75, 0.6, P.pr));
  const f = floorAt(P.p.x, P.p.z, P.p.y); P.v.y -= 11.5 * dt; P.p.y += P.v.y * dt; if (P.p.y <= f) { if (!P.ground) { P.land = clamp(-P.v.y / 7); snd.step(true); if (P.v.y < -9) damage((-P.v.y - 9) * 9); } P.p.y = P.v.y < -0.5 || f - P.p.y > 0.25 ? f : damp(P.p.y, f, 20, dt); if (f - P.p.y > 0.02 && P.v.y > -1) P.p.y = damp(P.p.y, f, 18, dt); P.v.y = 0; P.ground = true; } else if (P.p.y > f + 0.08) P.ground = P.p.y < f + 0.3 && P.v.y < 0.1 && ((P.p.y = f), true); P.air = damp(P.air, P.ground ? 0 : 1, 10, dt); P.land = damp(P.land, 0, 7, dt);
  const v = Math.hypot(P.v.x, P.v.z), bs = Math.sin(P.body), bc = Math.cos(P.body); P.mv = damp(P.mv, clamp(v / 1.1), 12, dt); P.run = damp(P.run, smooth(2.2, 5.2, v), 8, dt); if (v > 0.3) { P.mx = damp(P.mx, (P.v.x * bc - P.v.z * bs) / v, 12, dt); P.mz = damp(P.mz, -(P.v.x * bs + P.v.z * bc) / v, 12, dt); }
  P.stride = clamp((0.85 + v * 0.42) * lerp(1, 0.75, P.cr) * (P.pr > 0.5 ? 0.6 : 1), 0.5, 3.4); P.phase = (P.phase + (v * dt) / P.stride) % 1; const hs = Math.floor(P.phase * 2); if (hs !== P.stepK && v > 0.8 && P.ground) { P.stepK = hs; snd.step(v > 3.4, P.cr > 0.5 || roadSdf(P.p.x, P.p.z) > 0.2); }
  const dy = wrap(P.yaw - P.body); if (!free && !P.dead) { if (P.aim > 0.3 || want || P.pr > 0.3) P.body += dy * (1 - Math.exp(-16 * dt)); else if (Math.abs(dy) > 0.85) P.turn = true; if (P.turn) { P.body += dy * (1 - Math.exp(-6 * dt)); P.mv = Math.max(P.mv, 0.35 * clamp(Math.abs(dy))); P.phase = (P.phase + dt * 1.1) % 1; if (Math.abs(dy) < 0.05) P.turn = false; } }

  W.cool = Math.max(-dt, W.cool - dt); W.dry = Math.max(0, W.dry - dt); W.hot = Math.max(0, W.hot - dt * 7); W.kick = damp(W.kick, 0, 16, dt); W.bolt = damp(W.bolt, 0, 28, dt);
  if (K && (W.auto && g.spec.auto ? inp.fire : inp.hit.has('Fire'))) fire();
  const ap = Math.min(1, 26 * dt), dY = W.ry * ap, dX = W.rx * ap; P.pitch = Math.min(1.25, P.pitch + dY); P.yaw += dX; W.ry -= dY; W.rx -= dX; W.back = (W.back || 0) + dY * 0.45; if (!inp.fire && W.back > 0) { const b = W.back * Math.min(1, 7 * dt); W.back -= b; P.pitch -= b; }
  if (W.rel) {
    const o = W.rel; W.rel += dt / g.spec.reload; const at = (t, fn) => o < t && W.rel >= t && fn(); at(0.17, () => snd.click(1500, 0.35)); at(0.63, () => { snd.click(1100, 0.45); snd.click(2100, 0.25, 0.05); }); at(0.68, () => { const n = Math.min(g.spec.mag - g.ammo, g.reserve); g.ammo += n; g.reserve -= n; }); at(0.86, () => { snd.click(2600, 0.4); snd.click(1700, 0.4, 0.09); W.bolt = 1; });
    if (W.rel >= 1) W.rel = 0;
  }
  if (W.swap) { const o = W.swap; W.swap += dt / 0.65; if (o < 0.5 && W.swap >= 0.5) { W.i = W.to; W.auto = gun().spec.auto; } if (W.swap >= 1) W.swap = 0; }
  if (P.heal) { P.heal += dt / 3.5; if (inp.fire || (v > 3 && P.heal > 0.05)) { P.heal = 0; hud.feed('First aid cancelled'); } else if (P.heal >= 1) { P.heal = 0; P.kits--; P.hp = Math.min(100, P.hp + 65); } }
}

function updateCamera(dt) {
  camDir.set(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch)); camR.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  const first = P.fpp && !P.dead ? 1 : 0; P.fT = damp(P.fT || 0, first, 14, dt); const f = Math.max(P.fT > 0.98 ? 1 : P.fT < 0.02 ? 0 : P.fT, smooth(0, 0.75, P.adsT)); P.f = f;
  if (P.ride) {
    const fast = clamp(Math.abs(bike.v) / 28); pivot.set(P.p.x, P.p.y + 1.35, P.p.z); const eye = V(-Math.sin(bike.lean) * 0 , 1.52, 0.04).applyMatrix4(bike.body.matrixWorld), d = lerp(3.5, 4.6, fast), t = pivot.clone().addScaledVector(camDir, -d).add(V(0, 0.35, 0)), dir = t.clone().sub(pivot), L = dir.length(); dir.divideScalar(L); const h = raycast(pivot, dir, L + 0.2); t.copy(pivot).addScaledVector(dir, Math.min(L, h.t - 0.2)); t.y = Math.max(t.y, 0.3);
    cam.position.copy(t).lerp(eye, P.fT); cam.up.set(0, 1, 0); cam.lookAt(cam.position.clone().add(camDir)); cam.rotateZ(bike.lean * lerp(0.12, 0.6, P.fT)); if (fast > 0.3) cam.position.y += Math.sin(time * 61) * 0.004 * fast; cam.fov = damp(cam.fov, lerp(65, 82, fast), 4, dt);
  } else {
    pivot.copy(P.p); pivot.y += eyeH(); const bob = Math.cos(P.phase * 12.566) * P.mv * lerp(0.012, 0.03, P.run) * (1 - P.adsT * 0.75);
    const eye = pivot.clone().addScaledVector(camR, P.lean * 0.34); eye.y += bob - Math.abs(P.lean) * 0.08; eye.x -= Math.sin(P.yaw) * lerp(0.13, 0.5, P.pr); eye.z -= Math.cos(P.yaw) * lerp(0.13, 0.5, P.pr);
    const back = lerp(lerp(2.35, 1.3, inp.aim && !P.ads ? P.aim : 0), 3.6, P.dead ? 1 : 0), side = lerp(0.5, 0.55, P.aim) + P.lean * 0.42, tgt = pivot.clone().addScaledVector(camR, side).addScaledVector(camDir, -back); tgt.y += 0.06 + P.pr * 0.25 + (P.dead ? 1 : 0);
    const dir = tgt.sub(pivot), L = dir.length(); dir.divideScalar(L); const h = raycast(pivot, dir, L + 0.22), dist = Math.max(0.25, Math.min(L, h.t - 0.2)); P.cd = dist < (P.cd ?? L) ? dist : damp(P.cd ?? L, dist, 8, dt); const t = pivot.clone().addScaledVector(dir, P.cd); t.y = Math.max(t.y, 0.18);
    cam.position.copy(t).lerp(eye, f); cam.up.set(0, 1, 0); cam.lookAt(cam.position.clone().add(camDir)); cam.rotateZ(-P.lean * 0.09 * (0.4 + f));
    const fv = P.ads && !W.rel ? lerp(65, gun().spec.ads, smooth(0.2, 1, P.adsT)) : inp.aim ? 48 : lerp(65, 72, P.sprint); cam.fov = damp(cam.fov, fv, 16, dt);
  }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}

function updateHero(dt) {
  if (!hero) return; const g = gun(), fpp = P.f > 0.55;
  hero.helmet.visible = hero.hair.visible = !fpp; hero.pack.visible = !fpp;
  if (P.ride) { bike.body.matrixWorld.decompose(hero.group.position, hero.group.quaternion, V()); } else { hero.group.position.copy(P.p); hero.group.rotation.set(0, P.body + Math.PI, 0); if (P.dead) { P.dieT = Math.min(1, P.dieT + dt * 1.7); const k = P.dieT * P.dieT; hero.group.rotation.x = -1.45 * k; hero.group.position.y += 0.12 * k; } }
  hero.group.updateMatrixWorld(true);
  hero.pose({ t: time, crouch: P.dead ? 0.35 : P.cr, prone: P.pr, moving: P.mv, run: P.run, phase: P.phase, stride: P.stride || 1, aim: P.aim, pitch: P.pitch, lean: P.lean, air: P.air, land: P.land, mx: P.mx, mz: P.mz, look: clamp(wrap(P.yaw - P.body), -1.25, 1.25), lookP: P.pitch, fpp, ride: P.ride ? bike.rig : null, gun: gunPose, left: W.rel ? reloadHand(W.rel) : null });
  W.list.forEach((w, i) => { const on = i === W.i && !P.ride, show = !(w.spec.scope && P.adsT > 0.85); w.g.visible = on ? show : true; if (on) { if (w.g.parent !== hero.inner) hero.inner.add(w.g); w.g.position.copy(hero.gunP); w.g.quaternion.copy(hero.gunQ); } else if (w.g.parent !== hero.pack) { hero.pack.add(w.g); } if (!on) { w.g.position.copy(hero.R.spine02).add(V(i ? -0.1 : 0.1, -0.2, -0.4)); w.g.rotation.set(-1.45, 0, i ? 0.35 : -0.35); } });
  const r = W.rel; g.mag.position.set(0, -0.026, 0.083); g.mag.visible = true; if (r > 0.18 && r < 0.62) { if (r < 0.4) { const k = smooth(0.18, 0.36, r); g.mag.position.lerp(V(0.08, -0.34, -0.02), k); g.mag.visible = r < 0.36; } else { g.mag.position.lerp(V(0.08, -0.34, -0.02), 1 - smooth(0.44, 0.62, r)); g.mag.visible = r > 0.43; } } g.bolt.position.z = -0.07 * W.bolt - (r > 0.8 && r < 0.88 ? 0.06 : 0);
  if (fx.flash.parent !== g.g) g.g.add(fx.flash); W.flash = Math.max(0, W.flash - dt); fx.flash.visible = W.flash > 0; fx.flash.position.set(0, 0.034, g.spec.muzzle + 0.02); if (fx.flash.visible) { fx.flash.rotation.z = Math.random() * 6; fx.flash.scale.setScalar((fpp ? 0.45 : 0.85) * (0.8 + Math.random() * 0.5)); } muzzleLight.I = W.flash > 0 ? 26 : 0;
  hero.group.updateMatrixWorld(true); torch.I = torch.on && !P.ride && !P.dead ? 260 : 0; if (torch.I) { torch.p = V(0, 0.02, 0.5).applyMatrix4(g.g.matrixWorld).toArray(); const d = P.aim > 0.5 ? camDir : V(0, 0, 1).applyQuaternion(g.g.getWorldQuaternion(q0)); torch.d = d.toArray(); }
}

function updateBullets(dt) {
  bullets = bullets.filter((b) => {
    const prev = b.p.clone(); let L;
    if (b.foe) L = b.vel * dt; else { const sp = b.v.length(); b.v.multiplyScalar(1 - b.drag * sp * dt * 0.9); b.v.y -= 9.81 * dt; L = b.v.length() * dt; b.dir.copy(b.v).normalize(); }
    L = Math.min(L, b.max - b.trav + 0.01); const h = raycast(prev, b.dir, L), len = h.mat ? h.t : L;
    if (b.foe) { const c = P.p.clone(); c.y += eyeH() * 0.55; const o = c.sub(prev), t = clamp(o.dot(b.dir), 0, len), q = o.addScaledVector(b.dir, -t); if (!P.dead && Math.hypot(q.x, q.z) < 0.34 && Math.abs(q.y) < eyeH() * 0.55 + 0.1) { damage(b.dmg, b.from); return false; } }
    else {
      const d = drones.hitTest(prev, b.dir, len); let tg = null; for (const t of targets) { const s = (t.p.z - prev.z) / (b.dir.z || 1e-6); if (s > 0 && s < len && Math.hypot(prev.x + b.dir.x * s - t.p.x, prev.y + b.dir.y * s - t.p.y) < 0.2) tg = { t, s }; }
      if (d) { const at = prev.addScaledVector(b.dir, d.t), dist = b.trav + d.t, k = b.dmg * lerp(1, 0.6, smooth(60, 350, dist)); fx.burst(at, b.dir.clone().negate(), 14, 4, { life: 0.4, s: 0.022, c: [8, 5, 2], g: 9 }); snd.impact('metal', dist, panOf(at)); const dead = drones.damage(d.d, k, b.dir); hud.mark(dead); if (dead) { kills++; hud.feed(`Drone destroyed at ${Math.round(dist)} m`); if (!drones.alive) end(true); } return false; }
      if (tg) { const at = prev.addScaledVector(b.dir, tg.s); tg.t.v += 9; fx.burst(at, b.dir.clone().negate(), 10, 3, { life: 0.3, s: 0.018, c: [8, 5, 2], g: 9 }); snd.impact('target', b.trav + tg.s, panOf(at)); hud.mark(false); return false; }
    }
    b.p.addScaledVector(b.dir, len); b.trav += len; if (h.mat) { fx.impact(b.p, h, amb()); snd.impact(h.mat, b.p.distanceTo(cam.position), panOf(b.p)); return false; } return b.trav < b.max;
  });
  for (const t of targets) { t.v += (-t.a * 60 - t.v * 1.6) * dt; t.a += t.v * dt; t.g.rotation.x = t.a; }
}

function end(w) { won = w; setTimeout(() => { playing = false; document.exitPointerLock?.(); menu(w ? 'Campus clear' : 'You were taken down', w ? `All ${kills} drones destroyed. Keep riding around, or play again.` : `${kills} drones destroyed, ${drones.alive} still flying.`, w ? 'Play again' : 'Try again'); over = true; }, w ? 1800 : 1600); }
let over = false, ending = false;
function menu(h, m, b) { document.querySelector('h1').textContent = h; $('msg').textContent = m; $('go').textContent = b; $('menu').hidden = false; $('hud').hidden = true; inp.on = false; inp.k.clear(); inp.fire = inp.aim = false; $('go').focus(); }
function reset() { P.p.set(START.x, 0, START.z); P.v.set(0, 0, 0); Object.assign(P, { yaw: 0, body: 0, pitch: -0.03, hp: 100, dead: false, kits: 2, stance: 0, heal: 0, ride: false, ads: false, hurt: 0, dieT: 0 }); W.rel = W.swap = 0; W.list.forEach((g) => { g.ammo = g.spec.mag; g.reserve = g.spec.reserve; }); crates.forEach((c) => (c.used = false)); drones.reset(); kills = 0; bullets = []; bike.p.set(1.5, 0, 188.5); bike.yaw = Math.PI; bike.v = 0; bike.on = false; if (gate.state.open) gate.toggle(); over = ending = won = false; }
function play() { if (over) reset(); started = playing = inp.on = true; $('menu').hidden = true; $('hud').hidden = false; snd.start(); if (mobile && !inp.touch) { $('touch').hidden = false; document.body.classList.add('t'); inp.bindTouch(document); } inp.lock(); canvas.focus(); }
$('go').onclick = play;
inp.onlock = (l) => { if (!l && playing && !over && !P.dead && !won) { playing = false; menu('Paused', 'Click resume to carry on where you left off.', 'Resume'); } };

function step(dt) {
  time += dt; U.uTime.value = time;
  if (playing) updatePlayer(dt);
  updateCamera(dt); if (playing || !started || P.dead) updateHero(dt);
  if (playing) {
    drones.update(dt, time, { p: P.p.clone().add(V(0, eyeH() * 0.75, 0)), v: P.v, speed: P.v.length(), dead: P.dead, crouch: P.cr > 0.5, prone: P.pr > 0.5, light: torch.I > 0 || P.ride }, ctx); updateBullets(dt); if (P.dead && !ending) { ending = true; end(false); }
    const near = drones.list.reduce((a, d) => (!d.dead && d.p.distanceTo(cam.position) < a[0] ? [d.p.distanceTo(cam.position), d.p] : a), [60, null]); snd.ambient(1 - clamp(atmo.tod * 1.4), near[1] ? 0.5 * (1 - near[0] / 60) ** 2 : 0, near[1] ? panOf(near[1]) : 0);
  }
  snd.engine(P.ride && playing, bike.rpm, bike.thr, P.ride ? Math.abs(bike.v) : 0, P.ride ? Math.min(0.2, Math.abs(bike.slip) * 0.8) : 0);
  P.hurt = damp(P.hurt, P.hp < 30 && !P.dead ? 0.25 : P.dead ? 0.5 : 0, 2, dt); atmo.fogU.uHurt.value = P.hurt;
  gate.update(dt); fx.update(dt, bullets); campus.update(time, clamp(1 - atmo.tod));
  const auto = smooth(-3, -40, P.p.z), t = todMode ? todMode - 1 : auto; atmo.setTime(todMode ? lerp(atmo.tod, t, 1 - Math.exp(-2 * dt)) : auto); atmo.update(dt, cam, P.p); campus.tufts.visible = cam.position.z < 20; trees.update(cam.position, atmo.tod < 0.4 ? 190 : 420);
  if (playing && !$('hud').hidden) drawHud();
  inp.end();
}
let hudT = 0;
function drawHud() {
  const g = gun(), v = Math.hypot(P.v.x, P.v.z), first = P.adsT > 0.85; hud.set('mag', g.ammo); hud.set('res', g.reserve); hud.cls('ammo', 'low', g.ammo <= g.spec.mag * 0.2); hud.set('wname', g.spec.name); hud.set('mode', W.auto && g.spec.auto ? 'Auto' : 'Single'); hud.set('stance', P.stance ? ['', 'Crouched', 'Prone'][P.stance] : 'Standing'); hud.set('kits', P.heal ? `Healing ${Math.round(P.heal * 100)}%` : `First aid: ${P.kits}`); hud.set('count', drones.alive); $('hp').firstChild.style.width = `${P.hp}%`; hud.cls('hp', 'low', P.hp < 35);
  hud.cls('cross', 'off', first || P.ride || P.dead || W.rel > 0 || P.sprint > 0.5); $('cross').style.setProperty('--g', `${(inp.aim ? 5 : 9) + v * 1.7 + W.hot * 1.4}px`); hud.cls('dot', 'on', first && !g.spec.scope); hud.cls('scope', 'on', first && !!g.spec.scope);
  const a = P.dead ? null : interact(); hud.set('prompt', a?.t ? (inp.touch ? a.t : `F   ${a.t}`) : ''); $('speed').hidden = !P.ride; if (P.ride) { hud.set('kmh', Math.round(bike.top)); hud.set('gear', bike.v < -0.1 ? 'R' : bike.gear); }
  if ((hudT = (hudT + 1) % 2) === 0) hud.update({ x: P.p.x, z: P.p.z, yaw: P.yaw, bike: bike.p, drones: drones.list, crates });
}

let pr = Math.min(devicePixelRatio, mobile ? 1.25 : 1.75), last = 0, slow = 0, n = 0;
if (params.has('pr')) pr = +params.get('pr');
const resize = () => { cam.aspect = innerWidth / innerHeight; atmo.resize(innerWidth, innerHeight, pr); fx.pm.uniforms.h.value = (innerHeight * pr) / 2; };
addEventListener('resize', resize); resize();
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (raw <= 0) return; const dt = Math.min(raw, 0.05); step(dt); atmo.render(cam);
  slow += Math.min(raw, 0.1); if (++n === 45) { const f = slow / n; slow = n = 0; if (!params.has('pr') && document.visibilityState === 'visible') { if (f > 0.024 && pr > 0.55) { pr = Math.max(0.55, pr * 0.85); resize(); } else if (f < 0.0125 && pr < Math.min(devicePixelRatio, 1.75)) { pr = Math.min(pr * 1.1, devicePixelRatio, 1.75); resize(); } } }
}

const buf = async (u) => (await fetch(u)).arrayBuffer();
(async () => {
  try {
    const [glb, exr] = await Promise.all([buf(operatorUrl), buf(dawnUrl)]), gl = await new GLTFLoader().parseAsync(glb, ''), e = new EXRLoader().parse(exr), tx = new THREE.DataTexture(e.data, e.width, e.height, e.format, e.type); tx.mapping = THREE.EquirectangularReflectionMapping; tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(tx).texture; tx.dispose();
    hero = new Character(gl); scene.add(hero.group); W.list.forEach((g) => hero.inner.add(g.g)); $('go').disabled = false; $('go').textContent = 'Start'; $('go').focus();
    window.game = { P, W, bike, gate, drones, cam, atmo, inp, step, play, hero, scene, renderer, get bullets() { return bullets; }, get kills() { return kills; }, set tod(v) { todMode = v; }, render: () => atmo.render(cam) };
    if (!params.has('manual')) requestAnimationFrame((t) => { last = t; loop(t); });
  } catch (err) { console.error(err); $('msg').textContent = 'The game could not load. Reload the page to try again.'; $('go').textContent = 'Not loaded'; }
})();
