import * as THREE from 'three';
import { rng, roadSdf, LIMIT } from './layout.js';
import { groundMaterial, pbr, concreteTex, lit } from './materials.js';
import { Batch } from './batch.js';
import { addPost } from './physics.js';

export function buildRoad(scene, lamps) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), groundMaterial());
  ground.receiveShadow = true;
  scene.add(ground);

  const seg = [], st = 1;
  const mid = (a, b, fa, fb) => a + (b - a) * (fa / (fa - fb));
  for (let x = LIMIT.x0 - 8; x < LIMIT.x1 + 8; x += st) for (let z = LIMIT.z0 - 8; z < 268; z += st) {
    const a = roadSdf(x, z);
    if (Math.abs(a) > 1.6) continue;
    const b = roadSdf(x + st, z), c = roadSdf(x + st, z + st), d = roadSdf(x, z + st), P = [];
    if (a < 0 !== b < 0) P.push([mid(x, x + st, a, b), z]);
    if (b < 0 !== c < 0) P.push([x + st, mid(z, z + st, b, c)]);
    if (c < 0 !== d < 0) P.push([mid(x, x + st, d, c), z + st]);
    if (d < 0 !== a < 0) P.push([x, mid(z, z + st, a, d)]);
    if (P.length === 2) seg.push(P);
  }
  const kerb = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.26, 1), pbr(concreteTex, '#6f695f', { scale: 1.2 }), seg.length), D = new THREE.Object3D();
  let n = 0;
  for (const [a, b] of seg) {
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    if (Math.abs(mx) < 6.5 && Math.abs(mz) < 0.01) continue;
    D.position.set(mx, 0, mz); D.rotation.set(0, Math.atan2(b[0] - a[0], b[1] - a[1]), 0); D.scale.set(1, 1, Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.03); D.updateMatrix();
    kerb.setMatrixAt(n++, D.matrix);
  }
  kerb.count = n; kerb.receiveShadow = true;
  scene.add(kerb);

  const steel = lit(new THREE.MeshStandardMaterial({ color: '#a9adb0', roughness: 0.5, metalness: 0.5 })), conc = pbr(concreteTex, '#8f8a80'), grey = lit(new THREE.MeshStandardMaterial({ color: '#8d8f8c', roughness: 0.7 }));
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 9.4, 10) });
  const B = new Batch();
  const lamp = (x, z, dx, dz, I = 400) => {
    const h = 9, ex = x + dx * 2.3, ez = z + dz * 2.3;
    B.box(conc, 0.7, 0.4, 0.7, x, 0.2, z);
    B.rod(steel, [x, 0.4, z], [x, h - 0.5, z], 0.105, 10, 0.062);
    B.box(grey, 0.2, 0.42, 0.26, x - 0.02, 1.15, z + 0.2);
    B.tube(steel, [[x, h - 0.55, z], [x + dx * 0.35, h - 0.1, z + dz * 0.35], [x + dx * 1.2, h + 0.18, z + dz * 1.2], [ex, h + 0.24, ez]], 0.036);
    const a = Math.atan2(dx, dz);
    B.box(steel, 0.3, 0.08, 0.72, ex, h + 0.24, ez, 0, a, 0);
    B.box(glow, 0.24, 0.03, 0.62, ex, h + 0.19, ez, 0, a, 0);
    addPost(x, z, 0.2, h, 'metal');
    lamps.push({ p: [ex, h + 0.1, ez], I, c: [0.96, 1, 1.04], d: [0, -1, 0], w: -0.12, street: true });
  };
  for (let z = 247; z > 15; z -= 22) lamp(-7.7, z, 1, 0);
  lamp(9.8, 15.5, -0.8, -0.6, 330);
  for (const z of [-12, -30]) { lamp(-6.6, z, 1, 0, 300); lamp(6.6, z, -1, 0, 300); }
  for (const [x, z, dx, dz] of [[-26, -42, 0, -1], [32, -42, 0, -1], [-46.8, -84, 1, 0], [-46.8, -112, 1, 0], [62.8, -84, -1, 0], [62.8, -112, -1, 0], [-20, -126.8, 0, 1], [8, -117.3, 0, -1], [36, -126.8, 0, 1], [-72, -86, 0, -1], [-104, -86, 0, -1], [-138, -86, 0, -1], [88, -86, 0, -1], [120, -86, 0, -1], [154, -86, 0, -1], [12.6, -146, -1, 0], [12.6, -176, -1, 0]]) lamp(x, z, dx, dz, 330);
  B.build(scene);

  const r = rng(5), N = 9000, lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute([-0.05, 0, 0, 0, 0.012, -0.024, 0.05, 0.004, 0, 0, 0.014, 0.024], 3));
  lg.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  lg.setIndex([0, 2, 1, 0, 3, 2]);
  const leaves = new THREE.InstancedMesh(lg, lit(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), { foliage: true }), N), C = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const s = r() < 0.5 ? -1 : 1, front = r() < 0.82, off = Math.pow(r(), 2.4) * 4.2;
    const x = r() < 0.5 ? s * (4.85 - off) : s * (5.15 + r() * 4), z = front ? 14 + r() * 240 : -46 + r() * 60;
    D.position.set(x, 0.012, z); D.rotation.set((r() - 0.5) * 0.5, r() * 6.283, (r() - 0.5) * 0.5); D.scale.setScalar(0.45 + r() * 0.6); D.updateMatrix();
    leaves.setMatrixAt(i, D.matrix);
    leaves.setColorAt(i, C.setHSL(0.09 + r() * 0.06, 0.42 + r() * 0.2, 0.1 + r() * 0.17));
  }
  leaves.frustumCulled = false; leaves.receiveShadow = true;
  scene.add(leaves);
}
