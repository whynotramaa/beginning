import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, roadSdf, BLOCKS, LIMIT, lerp } from './layout.js';
import { lit, barkTex, leafTexture } from './materials.js';
import { addPost } from './physics.js';
import { plain } from './batch.js';

const UP = new THREE.Vector3(0, 1, 0);
function limb(a, b, r0, r1, s) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), s, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()));
  const m = a.clone().add(b).multiplyScalar(0.5);
  return plain(g.translate(m.x, m.y, m.z));
}

function tree(seed, { h, spread, low, cards }) {
  const r = rng(seed), wood = [], tips = [], woodLo = [];
  const grow = (p, d, len, rad, lvl) => {
    const n = lvl === 0 ? 4 : 2;
    let a = p.clone();
    const dir = d.clone();
    for (let i = 0; i < n; i++) {
      dir.x += (r() - 0.5) * 0.3; dir.z += (r() - 0.5) * 0.3; dir.y += lvl ? 0.06 : 0; dir.normalize();
      const b = a.clone().addScaledVector(dir, len / n), r0 = rad * (1 - (i / n) * 0.42), r1 = rad * (1 - ((i + 1) / n) * 0.42), g = limb(a, b, r0, r1, lvl === 0 ? 8 : lvl === 1 ? 5 : 3);
      wood.push(g);
      if (lvl < 1) woodLo.push(limb(a, b, r0, r1, 5));
      if (lvl >= 2 || (lvl === 1 && i > 0)) tips.push(b.clone());
      if (lvl === 0 && i >= 1) for (let k = 0; k < 2 + (i > 1); k++) side(b, lvl, len, rad * (0.6 - i * 0.08), i / n);
      a = b;
    }
    if (lvl < 2) for (let k = 0; k < (lvl ? 3 : 3); k++) side(a, lvl, len, rad * 0.5, 1);
  };
  const side = (p, lvl, len, rad, t) => {
    const an = r() * 6.283, tilt = lerp(1.25, 0.5, r()) - t * 0.25;
    grow(p, new THREE.Vector3(Math.cos(an) * Math.sin(tilt), Math.cos(tilt), Math.sin(an) * Math.sin(tilt)), len * (lvl ? 0.55 : 0.5) * spread * (0.75 + r() * 0.5), rad, lvl + 1);
  };
  grow(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3((r() - 0.5) * 0.22, 1, (r() - 0.5) * 0.22).normalize(), h * 0.62, 0.05 + h * 0.018, 0);
  const box = new THREE.Box3().setFromPoints(tips), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const foliage = (n, size, wild) => {
    const pos = [], nor = [], uv = [], col = [], idx = [], X = new THREE.Vector3(), Y = new THREE.Vector3(), P = new THREE.Vector3(), O = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const t = tips[(r() * tips.length) | 0];
      P.copy(t).add(O.set(r() - 0.5, r() - 0.6, r() - 0.5).multiplyScalar(wild));
      if (P.y < low) P.y = low + r() * 0.8;
      O.copy(P).sub(c); O.set(O.x / sz.x, O.y / sz.y, O.z / sz.z);
      const depth = Math.min(1, O.length()), s = size * (0.75 + r() * 0.55);
      O.y += 0.25; O.normalize();
      Y.copy(O).multiplyScalar(0.8).add(new THREE.Vector3(r() - 0.5, r() - 0.75, r() - 0.5).multiplyScalar(1.5)).normalize();
      X.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(Y).normalize();
      const N = new THREE.Vector3().crossVectors(X, Y); if (N.dot(O) < 0) N.negate(); N.multiplyScalar(0.55).add(O).normalize();
      const b = pos.length / 3, sh = lerp(0.22, 1, depth * depth) * (0.82 + r() * 0.3);
      for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        pos.push(P.x + X.x * (u - 0.5) * s + Y.x * w * s, P.y + X.y * (u - 0.5) * s + Y.y * w * s, P.z + X.z * (u - 0.5) * s + Y.z * w * s);
        nor.push(N.x, N.y, N.z); uv.push(u, w); col.push(sh, sh, sh);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    return g;
  };
  return { wood: mergeGeometries(wood), woodLo: mergeGeometries(woodLo), leaf: foliage(cards, 1.05, 1.5), leafLo: foliage(Math.round(cards * 0.24), 2.1, 1.3), r: 0.07 + h * 0.018, h };
}

export function buildTrees(scene, density = 1) {
  const G = [['#3f6a1e', '#5d8f2c', '#4a7a24'], ['#33581b', '#4d7d26', '#3c661f'], ['#547f28', '#7aa53a', '#5f8d2e']];
  const leafMat = lit(new THREE.MeshStandardMaterial({ map: leafTexture(4, G, 64, 0.4, 1.15, 1), color: '#a5a487', alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.88 }), { wind: 0.006, foliage: true });
  const bark = lit(new THREE.MeshStandardMaterial({ color: '#8d8374', map: barkTex.map, normalMap: barkTex.normalMap, roughness: 0.95 }), { wind: 0.006 });
  const kinds = [
    tree(11, { h: 8.5, spread: 1, low: 1.5, cards: 620 }), tree(23, { h: 11, spread: 1.05, low: 2.4, cards: 760 }),
    tree(37, { h: 7, spread: 1.15, low: 1.1, cards: 560 }), tree(58, { h: 9.5, spread: 0.95, low: 1.8, cards: 660 }),
    tree(71, { h: 3.2, spread: 1.5, low: 0.15, cards: 300 }),
  ];
  const r = rng(77), spots = [];
  const blocked = (x, z) => {
    if (roadSdf(x, z) < 2.3) return true;
    if (x > -40 && x < 56 && z < -36 && z > -92) return true;
    if (Math.abs(z) < 2.5 || (Math.abs(x) < 13.5 && Math.abs(z) < 5)) return true;
    return BLOCKS.some((b) => Math.abs(x - b.x) < b.w / 2 + 3 && Math.abs(z - b.z) < b.d / 2 + 3);
  };
  const put = (x, z, k, s = 0.85 + r() * 0.35) => { if (!blocked(x, z) && !spots.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.k === 4 || k === 4 ? 1.7 : 6.5))) spots.push({ x, z, k, s, a: r() * 6.283 }); };
  put(-12.7, 10.8, 1, 1.4); put(12.7, 10.4, 3, 1.3); put(-14, 14, 0, 1.1); put(14, 15, 1, 1);
  for (let z = 17; z < 262; z += 4.1) for (const sd of [-1, 1]) for (let row = 0; row < 5; row++) {
    if (r() < 0.12 + row * 0.04) continue;
    const x = sd * ((sd < 0 ? 9.6 : 8.3) + row * 4.4 + r() * 1.8);
    put(x, z + (r() - 0.5) * 2.6, row === 0 ? [0, 2, 3][(r() * 3) | 0] : (r() * 4) | 0);
    if (r() < 0.55) put(x + (r() - 0.5) * 3 + sd * 1.2, z + r() * 4, 4, 0.7 + r() * 0.5);
  }
  for (let z = -8; z > -38; z -= 6) for (const sd of [-1, 1]) { put(sd * (8.4 + r()), z, (r() * 4) | 0); put(sd * (14 + r() * 3), z + 3, (r() * 4) | 0); }
  for (let i = 0; i < 1500 * density; i++) {
    const x = lerp(LIMIT.x0 - 55, LIMIT.x1 + 55, r()), z = lerp(LIMIT.z0 - 60, LIMIT.z1 + 25, r()), campus = z < 0 && z > -140 && Math.abs(x) < 150;
    if (campus && r() < 0.55) continue;
    put(x, z, r() < 0.14 ? 4 : (r() * 4) | 0);
  }
  const cells = new Map();
  for (const s of spots) {
    if (s.k !== 4) addPost(s.x, s.z, kinds[s.k].r * s.s * 0.9, 5);
    const id = `${Math.floor(s.x / 46)},${Math.floor(s.z / 46)}`;
    if (!cells.has(id)) cells.set(id, { x: (Math.floor(s.x / 46) + 0.5) * 46, z: (Math.floor(s.z / 46) + 0.5) * 46, l: [] });
    cells.get(id).l.push(s);
  }
  const D = new THREE.Object3D(), C = new THREE.Color(), chunks = [];
  for (const c of cells.values()) {
    const hi = new THREE.Group(), lo = new THREE.Group();
    for (let k = 0; k < kinds.length; k++) {
      const l = c.l.filter((s) => s.k === k);
      if (!l.length) continue;
      for (const [g, m, geo, cast] of [[hi, bark, kinds[k].wood, true], [hi, leafMat, kinds[k].leaf, true], [lo, bark, kinds[k].woodLo, false], [lo, leafMat, kinds[k].leafLo, false]]) {
        const im = new THREE.InstancedMesh(geo, m, l.length);
        l.forEach((s, i) => {
          D.position.set(s.x, 0, s.z); D.rotation.set(0, s.a, 0); D.scale.setScalar(s.s); D.updateMatrix(); im.setMatrixAt(i, D.matrix);
          if (m === leafMat) { const v = Math.sin(s.x * 12.9 + s.z * 78.2) * 0.5 + 0.5; im.setColorAt(i, C.setRGB(0.72 + v * 0.38, 0.8 + v * 0.22, 0.7 + v * 0.2)); }
        });
        im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im);
      }
    }
    lo.visible = false;
    scene.add(hi, lo);
    chunks.push({ ...c, hi, lo });
  }
  return {
    count: spots.length,
    update(p, far) {
      for (const c of chunks) {
        const d = Math.max(0, Math.hypot(c.x - p.x, c.z - p.z) - 30);
        c.hi.visible = d < 26; c.lo.visible = d >= 26 && d < far;
      }
    },
  };
}
