import * as THREE from 'three';
import { GARDEN, FRONT_Z, BLOCKS, rng, gardenSdf } from './layout.js';
import { pbr, lit, plasterTex, concreteTex, brickTex, tileTex, lawnMaterial, leafTexture, textTexture } from './materials.js';
import { Batch } from './batch.js';
import { addBox, addPost } from './physics.js';
import { std, glassMat, emblem, letter } from './gate.js';

const F = 3.55;
export function buildCampus(scene, lamps) {
  const M = {
    orange: pbr(plasterTex, '#c49a5e', { scale: 0.3 }), red: pbr(plasterTex, '#a5583f', { scale: 0.3 }), cream: pbr(plasterTex, '#c9a872', { scale: 0.3 }), white: pbr(plasterTex, '#d2c3a6', { scale: 0.5 }),
    sill: pbr(plasterTex, '#ad7443', { scale: 0.4 }), frame: std('#4d2a20', 0.6), glass: glassMat('#10171b'), green: glassMat('#0f2b20'), warm: glassMat('#14100c', 0.5), brick: pbr(brickTex, '#a8746a', { scale: 0.62 }), conc: pbr(concreteTex, '#a39f94', { scale: 0.4 }),
    ac: std('#c6c7c2', 0.6), acd: std('#3b3d3d', 0.7), steel: std('#b8bcc0', 0.25, 0.9), dark: std('#1b1c1d', 0.8),
  };
  const r = rng(31), B = new Batch(), z0 = FRONT_Z;
  const win = (x, y, z, w, h, n = 1) => {
    const p = r(), g = p < 0.09 ? M.warm : p < 0.3 ? M.green : M.glass;
    B.box(g, w, h, 0.03, x, y, z + n * 0.04);
    for (const u of [-0.5, 0, 0.5]) B.box(M.frame, 0.07, h + 0.08, 0.09, x + u * w, y, z + n * 0.07);
    for (const u of [-0.5, 0.22, 0.5]) B.box(M.frame, w + 0.06, 0.065, 0.085, x, y + u * h, z + n * 0.07);
  };
  const ac = (x, y, z, n = 1) => { B.box(M.ac, 0.84, 0.58, 0.34, x, y, z + n * 0.2); B.cyl(M.acd, 0.22, 0.22, 0.02, x - 0.12, y, z + n * 0.375, Math.PI / 2, 0, 0, 18); };

  B.box(M.orange, 78, 14.4, 13.4, 7, 7.2, z0 - 6.7); B.box(M.white, 78.3, 0.22, 13.7, 7, 14.45, z0 - 6.7); B.box(M.orange, 78, 0.7, 0.2, 7, 14.8, z0 - 0.1); B.box(M.white, 78.2, 0.1, 0.34, 7, 15.2, z0 - 0.1);
  B.box(M.dark, 40, 0.5, 8, 7, 14.7, z0 - 7);
  addBox(7, 0, z0 - 6.7, 78, 15, 13.4);

  const lx0 = -31.8, lx1 = -3.1, bay = 1.79, nb = Math.round((lx1 - lx0) / bay);
  for (let f = 0; f < 4; f++) {
    const y = f * F + 0.35;
    B.box(M.white, lx1 - lx0, 0.12, 0.72, (lx0 + lx1) / 2, y + F - 0.1, z0 + 0.36);
    for (let i = 0; i <= nb; i++) if (f || i < nb - 4) B.box(M.white, 0.1, F, 0.7, lx0 + i * bay, y + F / 2 - 0.1, z0 + 0.35);
    for (let i = 0; i < nb; i++) {
      if (!f && i >= nb - 4) continue;
      const x = lx0 + (i + 0.5) * bay;
      win(x, y + 2.05, z0, 1.36, 1.85); B.box(M.sill, bay - 0.12, 0.95, 0.1, x, y + 0.55, z0 + 0.06); B.box(M.white, bay - 0.1, 0.05, 0.32, x, y + 1.08, z0 + 0.16);
      if (r() < 0.24) ac(x + (r() - 0.5) * 0.3, y + 0.62, z0 + 0.1);
    }
  }
  for (let f = 1; f < 4; f++) {
    const y = f * F + 0.35, a = 7.6, b = 45.4, n = Math.round((b - a) / 1.62), w = (b - a) / n;
    B.box(M.white, b - a + 0.2, 0.13, 0.95, (a + b) / 2, y + 3.12, z0 + 0.47); B.box(M.white, b - a + 0.2, 0.13, 0.95, (a + b) / 2, y + 0.92, z0 + 0.47);
    for (let i = 0; i <= n; i++) B.box(M.white, 0.13, 2.2, 0.9, a + i * w, y + 2.02, z0 + 0.45);
    for (let i = 0; i < n; i++) { win(a + (i + 0.5) * w, y + 2.02, z0, w - 0.34, 1.95); if (r() < 0.2) ac(a + (i + 0.5) * w, y + 1.22, z0 + 0.6); }
  }
  for (let i = 0, a = 9.6, n = 22, w = (45.4 - 9.6) / 22; i <= n; i++) { B.box(M.white, 0.12, 2.75, 0.55, a + i * w, 1.85, z0 + 0.27); if (i < n) win(a + (i + 0.5) * w, 1.9, z0, w - 0.36, 1.9); if (i < n) B.box(M.sill, w - 0.12, 0.7, 0.1, a + (i + 0.5) * w, 0.5, z0 + 0.06); }
  B.box(M.white, 36, 0.12, 0.62, 27.5, 3.25, z0 + 0.3);
  for (let f = 0; f < 4; f++) for (let i = 0; i < 40; i++) win(-30.5 + i * 1.92, f * F + 2.35, z0 - 13.4, 1.25, 1.7, -1);

  B.box(M.red, 5.6, 11.4, 0.7, 0, 9.35, z0 + 0.3);
  for (const x of [-2.86, 2.86]) B.box(M.red, 0.12, 11.5, 0.8, x, 9.4, z0 + 0.32);
  const silver = std('#d2d1cb', 0.4, 0.35), faceM = std('#c6bdb0', 0.6);
  const cap = lit(new THREE.MeshStandardMaterial({ roughness: 0.6, map: textTexture(512, 170, (g, w, h) => { g.fillStyle = '#d3cfc6'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a2a1e'; g.textAlign = 'center'; g.font = 'bold 92px Georgia'; g.fillText('ROURKELA', w / 2, 116); }) }));
  emblem(B, silver, faceM, silver, 0, 13.0, z0 + 0.74, 0.92, cap);
  [['N', 9.75], ['I', 7.95], ['T', 6.15]].forEach(([t, y]) => { const m = letter(t, 1.02, 0.14, silver); m.position.set(0, y, z0 + 0.66); m.castShadow = true; scene.add(m); });

  const can = new THREE.Shape(); [[-11.2, 0.95], [9.4, 0.95], [8.6, 0], [-9.8, 0]].forEach((p, i) => can[i ? 'lineTo' : 'moveTo'](...p));
  B.add(M.cream, new THREE.ExtrudeGeometry(can, { depth: 5.6, bevelEnabled: false }), 0, 3.95, z0);
  addBox(-1, 3.95, z0 + 2.8, 20, 0.95, 5.6);
  B.box(M.conc, 18, 0.45, 5.5, 0, 0.225, z0 + 2.75);
  for (let i = 0; i < 3; i++) B.box(M.conc, 6, 0.15 * (3 - i), 0.42, 0, 0.075 * (3 - i), z0 + 5.7 + i * 0.4);
  for (const [x, w] of [[-6.5, 5.0], [5.7, 3.5]]) { B.box(M.brick, w, 3.6, 3.1, x, 2.2, z0 + 1.55); addBox(x, 0, z0 + 1.55, w, 4, 3.1); }
  for (const x of [-3.75, -1.35, 1.2, 3.7]) { B.box(M.cream, 0.3, 3.5, 0.34, x, 2.2, z0 + 2.8); addBox(x, 0, z0 + 2.8, 0.3, 4, 0.34); }
  for (const x of [-2.55, -0.08, 2.45]) { B.box(M.warm, 2.2, 2.6, 0.03, x, 1.75, z0 + 0.72); B.box(M.glass, 2.2, 0.7, 0.03, x, 3.5, z0 + 0.72); for (const u of [-1.08, 0, 1.08]) B.box(M.dark, 0.09, 3.4, 0.12, x + u, 2.15, z0 + 0.76); B.box(M.dark, 2.2, 0.09, 0.12, x, 3.08, z0 + 0.76); B.rod(M.steel, [x - 0.12, 1.2, z0 + 0.9], [x - 0.12, 2.1, z0 + 0.9], 0.02); B.rod(M.steel, [x + 0.12, 1.2, z0 + 0.9], [x + 0.12, 2.1, z0 + 0.9], 0.02); }
  addBox(0, 0, z0 + 0.4, 7.6, 4, 0.9, 'glass');
  const tubeLight = new THREE.MeshBasicMaterial();
  B.box(tubeLight, 3.6, 0.04, 0.3, 0, 3.92, z0 + 3.6);
  lamps.push({ p: [0, 3.7, z0 + 3.6], I: 30, c: [1, 0.82, 0.58], d: [0, -1, 0], w: -0.3 });
  const plaque = lit(new THREE.MeshStandardMaterial({ roughness: 0.5, map: textTexture(1024, 300, (g, w, h) => { g.fillStyle = '#5b1f16'; g.fillRect(0, 0, w, h); g.fillStyle = '#ead9b8'; g.textAlign = 'center'; g.font = 'bold 62px Georgia'; g.fillText('NATIONAL INSTITUTE OF TECHNOLOGY', w / 2, 100, w - 60); g.font = 'bold 64px "Noto Sans Devanagari", "Nirmala UI", sans-serif'; g.fillText('राष्ट्रीय प्रौद्योगिकी संस्थान', w / 2, 186); g.font = '50px Georgia'; g.fillText('ROURKELA', w / 2, 262); }) }));
  B.add(plaque, new THREE.BoxGeometry(3.1, 0.92, 0.05), 5.7, 2.7, z0 + 3.13, 0, 0, 0, false);
  for (const s of [-1, 1]) for (const y of [0.95, 1.4]) { B.rod(M.steel, [s * 3.3, y, z0 + 5.4], [s * 9, y, z0 + 5.4], 0.025); B.rod(M.steel, [s * 9, y, z0 + 5.4], [s * 17, y - 0.42, z0 + 5.4], 0.025); }
  for (const s of [-1, 1]) for (let i = 0; i <= 9; i++) { const x = 3.3 + i * 1.52, d = Math.max(0, x - 9) / 8 * 0.42; B.rod(M.steel, [s * x, 0, z0 + 5.4], [s * x, 1.42 - d, z0 + 5.4], 0.025); }
  B.rod(M.steel, [-1.2, 14.8, z0 - 0.6], [-1.2, 19, z0 - 0.6], 0.045);

  for (const b of BLOCKS) {
    const h = b.f * F + 0.8, zf = b.z + b.d / 2;
    B.box(M.orange, b.w, h, b.d, b.x, h / 2, b.z); B.box(M.white, b.w + 0.7, 0.2, b.d + 0.7, b.x, h, b.z); B.box(M.red, 3.4, h + 0.9, 0.5, b.x, (h + 0.9) / 2, zf + 0.1); B.box(M.red, 3.4, h + 0.9, 0.5, b.x, (h + 0.9) / 2, b.z - b.d / 2 - 0.1);
    addBox(b.x, 0, b.z, b.w, h, b.d);
    for (const [zz, n] of [[zf, 1], [b.z - b.d / 2, -1]]) for (let f = 0; f < b.f; f++) {
      B.box(M.white, b.w, 0.1, 0.6, b.x, (f + 1) * F + 0.2, zz + n * 0.3);
      for (let i = 0; i < Math.floor(b.w / 2.4); i++) { const x = b.x - b.w / 2 + 1.4 + i * 2.4; if (Math.abs(x - b.x) > 2.5) win(x, f * F + 2.1, zz, 1.5, 1.7, n); }
    }
  }

  const car = (x, z, a, col) => {
    const C = new Batch(), paint = std(col, 0.22, 0.25), g = new THREE.Group(), gl = glassMat('#0a0f12'), tyre = std('#141414', 0.9), rim = std('#9a9da0', 0.3, 0.8);
    const prof = (pts, w) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map((p) => new THREE.Vector2(...p))); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 3 }).translate(0, 0, -w / 2); };
    C.add(paint, prof([[-2.05, 0.35], [-2.15, 0.62], [-2.05, 0.9], [-1.2, 1.0], [1.7, 1.02], [2.1, 0.92], [2.12, 0.5], [2.0, 0.32], [0, 0.28]], 1.56));
    C.add(gl, prof([[-1.35, 0.95], [-0.7, 1.42], [-0.2, 1.52], [1.0, 1.52], [1.65, 1.35], [1.95, 0.98]], 1.3)); C.box(paint, 1.5, 0.05, 1.3, 0.42, 1.585, 0);
    for (const wx of [-1.32, 1.32]) for (const wz of [-0.8, 0.8]) { C.cyl(tyre, 0.34, 0.34, 0.24, wx, 0.34, wz, Math.PI / 2, 0, 0, 22); C.cyl(rim, 0.2, 0.2, 0.26, wx, 0.34, wz, Math.PI / 2, 0, 0, 10); }
    for (const wz of [-0.6, 0.6]) { C.box(std('#e8e8e4', 0.15, 0.2), 0.06, 0.13, 0.36, -2.18, 0.72, wz); C.box(std('#7a1512', 0.3), 0.06, 0.2, 0.26, 2.16, 0.8, wz); }
    g.add(C.build(null)); g.position.set(x, 0, z); g.rotation.y = a; scene.add(g);
    const w = Math.abs(Math.cos(a)) > 0.7; addBox(x, 0, z, w ? 4.4 : 1.8, 1.5, w ? 1.8 : 4.4, 'metal');
  };
  car(17.5, z0 + 3.4, 0.03, '#dfe0de'); car(23.6, z0 + 3.4, -0.02, '#7d8286'); car(-20, z0 + 3.4, 3.12, '#5d1512'); car(-46.5, -98, 1.57, '#c9cac6');

  const G = GARDEN;
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, G.h, 90).scale(G.rx - 0.2, 1, G.rz - 0.2), lawnMaterial());
  { const p = lawn.geometry.attributes.position, u = lawn.geometry.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i)); }
  lawn.position.set(G.x, G.h / 2, G.z); lawn.receiveShadow = true; scene.add(lawn);
  const wallRed = pbr(plasterTex, '#63322a', { scale: 0.5 }), cope = pbr(concreteTex, '#a08a78', { scale: 0.7 }), blue = pbr(tileTex, '#ffffff', { scale: 0.6, roughness: 0.35 }), blueRim = pbr(plasterTex, '#5f9cc4', { scale: 0.6, roughness: 0.5 });
  const seg = 120;
  for (let i = 0; i < seg; i++) {
    const a = ((i + 0.5) / seg) * 6.28318, c = Math.cos(a), s = Math.sin(a);
    if (Math.abs(c) > 0.985) continue;
    const x = G.x + c * G.rx, z = G.z + s * G.rz, t = Math.atan2(-s * G.rx, c * G.rz), l = Math.hypot(s * G.rx, c * G.rz) * (6.28318 / seg) + 0.03, ry = Math.atan2(-(c * G.rz), -s * G.rx);
    B.box(wallRed, l, 0.74, 0.26, x, 0.37, z, 0, ry, 0); B.box(cope, l + 0.02, 0.08, 0.5, x, 0.78, z, 0, ry, 0);
    const e = Math.max(0.3, Math.abs(Math.cos(ry)) * l), f = Math.max(0.3, Math.abs(Math.sin(ry)) * l); addBox(x, 0, z, e, 0.82, f);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) B.box(cope, 0.52, 0.23 * (i + 1), 1.9, G.x + s * (G.rx - 0.35 - i * 0.5), 0.115 * (i + 1), G.z);
  const water = lit(new THREE.MeshStandardMaterial({ color: '#17455a', roughness: 0.04, metalness: 0.1 }), { normal: 'normal=normalize(normal+(viewMatrix*vec4(sin(vWp.x*7.+uTime*1.3)*.03+sin(vWp.z*11.-uTime)*.02,0.,cos(vWp.z*8.+uTime*1.1)*.03,0.)).xyz);' });
  const pool = (x, z, R, wet) => {
    const y = G.h, prof = [[R - 0.34, 0.02], [R - 0.34, 0.34], [R - 0.3, 0.38], [R, 0.38], [R + 0.03, 0.34], [R + 0.03, 0]].map((p) => new THREE.Vector2(...p));
    B.add(blue, new THREE.LatheGeometry(prof.slice(0, 2), 56), x, y, z, 0, 0, 0); B.add(blueRim, new THREE.LatheGeometry(prof.slice(1), 56), x, y, z);
    B.add(wet ? water : pbr(concreteTex, '#8d7f6c'), new THREE.CylinderGeometry(R - 0.33, R - 0.33, 0.02, 40), x, y + (wet ? 0.24 : 0.03), z);
    B.add(blueRim, new THREE.TorusGeometry(R * 0.62, 0.045, 8, 48).rotateX(Math.PI / 2), x, y + 0.3, z); B.rod(blueRim, [x - R + 0.3, y + 0.3, z], [x + R - 0.3, y + 0.3, z], 0.045); B.rod(blueRim, [x, y, z], [x, y + 0.75, z], 0.05);
    addPost(x, z, R, y + 0.36, 'stone');
  };
  pool(-1.9, -50.6, 1.9, false); pool(2.6, -56, 2.9, true); pool(12, -50.8, 1.9, false); pool(17.5, -55.6, 2.6, true);

  const cards = { red: [], green: [], pot: [] }, body = { red: std('#1d0b0b', 1), green: std('#1b2a0c', 1) };
  const hedge = (kind, pts, w, h, dens) => {
    const cur = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, G.h, z))), L = cur.getLength(), n = Math.ceil(L / 0.3);
    for (let i = 0; i < n; i++) {
      const p = cur.getPointAt((i + 0.5) / n), t = cur.getTangentAt((i + 0.5) / n), k = kind === 'red' ? 0.82 + 0.25 * Math.sin(i * 0.5) : 1;
      B.box(body[kind], w * 0.72, h * 0.76 * k, L / n + 0.08, p.x, G.h + h * 0.38 * k, p.z, 0, Math.atan2(t.x, t.z), 0);
      if (i % 2 === 0) addPost(p.x, p.z, w * 0.42, G.h + h * 0.8, 'leaf');
      for (let j = 0; j < dens * 2.6; j++) { const a = r() * Math.PI, u = (r() - 0.5) * 0.4, c = Math.cos(a), s = Math.pow(Math.sin(a), 0.6); cards[kind].push([p.x + t.z * c * w * 0.44 + t.x * u, G.h + 0.05 + s * h * 0.84 * k, p.z - t.x * c * w * 0.44 + t.z * u, t.z * c, s, -t.x * c]); }
    }
  };
  hedge('red', [[-14.5, -52.4], [-11.6, -53.4], [-8.6, -53.2], [-6.2, -52.4], [-4.8, -51.4]], 1.25, 0.95, 16);
  hedge('red', [[-9, -57.6], [-6, -58.2], [-2.6, -57.6], [-1.4, -56.6]], 0.95, 0.8, 14);
  hedge('red', [[20.6, -52.2], [18, -53.0], [15.4, -52.4], [14.6, -51.2]], 1.25, 0.95, 16);
  const arc = (x, z, R, a, b) => Array.from({ length: 13 }, (_, i) => { const t = a + ((b - a) * i) / 12; return [x + Math.cos(t) * R, z + Math.sin(t) * R]; });
  hedge('green', arc(2.6, -56, 3.7, 0.2, 3.4), 0.62, 0.62, 12); hedge('green', arc(17.5, -55.6, 3.4, -0.2, 3.0), 0.62, 0.62, 12); hedge('green', [[-17, -56], [-13.4, -57.8], [-10.4, -58.6]], 0.6, 0.6, 12);

  const terra = pbr(plasterTex, '#9a4f35', { scale: 1.5 }), blk = std('#17181a', 0.6), dirt = std('#2a1f16', 1);
  const pot = (x, y, z, R, H, black, tall) => {
    const pr = [[0.01, 0], [R * 0.68, 0], [R * 0.95, H * 0.86], [R * 1.08, H * 0.88], [R * 1.08, H], [R * 0.92, H], [R * 0.9, H * 0.9], [0.01, H * 0.9]].map((p) => new THREE.Vector2(...p));
    B.add(black ? blk : terra, new THREE.LatheGeometry(pr.slice(0, 7), 24), x, y, z); B.cyl(dirt, R * 0.9, R * 0.9, 0.02, x, y + H * 0.9, z);
    for (let i = 0; i < 5; i++) { const a = r() * 6.28; B.rod(M.frame, [x, y + H * 0.9, z], [x + Math.cos(a) * R * 0.7, y + H + tall * 0.7, z + Math.sin(a) * R * 0.7], 0.012, 5); }
    for (let i = 0; i < 26; i++) { const a = r() * 6.283, q = Math.sqrt(r()), v = r(); cards.pot.push([x + Math.cos(a) * q * R * 1.25, y + H + v * tall, z + Math.sin(a) * q * R * 1.25, Math.cos(a) * q, 0.4 + v, Math.sin(a) * q]); }
  };
  const onWall = (x, s = 1) => [x, 0.82, G.z + s * G.rz * Math.sqrt(1 - ((x - G.x) / G.rx) ** 2)];
  const PW = [[-8.55, 0.27, 0.42, true, 0.55], [-9.15, 0.19, 0.3, false, 0.22], [-10.6, 0.22, 0.32, true, 0.45], [-5.9, 0.25, 0.42, true, 0.5], [-13.5, 0.22, 0.34, false, 0.4], [-2, 0.22, 0.34, false, 0.4], [3, 0.25, 0.4, true, 0.5], [8, 0.22, 0.34, false, 0.4], [13, 0.25, 0.4, true, 0.5], [18, 0.22, 0.34, false, 0.4]];
  for (const [x, R, H, b, t] of PW) { const p = onWall(x); pot(p[0], p[1], p[2], R, H, b, t); addPost(p[0], p[2], R, 0.82 + H, 'stone'); }
  for (let i = 0; i < 9; i++) { const x = (i < 5 ? -1 : 1) * (4.2 + (i % 5) * 1.4); pot(x, 0.45, z0 + 5.0, 0.2, 0.32, i % 2 === 0, 0.45); }
  { const [x, , z] = [-6.0, 0, G.z + 4.75]; B.box(M.ac, 0.5, 0.4, 0.08, x, G.h + 0.42, z, -0.35, 0.5, 0); B.box(M.acd, 0.44, 0.34, 0.02, x, G.h + 0.42, z - 0.04, -0.35, 0.5, 0); B.box(M.dark, 0.5, 0.12, 0.3, x, G.h + 0.08, z, 0, 0.5, 0); }
  B.build(scene);

  const quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.3, 0), D = new THREE.Object3D(), n = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), q2 = new THREE.Quaternion();
  { const a = quad.attributes.normal; for (let i = 0; i < a.count; i++) a.setXYZ(i, 0, 0.9, 0.43); }
  const col = { red: [['#37131a', '#5c2023', '#42161a'], ['#451c1c', '#733029', '#50211f'], ['#2c2316', '#4d4224', '#37291a']], green: [['#5c7f1c', '#93b534', '#739a26'], ['#4a7018', '#7ca02a', '#5b851f']], pot: [['#4c7a24', '#76a63a', '#5a8a2c'], ['#3c6420', '#5f8c2f', '#477326']] };
  for (const k of ['red', 'green', 'pot']) {
    const l = cards[k], m = new THREE.InstancedMesh(quad, lit(new THREE.MeshStandardMaterial({ map: leafTexture(k === 'red' ? 8 : 15, col[k], k === 'red' ? 26 : 30, k === 'red' ? 0.62 : 0.4, 1.7), color: k === 'red' ? '#ffe6d8' : '#c6c79c', alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.6 }), { foliage: true, wind: 0.02 }), l.length);
    l.forEach(([x, y, z, nx, ny, nz], i) => {
      n.set(nx + (r() - 0.5), ny + 0.3 + (r() - 0.5) * 0.6, nz + (r() - 0.5)).normalize(); D.position.set(x, y, z); D.quaternion.setFromUnitVectors(Y, n).multiply(q2.setFromAxisAngle(Y, r() * 6.283)); D.scale.setScalar((k === 'green' ? 0.24 : 0.34) * (0.8 + r() * 0.5)); D.updateMatrix(); m.setMatrixAt(i, D.matrix);
    });
    m.castShadow = k !== 'green'; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
  }
  const bl = [], bn = [];
  for (let i = 0; i < 7; i++) { const a = r() * 6.283, h = 0.05 + r() * 0.07, ox = (r() - 0.5) * 0.12, oz = (r() - 0.5) * 0.12, w = 0.007; bl.push(ox - Math.cos(a) * w, 0, oz - Math.sin(a) * w, ox + Math.cos(a) * w, 0, oz + Math.sin(a) * w, ox + (r() - 0.5) * 0.07, h, oz + (r() - 0.5) * 0.07); for (let k = 0; k < 3; k++) bn.push(0, 1, 0); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bl, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(bn, 3));
  const tufts = new THREE.InstancedMesh(bg, lit(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 }), { foliage: true, wind: 0.08 }), 15000), C = new THREE.Color();
  for (let i = 0; i < 15000; ) { const x = G.x + (r() * 2 - 1) * G.rx, z = G.z + (r() * 2 - 1) * G.rz; if (gardenSdf(x, z) > -0.25) continue; D.position.set(x, G.h, z); D.quaternion.setFromAxisAngle(Y, r() * 6.283); D.scale.setScalar(0.8 + r() * 0.9); D.updateMatrix(); tufts.setMatrixAt(i, D.matrix); tufts.setColorAt(i, C.setHSL(0.22 + r() * 0.05, 0.52, 0.2 + r() * 0.16)); i++; }
  tufts.receiveShadow = true; tufts.computeBoundingSphere(); scene.add(tufts);

  const fg = new THREE.PlaneGeometry(1.8, 1.2, 14, 4).translate(0.9, 0, 0), flag = new THREE.Mesh(fg, lit(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8, map: textTexture(192, 128, (g) => { [['#e8842c', 0], ['#efeee9', 43], ['#1f7a34', 86]].forEach(([c, y]) => { g.fillStyle = c; g.fillRect(0, y, 192, 43); }); g.strokeStyle = '#1b2f7d'; g.lineWidth = 2.4; g.beginPath(); g.arc(96, 64, 17, 0, 7); g.stroke(); g.lineWidth = 0.9; for (let i = 0; i < 24; i++) { g.beginPath(); g.moveTo(96, 64); g.lineTo(96 + Math.cos((i * Math.PI) / 12) * 17, 64 + Math.sin((i * Math.PI) / 12) * 17); g.stroke(); } }) })));
  flag.position.set(-1.16, 18.3, z0 - 0.6); scene.add(flag);
  const fp = fg.attributes.position, fx = Float32Array.from({ length: fp.count }, (_, i) => fp.getX(i));
  return { tufts, update(t, night) { M.warm.emissiveIntensity = 0.05 + night * 0.5; tubeLight.color.setRGB(2.4, 2.1, 1.6).multiplyScalar(0.12 + night * 0.9); for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fx[i] * 4 - t * 5) * 0.13 * fx[i]); fp.needsUpdate = true; } };
}
