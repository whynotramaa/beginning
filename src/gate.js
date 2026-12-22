import * as THREE from 'three';
import { pbr, lit, plasterTex, concreteTex, metalTex, textTexture } from './materials.js';
import { Batch } from './batch.js';
import { addBox } from './physics.js';
import { damp } from './layout.js';

export const std = (color, roughness = 0.8, metalness = 0, extra = {}) => lit(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));
export const glassMat = (color = '#0c1216', glow = 0) => lit(new THREE.MeshStandardMaterial({ color, roughness: 0.08, metalness: 0.1, emissive: '#ffd9a0', emissiveIntensity: glow }));

export function emblem(B, matGear, matFace, matLeaf, x, y, z, s, textMat) {
  const T = 22, sh = new THREE.Shape();
  for (let i = 0; i < T; i++) for (const [u, r] of [[0, 0.72], [0.22, 0.72], [0.3, 0.84], [0.68, 0.84], [0.76, 0.72]]) {
    const a = ((i + u) / T) * Math.PI * 2;
    sh[i || u ? 'lineTo' : 'moveTo'](Math.cos(a) * r * s, Math.sin(a) * r * s);
  }
  sh.holes.push(new THREE.Path().absarc(0, 0, 0.56 * s, 0, 6.2832, true));
  B.add(matGear, new THREE.ExtrudeGeometry(sh, { depth: 0.2 * s, bevelEnabled: true, bevelSize: 0.015 * s, bevelThickness: 0.015 * s, bevelSegments: 1 }), x, y, z - 0.1 * s);
  B.add(matFace, new THREE.CylinderGeometry(0.56 * s, 0.56 * s, 0.08 * s, 40), x, y, z, Math.PI / 2);
  for (const zz of [0.06, -0.06]) {
    const Z = z + zz * s, bar = (a, b, w) => B.beam(matGear, [x + a[0] * s, y + a[1] * s, Z], [x + b[0] * s, y + b[1] * s, Z], w * s, 0.03 * s);
    bar([-0.2, -0.42], [-0.05, 0.4], 0.05); bar([0.2, -0.42], [0.05, 0.4], 0.05); bar([-0.05, 0.4], [0.05, 0.4], 0.05);
    bar([-0.17, -0.2], [0.17, -0.2], 0.04); bar([-0.13, 0.05], [0.13, 0.05], 0.04); bar([-0.17, -0.2], [0.13, 0.05], 0.03); bar([0.17, -0.2], [-0.13, 0.05], 0.03);
    bar([-0.5, -0.12], [-0.2, 0.2], 0.03); bar([0.5, -0.12], [0.2, 0.2], 0.03); bar([-0.46, 0.18], [-0.1, 0.02], 0.03); bar([0.46, 0.18], [0.1, 0.02], 0.03); bar([-0.42, -0.42], [0.42, -0.42], 0.05);
  }
  const lf = new THREE.SphereGeometry(1, 8, 5).scale(0.045 * s, 0.13 * s, 0.03 * s);
  for (const sd of [-1, 1]) for (let i = 0; i < 9; i++) {
    const a = -1.35 + i * 0.19, R = 1.0 * s, px = Math.cos(a) * R * sd, py = Math.sin(a) * R;
    for (const o of [-0.45, 0.45]) B.add(matLeaf, lf, x + px + Math.cos(a) * o * 0.13 * s * sd, y + py + Math.sin(a) * o * 0.13 * s, z, 0, 0, sd * (a + o));
  }
  if (textMat) B.add(textMat, new THREE.BoxGeometry(1.0 * s, 0.34 * s, 0.14 * s), x, y - 1.13 * s, z, 0, 0, 0, false);
}

const GLYPH = {
  N: [[-0.42, 0], [-0.42, 0.06], [-0.32, 0.08], [-0.32, 0.92], [-0.42, 0.94], [-0.42, 1], [-0.17, 1], [0.25, 0.3], [0.25, 0.92], [0.13, 0.94], [0.13, 1], [0.44, 1], [0.44, 0.94], [0.34, 0.92], [0.34, 0], [0.24, 0], [-0.23, 0.78], [-0.23, 0.08], [-0.12, 0.06], [-0.12, 0]],
  I: [[-0.2, 0], [-0.2, 0.06], [-0.08, 0.08], [-0.08, 0.92], [-0.2, 0.94], [-0.2, 1], [0.2, 1], [0.2, 0.94], [0.08, 0.92], [0.08, 0.08], [0.2, 0.06], [0.2, 0]],
  T: [[-0.19, 0], [-0.19, 0.06], [-0.075, 0.08], [-0.075, 0.92], [-0.27, 0.92], [-0.35, 0.74], [-0.41, 0.74], [-0.39, 1], [0.39, 1], [0.41, 0.74], [0.35, 0.74], [0.27, 0.92], [0.075, 0.92], [0.075, 0.08], [0.19, 0.06], [0.19, 0]],
};
export function letter(ch, size, depth, mat) {
  const s = new THREE.Shape(GLYPH[ch].map(([x, y]) => new THREE.Vector2(x * size, y * size)));
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), mat);
}

export function buildGate(scene, lamps) {
  const cream = pbr(plasterTex, '#cdb988', { scale: 0.4 }), red = pbr(plasterTex, '#7d3a30', { scale: 0.4 }), sculpt = pbr(plasterTex, '#96413b', { scale: 0.6, roughness: 0.6 });
  const conc = pbr(concreteTex, '#a7a49b', { scale: 0.35 }), pink = pbr(concreteTex, '#b98d7f', { scale: 0.35 }), white = std('#c9c9c4', 0.6), iron = lit(new THREE.MeshStandardMaterial({ color: '#101113', roughness: 0.42, metalness: 0.6 })), gold = std('#d9a441', 0.4, 0.35);
  const dark = std('#4d4640', 0.6, 0.4), face = pbr(concreteTex, '#c7c5bd'), silver = std('#a6a59f', 0.5, 0.4), glass = glassMat('#141a1d');
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 4.7, 5) });
  const B = new Batch();
  const pts = [], pin = [];
  for (let i = 0; i <= 48; i++) { const x = -11.9 + (23.8 * i) / 48; pts.push([x, 9.95 - 0.0703 * x * x]); pin.push([x * 0.972, 9.2 - 0.0688 * x * x]); }
  const ribbon = (a, b) => { const s = new THREE.Shape(); a.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0], p[1])); [...b].reverse().forEach((p) => s.lineTo(p[0], p[1])); return s; };
  B.add(conc, new THREE.ExtrudeGeometry(ribbon(pts, pin.map(([x, y]) => [x, y + 0.03])), { depth: 1.1, bevelEnabled: false }), 0, 0, 0.6);
  B.add(pink, new THREE.ExtrudeGeometry(ribbon(pin.map(([x, y]) => [x, y + 0.04]), pin), { depth: 1.12, bevelEnabled: false }), 0, 0, 0.59);
  for (const s of [-1, 1]) for (let y = 0; y < 5; y++) addBox(s * (11.4 - y * 0.55), y, 1.15, 1.1, 1, 1.1);

  const W = 3.7, Dp = 3.4, H = 3.75;
  const wall = (w, h, d, x, y, z) => { B.box(cream, w, h, d, x, y, z); };
  wall(W, 1.35, Dp, 0, 0.68, -1.7); wall(W, 0.62, Dp, 0, 3.44, -1.7);
  for (const [x, z] of [[-W / 2 + 0.35, -0.15], [W / 2 - 0.35, -0.15], [-W / 2 + 0.35, -Dp + 0.15], [W / 2 - 0.35, -Dp + 0.15]]) wall(0.7, 1.9, 0.3, x, 2.25, z);
  for (const x of [-W / 2 + 0.12, W / 2 - 0.12]) for (const z of [-0.55, -Dp + 0.55]) wall(0.24, 1.9, 1.1, x, 2.25, z);
  B.box(red, W + 0.12, 0.26, Dp + 0.12, 0, 0.13, -1.7); B.box(red, W + 0.24, 0.36, Dp + 0.24, 0, 3.93, -1.7); B.box(red, W - 0.7, 0.07, 0.42, 0, 1.36, 0);
  B.box(std('#77736a', 0.9), W - 0.3, 0.05, Dp - 0.3, 0, 1.36, -1.7);
  for (const z of [-0.12, -Dp + 0.12]) { for (const x of [-1.14, -0.36, 0.36, 1.14]) B.box(white, 0.075, 1.84, 0.09, x, 2.26, z); for (const y of [1.4, 1.72, 3.1]) B.box(white, 2.3, 0.075, 0.09, 0, y, z); B.box(glass, 2.2, 1.8, 0.02, 0, 2.25, z - 0.05); }
  for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) { for (const z of [-1.1, -1.7, -2.3]) B.box(white, 0.09, 1.84, 0.07, x, 2.26, z); for (const y of [1.4, 3.1]) B.box(white, 0.09, 0.07, 1.3, x, y, -1.7); B.box(glass, 0.02, 1.8, 1.2, x * 0.97, 2.25, -1.7); }
  addBox(0, 0, -1.7, W + 0.1, H + 0.3, Dp + 0.1, 'stone');

  const Y = 4.1, zc = -0.9;
  for (const [a, b, w] of [[[-2.0, 2.58], [-0.2, 0.62], 0.42], [[2.0, 2.68], [-0.32, 0.5], 0.42], [[-1.3, 1.98], [0.95, 1.98], 0.34], [[-0.82, 1.5], [-0.3, 0], 0.42], [[0.86, 1.44], [0.3, 0], 0.42]]) B.beam(sculpt, [a[0], Y + a[1], zc], [b[0], Y + b[1], zc], w, 0.62);
  const plate = lit(new THREE.MeshStandardMaterial({ map: textTexture(512, 180, (g, w, h) => { g.fillStyle = '#aeb0ab'; g.fillRect(0, 0, w, h); g.fillStyle = '#26282a'; g.textAlign = 'center'; g.font = 'bold 44px Georgia'; g.fillText('NATIONAL INSTITUTE', w / 2, 58); g.fillText('OF TECHNOLOGY', w / 2, 108); g.fillText('ROURKELA', w / 2, 158); }), roughness: 0.6 }));
  emblem(B, dark, face, silver, 0, Y + 3.5, zc, 0.98, plate);

  for (const s of [-1, 1]) {
    const x = s * 6.75;
    B.box(cream, 1.1, 3.1, 1.1, x, 1.55, 0); B.box(red, 1.16, 0.24, 1.16, x, 0.12, 0); B.box(red, 1.3, 0.24, 1.3, x, 3.2, 0);
    B.box(iron, 0.34, 0.1, 0.34, x, 3.4, 0);
    B.add(glow, new THREE.CylinderGeometry(0.27, 0.19, 0.46, 4, 1), x, 3.68, 0, 0, Math.PI / 4);
    B.add(iron, new THREE.ConeGeometry(0.34, 0.18, 4), x, 4.0, 0, 0, Math.PI / 4);
    addBox(x, 0, 0, 1.1, 3.3, 1.1);
    lamps.push({ p: [x - s * 0.2, 3.75, 1.1], I: 30, c: [1, 1, 0.98], d: [0, 0, 1], w: -2 });
    const L = 186, x0 = s * 7.3;
    B.box(cream, L, 2.0, 0.28, x0 + (s * L) / 2, 1.0, 0); B.box(red, L, 0.16, 0.42, x0 + (s * L) / 2, 2.08, 0); B.box(red, L, 0.24, 0.34, x0 + (s * L) / 2, 0.12, 0);
    for (let k = 0; k < 40; k++) B.box(cream, 0.42, 2.3, 0.42, x0 + s * (4 + k * 4.5), 1.15, 0);
    addBox(x0 + (s * L) / 2, 0, 0, L, 2.2, 0.4);
  }
  const board = lit(new THREE.MeshStandardMaterial({ roughness: 0.5, map: textTexture(256, 512, (g, w, h) => { g.fillStyle = '#d6dadd'; g.fillRect(0, 0, w, h); g.fillStyle = '#1355a4'; g.fillRect(8, 60, w - 16, h - 68); g.fillStyle = '#123c70'; g.textAlign = 'center'; g.font = 'bold 34px Arial'; g.fillText('NIT ROURKELA', w / 2, 44); g.fillStyle = '#fff'; g.font = 'bold 30px Arial'; ['Main Building', 'Library', 'Departments', 'Hostels', 'Health Centre'].forEach((t, i) => g.fillText(t, w / 2, 140 + i * 74)); }) }));
  B.add(board, new THREE.BoxGeometry(1.5, 3.1, 0.08), -7.6, 2.55, -4.6, 0, 0.35, 0, false); B.rod(iron, [-8.3, 0, -4.4], [-8.3, 4.1, -4.4], 0.05); B.rod(iron, [-6.9, 0, -4.9], [-6.9, 4.1, -4.9], 0.05);
  B.build(scene);

  const ringG = new THREE.TorusGeometry(0.075, 0.011, 5, 14), spike = new THREE.ConeGeometry(0.032, 0.16, 4), knob = new THREE.SphereGeometry(0.03, 6, 5);
  const leafs = [];
  const top = (u) => 2.55 + 1.0 * Math.pow(Math.sin((u * Math.PI) / 2), 1.5);
  const LW = 2.14;
  const sign = lit(new THREE.MeshStandardMaterial({ roughness: 0.5, map: textTexture(384, 256, (g, w, h) => { g.fillStyle = '#e6e5df'; g.fillRect(0, 0, w, h); g.strokeStyle = '#555'; g.lineWidth = 5; g.strokeRect(6, 6, w - 12, h - 12); g.strokeStyle = '#c0211e'; g.lineWidth = 13; g.beginPath(); g.arc(84, 128, 50, 0, 7); g.moveTo(49, 93); g.lineTo(119, 163); g.stroke(); g.fillStyle = '#333'; g.fillRect(56, 118, 26, 20); g.beginPath(); g.moveTo(82, 118); g.lineTo(112, 102); g.lineTo(112, 154); g.lineTo(82, 138); g.fill(); g.fillStyle = '#b3201d'; g.font = 'bold 37px Arial'; ['NO HORN', 'SILENCE', 'ZONE'].forEach((t, i) => g.fillText(t, 158, 88 + i * 48)); }) }));
  for (const [cx, side] of [[-4.03, -1], [4.03, 1]]) for (const s of [-1, 1]) {
    const L = new Batch(), h0 = 0.12, X = (u) => -s * u * LW;
    for (const u of [0.015, 0.985]) L.box(iron, 0.075, top(u) - h0, 0.075, X(u), (top(u) + h0) / 2, 0);
    for (const y of [0.18, 0.62, 1.02, 1.22]) L.box(iron, LW, 0.045, 0.045, X(0.5), y, 0);
    const curve = []; for (let i = 0; i <= 14; i++) curve.push([X(i / 14), top(i / 14) - 0.1, 0]);
    L.tube(iron, curve, 0.026, 28, 6); L.tube(iron, curve.map(([a, b, c]) => [a, b - 0.34, c]), 0.02, 28, 6);
    for (let i = 1; i < 16; i++) {
      const u = i / 16, t = top(u);
      L.cyl(iron, 0.014, 0.014, t - h0 + 0.02, X(u), (t + h0) / 2, 0, 0, 0, 0, 6);
      if (i % 2 === 0) { L.add(gold, spike, X(u), t + 0.1, 0); L.add(gold, knob, X(u), t + 0.01, 0); }
      L.add(i % 2 ? iron : gold, ringG, X(u), t - 0.27, 0);
      if (i % 2) { L.add(iron, ringG, X(u), 1.12, 0); L.add(gold, knob, X(u), 0.8, 0); L.add(iron, ringG, X(u), 0.4, 0); L.add(iron, ringG, X(u) + 0.07, 0.3, 0); }
    }
    if (side < 0 && s > 0) L.add(sign, new THREE.BoxGeometry(0.8, 0.54, 0.02), X(0.72), 1.62, 0.05, 0, 0, 0, false);
    const g = L.build(null), piv = new THREE.Group();
    piv.add(g); piv.position.set(cx + s * LW, 0, 0.1); scene.add(piv);
    leafs.push({ piv, s });
  }
  const shut = [addBox(-4.03, 0, 0.1, LW * 2, 3, 0.14, 'metal'), addBox(4.03, 0, 0.1, LW * 2, 3, 0.14, 'metal')];
  const state = { open: false, a: 0, moving: false };
  return {
    state,
    toggle() { state.open = !state.open; shut.forEach((c) => (c.on = !state.open)); },
    update(dt) {
      const t = state.open ? 1 : 0;
      state.moving = Math.abs(state.a - t) > 0.004;
      if (state.moving) state.a = damp(state.a, t, 1.7, dt);
      for (const l of leafs) l.piv.rotation.y = -l.s * state.a * 1.62;
    },
  };
}
