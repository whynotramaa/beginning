import * as THREE from 'three';
import { Batch } from './batch.js';
import { std } from './gate.js';

export const SPECS = {
  ar: { name: 'AR-5.56', ammo: '5.56 mm', mag: 30, rpm: 720, v0: 880, dmg: 42, auto: true, recoil: [0.0105, 0.0042], spread: 0.0045, reload: 2.35, ads: 40, sight: 0.105, eye: 0.23, zoom: '1x', drag: 0.0009, reserve: 180, muzzle: 0.62 },
  dmr: { name: 'DMR-7.62', ammo: '7.62 mm', mag: 10, rpm: 210, v0: 853, dmg: 88, auto: false, recoil: [0.03, 0.009], spread: 0.0018, reload: 2.8, ads: 13, sight: 0.118, eye: 0.23, zoom: '4x', scope: true, drag: 0.0006, reserve: 50, muzzle: 0.78 },
};

export function buildGun(kind) {
  const steel = std('#17181a', 0.42, 0.75), alu = std('#212325', 0.55, 0.45), poly = std(kind === 'ar' ? '#1d1e1e' : '#3e3b2c', 0.78), brass = std('#a87a35', 0.3, 0.9), glass = std('#1c2f3a', 0.05, 0.4), bright = std('#6a6d70', 0.3, 0.9);
  const dmr = kind === 'dmr', B = new Batch(), hg = dmr ? 0.34 : 0.27, L = dmr ? 0.74 : 0.56;
  const side = (pts, w, bevel = 0.004) => { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))); return new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, -w / 2 + bevel).rotateY(-Math.PI / 2); };
  B.add(alu, side([[-0.1, 0.012], [-0.1, 0.058], [0.13, 0.058], [0.13, 0.012]], 0.044), 0, 0, 0);
  B.add(alu, side([[-0.1, -0.012], [-0.1, 0.014], [0.13, 0.014], [0.13, -0.006], [0.12, -0.03], [0.045, -0.03], [0.04, -0.01]], 0.04), 0, 0, 0);
  B.add(poly, side([[-0.045, -0.005], [-0.002, -0.005], [-0.028, -0.105], [-0.078, -0.098], [-0.066, -0.05]], 0.034, 0.007), 0, 0, 0);
  B.tube(alu, [[0, -0.012, 0.044], [0, -0.042, 0.036], [0, -0.044, 0.005], [0, -0.03, -0.012]], 0.0035, 12, 5); B.tube(steel, [[0, -0.008, 0.012], [0, -0.022, 0.016], [0, -0.032, 0.012]], 0.003, 6, 5);
  B.cyl(alu, 0.0145, 0.0145, 0.17, 0, 0.034, -0.18, Math.PI / 2);
  B.add(poly, side(dmr ? [[-0.36, -0.075], [-0.36, 0.056], [-0.19, 0.06], [-0.1, 0.03], [-0.11, 0.004], [-0.2, 0.0]] : [[-0.325, -0.062], [-0.325, 0.052], [-0.17, 0.054], [-0.165, 0.014], [-0.23, 0.006]], 0.036, 0.007), 0, 0, 0); B.box(std('#0b0b0b', 0.95), 0.04, 0.12, 0.014, 0, -0.008, dmr ? -0.372 : -0.337);
  B.add(poly, new THREE.CylinderGeometry(0.0275, 0.0275, hg, 8).rotateY(Math.PI / 8).rotateX(Math.PI / 2), 0, 0.034, 0.13 + hg / 2);
  for (let i = 0; i < Math.floor(hg / 0.034); i++) for (const s of [-1, 1]) { B.box(steel, 0.003, 0.012, 0.022, s * 0.0262, 0.034, 0.155 + i * 0.034); }
  for (let i = 0; i < Math.floor((0.22 + hg) / 0.0105); i++) B.box(alu, 0.021, 0.0055, 0.0055, 0, 0.0675, -0.09 + i * 0.0105); B.box(alu, 0.016, 0.008, 0.23 + hg, 0, 0.0615, 0.015 + hg / 2);
  B.cyl(steel, 0.0085, 0.0098, L - 0.2, 0, 0.034, 0.13 + (L - 0.2) / 2 + 0.06, Math.PI / 2); B.cyl(steel, 0.0135, 0.0135, 0.055, 0, 0.034, L + 0.02, Math.PI / 2, 0, 0, 14);
  for (let i = 0; i < 3; i++) B.cyl(steel, 0.0148, 0.0148, 0.004, 0, 0.034, L + 0.004 + i * 0.014, Math.PI / 2, 0, 0, 14);
  B.box(steel, 0.022, 0.03, 0.026, 0, 0.045, 0.13 + hg + 0.03); B.cyl(steel, 0.004, 0.004, hg, 0, 0.055, 0.16 + hg / 2, Math.PI / 2, 0, 0, 6);
  B.box(steel, 0.002, 0.02, 0.055, -0.0225, 0.04, 0.05); B.box(alu, 0.034, 0.008, 0.02, 0, 0.055, -0.108); B.cyl(steel, 0.006, 0.006, 0.05, 0, 0.0, -0.03, 0, 0, Math.PI / 2, 8);
  if (dmr) {
    B.cyl(steel, 0.0165, 0.0165, 0.2, 0, 0.118, 0.03, Math.PI / 2, 0, 0, 20); B.cyl(steel, 0.026, 0.0165, 0.045, 0, 0.118, 0.15, Math.PI / 2, 0, 0, 20); B.cyl(steel, 0.026, 0.026, 0.05, 0, 0.118, 0.197, Math.PI / 2, 0, 0, 20); B.cyl(steel, 0.0165, 0.022, 0.03, 0, 0.118, -0.084, Math.PI / 2, 0, 0, 20); B.cyl(steel, 0.022, 0.022, 0.05, 0, 0.118, -0.12, Math.PI / 2, 0, 0, 20);
    B.cyl(glass, 0.0235, 0.0235, 0.002, 0, 0.118, 0.222, Math.PI / 2, 0, 0, 20); B.cyl(glass, 0.019, 0.019, 0.002, 0, 0.118, -0.146, Math.PI / 2, 0, 0, 20); B.cyl(steel, 0.011, 0.011, 0.055, 0, 0.13, 0.04, 0, 0, 0, 12); B.cyl(steel, 0.011, 0.011, 0.05, 0, 0.118, 0.04, 0, 0, Math.PI / 2, 12);
    for (const z of [-0.03, 0.1]) B.box(alu, 0.026, 0.045, 0.018, 0, 0.088, z);
  } else {
    B.box(alu, 0.03, 0.018, 0.055, 0, 0.077, 0.03);
    B.add(steel, new THREE.TorusGeometry(0.0215, 0.0035, 8, 28).scale(1, 1, 7), 0, 0.105, 0.03); B.box(steel, 0.012, 0.012, 0.02, 0.026, 0.1, 0.03);
    B.box(steel, 0.018, 0.03, 0.008, 0, 0.083, 0.13 + hg - 0.02);
  }
  const g = new THREE.Group(); B.build(g);
  const mag = new THREE.Group();
  if (dmr) B.add(steel, side([[-0.036, 0], [0.034, 0], [0.034, -0.09], [-0.036, -0.09]], 0.027, 0.003)); else B.add(poly, side([[-0.031, 0.004], [0.031, 0.004], [0.036, -0.06], [0.05, -0.128], [-0.012, -0.146], [-0.026, -0.07]], 0.026, 0.003));
  B.rod(brass, [0, 0.008, -0.02], [0, 0.008, 0.012], 0.0045, 8);
  B.build(mag); mag.position.set(0, -0.026, 0.083); g.add(mag);
  const bolt = new THREE.Group(); B.box(bright, 0.004, 0.014, 0.05, -0.0225, 0.042, 0.05); B.box(steel, 0.018, 0.008, 0.012, -0.03, 0.05, 0.07); B.build(bolt); g.add(bolt);
  g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return { g, mag, bolt, kind, spec: SPECS[kind], ammo: SPECS[kind].mag, reserve: SPECS[kind].reserve };
}
