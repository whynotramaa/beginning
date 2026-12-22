import * as THREE from 'three';
import { Batch } from './batch.js';
import { lit } from './materials.js';
import { std } from './gate.js';
import { clamp, lerp, smooth } from './layout.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
export const rot = (axis, a) => Q().setFromAxisAngle(axis, a);
const m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), t0 = V();
function basis(u0, n0, u1, n1) {
  m0.makeBasis(u0, n0, t0.crossVectors(u0, n0)); m1.makeBasis(u1, n1, t0.crossVectors(u1, n1));
  return Q().setFromRotationMatrix(m1.multiply(m0.transpose()));
}

export class Character {
  constructor(gltf) {
    this.group = new THREE.Group(); this.inner = new THREE.Group(); this.inner.scale.setScalar(0.95); this.group.add(this.inner);
    this.inner.add(gltf.scene);
    this.b = {}; this.R = {}; this.P = {}; this.W = {}; this.up = {};
    gltf.scene.traverse((o) => {
      if (o.isBone) { this.b[o.name] = o; this.R[o.name] = o.parent?.isBone ? o.position.clone().add(this.R[o.parent.name]) : o.position.clone(); this.P[o.name] = V(); this.W[o.name] = Q(); this.up[o.name] = o.parent?.isBone ? o.parent.name : null; }
      if (o.isMesh) {
        o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
        const m = o.material; lit(m); m.envMapIntensity = 1;
        if (m.name === 'skin') { m.roughness = 0.62; m.color.set('#c4b3a6'); } if (m.name === 'cloth') { m.roughness = 0.92; m.color.set('#b9bba9'); } if (m.name === 'boots') m.color.set('#8d8272');
        if (m.name === 'hair') this.hair = o;
      }
    });
    const R = this.R, sub = (a, b) => R[a].clone().sub(R[b]).normalize();
    this.hand = {};
    for (const s of 'LR') {
      const f = sub(`finger3-1_${s}`, `wrist_${s}`), a = sub(`finger2-1_${s}`, `finger5-1_${s}`), n = V().crossVectors(f, a).normalize();
      if (n.y > 0) n.negate();
      this.hand[s] = { f, n, k: V().crossVectors(f, n).normalize() };
    }
    this.gear();
  }
  gear() {
    const B = new Batch(), olive = std('#3c4032', 0.75), dark = std('#1c1e1b', 0.8), strap = std('#2c2e26', 0.95), h = this.R.head;
    const shell = new THREE.SphereGeometry(1, 32, 20, 0, 6.2832, 0, 1.72), p = shell.attributes.position;
    for (let i = 0; i < p.count; i++) { let [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const ear = smooth(0.35, -0.12, y) * smooth(0.2, 0.9, Math.abs(x)); p.setXYZ(i, x * (0.113 + ear * 0.016), y * 0.125 - ear * 0.02 - (z < -0.3 ? smooth(0.2, -0.15, y) * 0.03 : 0) + (z > 0.6 ? smooth(0.1, -0.15, y) * 0.018 : 0), z * 0.138); }
    shell.computeVertexNormals();
    const c = [0, 1.835, 0.075];
    B.add(olive, shell, ...c, -0.06);
    B.add(dark, new THREE.TorusGeometry(0.118, 0.006, 6, 40).rotateX(Math.PI / 2).scale(1, 1, 1.18), c[0], c[1] - 0.012, c[2], -0.06);
    B.box(dark, 0.05, 0.045, 0.018, 0, c[1] + 0.045, c[2] + 0.133, -0.35);
    for (const s of [-1, 1]) { B.box(dark, 0.012, 0.03, 0.12, s * 0.124, c[1] + 0.0, c[2] - 0.01); B.tube(strap, [[s * 0.112, c[1] - 0.03, c[2] + 0.02], [s * 0.085, 1.70, c[2] + 0.035], [s * 0.03, 1.655, c[2] + 0.075], [0, 1.65, c[2] + 0.08]], 0.005, 14, 5); }
    this.helmet = B.build(null); this.helmet.position.copy(h).negate(); this.b.head.add(this.helmet);
    const sp = this.R.spine02;
    const rounded = (w, hh, d, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -hh / 2); s.lineTo(w / 2 - r, -hh / 2); s.quadraticCurveTo(w / 2, -hh / 2, w / 2, -hh / 2 + r); s.lineTo(w / 2, hh / 2 - r); s.quadraticCurveTo(w / 2, hh / 2, w / 2 - r, hh / 2); s.lineTo(-w / 2 + r, hh / 2); s.quadraticCurveTo(-w / 2, hh / 2, -w / 2, hh / 2 - r); s.lineTo(-w / 2, -hh / 2 + r); s.quadraticCurveTo(-w / 2, -hh / 2, -w / 2 + r, -hh / 2); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.025, bevelSegments: 3 }); };
    const pack = std('#4a4a38', 0.95), zb = -0.225;
    B.add(pack, rounded(0.29, 0.42, 0.12, 0.05), 0, 1.33, zb - 0.12); B.add(pack, rounded(0.22, 0.17, 0.05, 0.03), 0, 1.23, zb - 0.2); B.box(strap, 0.3, 0.02, 0.17, 0, 1.44, zb - 0.06); B.box(strap, 0.02, 0.4, 0.01, -0.08, 1.35, zb - 0.152); B.box(strap, 0.02, 0.4, 0.01, 0.08, 1.35, zb - 0.152);
    B.cyl(olive, 0.055, 0.055, 0.34, 0, 1.075, zb - 0.08, 0, 0, Math.PI / 2, 16);
    for (const s of [-1, 1]) B.tube(strap, [[s * 0.1, 1.5, zb + 0.02], [s * 0.115, 1.605, -0.06], [s * 0.12, 1.57, 0.075], [s * 0.125, 1.42, 0.128], [s * 0.15, 1.28, 0.105], [s * 0.185, 1.2, -0.02], [s * 0.13, 1.17, zb]], 0.012, 26, 6);
    this.pack = B.build(null); this.pack.position.copy(sp).negate(); this.b.spine02.add(this.pack);
  }
  place(n, w) {
    const u = this.up[n];
    if (u) this.P[n].copy(this.R[n]).sub(this.R[u]).applyQuaternion(this.W[u]).add(this.P[u]);
    this.W[n].copy(w || this.W[u]);
    this.b[n].quaternion.copy(u ? this.W[u].clone().invert().multiply(this.W[n]) : this.W[n]);
  }
  limb(names, target, pole, endW) {
    const [u, u2, l, l2, e] = names, R = this.R;
    this.place(u);
    const a = this.P[u], ur = R[l].clone().sub(R[u]), lr = R[e].clone().sub(R[l]), L1 = ur.length(), L2 = lr.length(), d = target.clone().sub(a);
    const D = clamp(d.length(), Math.abs(L1 - L2) + 0.02, (L1 + L2) * 0.997);
    d.normalize();
    const perp = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), c = clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1), s = Math.sqrt(1 - c * c);
    const un = d.clone().multiplyScalar(c).addScaledVector(perp, s), ln = d.clone().multiplyScalar(D).addScaledVector(un, -L1).normalize(), n = V().crossVectors(perp, d).normalize();
    ur.normalize(); lr.normalize();
    const nr = V().crossVectors(ur, lr).normalize();
    this.place(u, basis(ur, nr, un, n)); this.place(u2); this.place(l, basis(lr, nr, ln, n)); this.place(l2); this.place(e, endW);
  }
  fingers(s, curl, thumb, index) {
    const h = this.hand[s], w = this.W[`wrist_${s}`];
    for (let i = 1; i <= 5; i++) for (let j = 1; j <= 3; j++) {
      const c = i === 1 ? thumb * j * 0.35 : (i === 2 && index != null ? index : curl) * [0.75, 1.75, 2.35][j - 1];
      this.place(`finger${i}-${j}_${s}`, w.clone().multiply(rot(h.k, c)));
    }
  }
  handW(s, f, n) { const h = this.hand[s], F = f.clone().normalize(), N = n.clone().addScaledVector(F, -n.dot(F)).normalize(); return basis(h.f, h.n, F, N); }

  pose(s) {
    const { crouch, prone, moving, run, phase, aim, pitch, lean, air } = s, st = 1 - Math.max(crouch, prone), R = this.R;
    const mv = moving, ph = phase * Math.PI * 2, bob = mv * (Math.cos(ph * 2) * lerp(0.018, 0.045, run)) * (1 - prone);
    const py = lerp(lerp(0.975 - run * mv * 0.05, 0.6 + mv * 0.05, crouch), 0.17, prone) + bob - s.land * 0.16 + Math.sin(s.t * 1.7) * 0.003;
    const blade = lerp(-0.42 * Math.max(aim, 0.35) * (1 - run * mv * 0.8), 0, prone), fwd = (0.05 + run * mv * 0.26 + crouch * 0.2 + aim * 0.06) * (s.mz >= -0.1 ? 1 : -0.3);
    const ride = s.ride;
    if (ride) {
      this.place('root', rot(X, 0.12)); this.P.root.set(0, ride.seat[1], ride.seat[2]); this.b.root.position.copy(this.P.root);
    } else {
      const rq = rot(Y, blade * 0.6 + Math.sin(ph) * 0.09 * mv).multiply(rot(X, lerp(fwd * 0.4, 1.42, prone))).multiply(rot(Z, Math.sin(ph) * 0.035 * mv + lean * 0.05));
      this.place('root', rq); this.P.root.set(Math.sin(ph) * 0.02 * mv - lean * 0.03, py, lerp(-0.03, -0.42, prone)); this.b.root.position.copy(this.P.root);
    }
    const sp = ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'];
    sp.forEach((n, i) => {
      const k = (i + 1) / 5;
      if (ride) return this.place(n, rot(X, lerp(0.12, 0.46, k)));
      const p = -pitch * k * 0.45 * (1 - run * mv), w = rot(Z, lean * 0.34 * k).multiply(rot(Y, blade * lerp(0.7, 1, k) - Math.sin(ph) * 0.13 * mv * k * (1 - aim * 0.7)));
      this.place(n, w.multiply(rot(X, lerp(fwd * lerp(0.5, 1, k) + p, lerp(1.4, 0.95, k), prone))));
    });
    const hx = ride ? 0.05 + s.lookP * -0.5 : lerp(-pitch * 0.85 + fwd * 0.25, -pitch * 0.8 + 0.1, prone), head = rot(Y, s.look).multiply(rot(X, hx)).multiply(rot(Z, lean * 0.12 + aim * 0.13));
    ['neck01', 'neck02', 'neck03'].forEach((n, i) => this.place(n, this.W.spine01.clone().slerp(head, (i + 1) * 0.26)));
    this.place('head', head);
    this.b.head.scale.setScalar(s.fpp ? 0.001 : 1);
    for (const d of 'LR') { this.place(`clavicle_${d}`); this.place(`shoulder01_${d}`); }

    const A = (d) => ['upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist'].map((n) => `${n}_${d}`), LG = (d) => ['upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot'].map((n) => `${n}_${d}`);
    if (ride) {
      for (const [d, sg] of [['L', 1], ['R', -1]]) {
        const g = V(...(d === 'L' ? ride.gripL : ride.gripR)), w = this.handW(d, V(-sg * 0.12, -0.35, 0.9), V(0, -0.92, -0.35));
        this.limb(A(d), g.clone().add(V(sg * 0.015, 0.06, -0.085)), V(sg * 0.8, -0.55, -0.35), w); this.fingers(d, 0.85, 0.7);
        const f = V(...ride.peg); f.x *= sg; f.y += 0.1; f.z -= 0.1; if (ride.foot) { f.lerp(V(sg * 0.36, 0.1, ride.peg[2] + 0.1), d === 'L' ? ride.foot : ride.foot * 0.55); }
        this.limb(LG(d), f, V(sg * 0.55, 0.45, 1), rot(X, 0.12 - (ride.foot || 0) * 0.1));
      }
      return;
    }
    const g = s.gun(this), go = g.p, gq = g.q, at = (x, y, z) => V(x, y, z).applyQuaternion(gq).add(go), dir = (x, y, z) => V(x, y, z).applyQuaternion(gq);
    this.gunP = go; this.gunQ = gq;
    this.limb(A('R'), at(-0.028, -0.055, -0.085), lerp3(V(-0.75, -0.7, -0.25), V(-0.9, -0.35, -0.1), prone), this.handW('R', dir(0.18, -0.12, 1), dir(1, 0, -0.1))); this.fingers('R', 0.92, 0.8, 0.45);
    const hl = s.left || { p: [0.022, -0.068, 0.235], f: [-0.45, 0.42, 0.8], n: [-0.25, 1, -0.2], c: 0.72 };
    const lt = hl.world ? V(...hl.p).applyQuaternion(this.W.spine03).add(this.P.spine03) : at(...hl.p);
    this.limb(A('L'), lt, lerp3(V(0.55, -0.85, 0.05), V(0.9, -0.3, 0), prone), this.handW('L', dir(...hl.f), dir(...hl.n))); this.fingers('L', hl.c, 0.6);

    const sf = lerp(0.6, 0.36, run), C = s.stride, sx = -s.mx, sz = s.mz;
    for (const [d, sg, off] of [['L', 1, 0], ['R', -1, 0.5]]) {
      const q = (phase + off) % 1; let along, lift = 0, tip = 0;
      if (q < sf) { const k = q / sf; along = lerp(0.5, -0.5, k) * C * sf; tip = smooth(0.62, 1, k) * lerp(0.55, 0.9, run) - smooth(0.16, 0, k) * 0.24 * (1 - run); lift = smooth(0.62, 1, k) * 0.1; }
      else { const k = (q - sf) / (1 - sf), e = smooth(0, 1, k); along = lerp(-0.5, 0.5, e) * C * sf; lift = Math.sin(Math.PI * Math.pow(k, 0.72)) * lerp(0.1, 0.36, run) + (1 - k) * 0.1; tip = lerp(lerp(0.55, 1.35, run), -0.24, smooth(0, 0.85, k)); }
      const idle = V(sg * (0.13 + aim * 0.02), 0.078, sg > 0 ? 0.17 : -0.13), kneel = sg > 0 ? V(0.15, 0.078, 0.27) : V(-0.13, 0.13, -0.33);
      idle.lerp(kneel, crouch);
      const cr = V(sg * 0.12 + sx * along, 0.078 + lift, sz * along), tgt = idle.lerp(cr, mv); let pt = lerp(crouch * (sg > 0 ? 0 : 1.0), tip * (sz < -0.1 ? 0.35 : 1), mv);
      if (air) { tgt.lerp(V(sg * 0.13, py - 0.66 + (sg > 0 ? 0.14 : 0), sg > 0 ? 0.14 : -0.2), air); pt = lerp(pt, 0.5, air); }
      if (s.lift) tgt.y += s.lift;
      if (prone) { const cw = Math.sin(ph + (sg > 0 ? 0 : Math.PI)) * mv; tgt.lerp(V(sg * (0.2 + 0.1 * Math.max(0, cw)), 0.09, -1.22 + 0.24 * Math.max(0, cw)), prone); pt = lerp(pt, 1.45, prone); }
      this.limb(LG(d), tgt, prone > 0.5 ? V(sg * 0.7, -0.6, 0.1) : V(sg * 0.16, 0.05, 1), rot(Y, sg * 0.06 + blade * 0.3 * (1 - mv)).multiply(rot(X, pt)));
    }
  }
}
function lerp3(a, b, t) { return a.clone().lerp(b, t); }
