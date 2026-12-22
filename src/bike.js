import * as THREE from 'three';
import { Batch } from './batch.js';
import { std } from './gate.js';
import { clamp, damp, lerp } from './layout.js';
import { slide, groundAt } from './physics.js';

const WB = 1.39, WR = 0.325;
export class Bike {
  constructor(scene, x, z, yaw) {
    Object.assign(this, { p: new THREE.Vector3(x, 0, z), yaw, v: 0, steer: 0, lean: 0.17, gear: 1, rpm: 0, thr: 0, on: false, pitch: 0, spin: 0, slip: 0 });
    this.g = new THREE.Group(); this.body = new THREE.Group(); this.g.add(this.body); this.g.rotation.order = 'YXZ';
    const B = new Batch(), black = std('#0d0e0f', 0.35, 0.5), paint = std('#1c2a22', 0.18, 0.4), chrome = std('#c4c6c8', 0.12, 1), alu = std('#7f8285', 0.4, 0.8), rubber = std('#121212', 0.92), seat = std('#2b1d14', 0.7), gold = std('#b08a3e', 0.3, 0.8), red = std('#8f1512', 0.25), eng = std('#33363a', 0.45, 0.7);
    const zR = -WB / 2, zF = WB / 2;
    const wheel = (parent, disc) => {
      const W = new Batch();
      W.add(rubber, new THREE.TorusGeometry(WR - 0.052, 0.054, 12, 44).scale(1, 1, 1.02).rotateY(Math.PI / 2)); W.add(chrome, new THREE.TorusGeometry(WR - 0.105, 0.017, 8, 44).scale(1, 1, 2.2).rotateY(Math.PI / 2));
      W.cyl(alu, 0.05, 0.05, 0.13, 0, 0, 0, 0, 0, Math.PI / 2, 16); W.cyl(alu, disc, disc, 0.022, 0.052, 0, 0, 0, 0, Math.PI / 2, 26);
      for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.2832, b = a + (i % 2 ? 0.5 : -0.5), s = i % 4 < 2 ? 0.045 : -0.045; W.rod(chrome, [s, Math.cos(a) * 0.045, Math.sin(a) * 0.045], [0, Math.cos(b) * 0.215, Math.sin(b) * 0.215], 0.0022, 4); }
      const g = new THREE.Group(); W.build(g); parent.add(g); return g;
    };
    const tube = (pts, r = 0.016, m = black) => B.tube(m, pts, r, 24, 8);
    for (const s of [-1, 1]) {
      tube([[s * 0.05, 0.84, 0.36], [s * 0.1, 0.8, 0.05], [s * 0.115, 0.72, -0.35], [s * 0.11, 0.76, -0.82]]); tube([[s * 0.04, 0.72, 0.42], [s * 0.1, 0.42, 0.33], [s * 0.12, 0.26, 0.18], [s * 0.12, 0.27, -0.2], [s * 0.11, 0.7, -0.3]]);
      tube([[s * 0.1, 0.34, -0.2], [s * 0.1, WR, zR]], 0.02); B.rod(chrome, [s * 0.125, WR + 0.03, zR + 0.02], [s * 0.125, 0.7, zR + 0.16], 0.014); B.rod(black, [s * 0.125, WR + 0.1, zR + 0.05], [s * 0.125, 0.62, zR + 0.13], 0.03, 12);
      for (let i = 0; i < 9; i++) B.add(chrome, new THREE.TorusGeometry(0.032, 0.0045, 5, 16).rotateX(Math.PI / 2 - 0.23), s * 0.125, WR + 0.12 + i * 0.021, zR + 0.06 + i * 0.0068);
      B.box(paint, 0.05, 0.2, 0.26, s * 0.135, 0.6, -0.2); B.rod(black, [s * 0.1, 0.33, 0.02], [s * 0.27, 0.33, 0.02], 0.014); B.rod(rubber, [s * 0.18, 0.335, 0.02], [s * 0.29, 0.335, 0.02], 0.019);
      B.rod(chrome, [s * 0.11, 0.66, -0.86], [s * 0.2, 0.66, -0.88], 0.007); B.add(std('#c9731c', 0.3), new THREE.SphereGeometry(0.03, 12, 8), s * 0.21, 0.66, -0.88);
    }
    const tank = new THREE.SphereGeometry(1, 36, 24), p = tank.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, Math.sign(x) * Math.pow(Math.abs(x), 0.8) * 0.155 * (1 + 0.22 * z), (y > 0 ? y * 0.135 : Math.max(y, -0.45) * 0.17) + z * 0.035, z * 0.295); }
    tank.computeVertexNormals(); B.add(paint, tank, 0, 0.885, 0.13); B.cyl(chrome, 0.032, 0.032, 0.016, 0, 1.018, 0.16, 0.1, 0, 0, 20);
    for (const s of [-1, 1]) B.box(gold, 0.004, 0.02, 0.24, s * 0.155, 0.9, 0.15, 0, s * 0.1);
    const st = new THREE.Shape(); st.moveTo(-0.72, 0.79); st.bezierCurveTo(-0.7, 0.88, -0.5, 0.86, -0.42, 0.835); st.bezierCurveTo(-0.3, 0.8, -0.22, 0.8, -0.14, 0.86); st.lineTo(-0.13, 0.78); st.lineTo(-0.72, 0.76);
    B.add(seat, new THREE.ExtrudeGeometry(st, { depth: 0.2, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.04, bevelSegments: 4 }).translate(0, 0, -0.1).rotateY(-Math.PI / 2));
    B.box(eng, 0.2, 0.22, 0.34, 0, 0.38, 0.03); B.cyl(eng, 0.12, 0.12, 0.24, 0, 0.36, 0.1, 0, 0, Math.PI / 2, 26); B.cyl(chrome, 0.095, 0.1, 0.27, 0, 0.36, 0.1, 0, 0, Math.PI / 2, 26); B.cyl(eng, 0.085, 0.085, 0.25, 0, 0.42, -0.1, 0, 0, Math.PI / 2, 22);
    for (let i = 0; i < 10; i++) B.box(i > 7 ? eng : alu, i > 7 ? 0.13 : 0.185, 0.009, i > 7 ? 0.14 : 0.19, 0, 0.5 + i * 0.022, 0.12 + i * 0.002, -0.08); B.cyl(eng, 0.055, 0.055, 0.2, 0, 0.6, 0.12, -0.08);
    tube([[-0.05, 0.66, 0.2], [-0.09, 0.62, 0.33], [-0.125, 0.4, 0.36], [-0.15, 0.24, 0.2], [-0.16, 0.24, -0.15]], 0.021, chrome); B.rod(chrome, [-0.165, 0.24, -0.12], [-0.175, 0.3, -0.92], 0.034, 18, 0.045); B.cyl(rubber, 0.022, 0.022, 0.01, -0.175, 0.302, -0.928, Math.PI / 2);
    B.cyl(black, 0.05, 0.05, 0.1, 0.02, 0.68, -0.02, Math.PI / 2, 0, 0, 16);
    const fender = (parentB, zc, a0, a1, r) => { const g = new THREE.TorusGeometry(r, 0.075, 8, 26, a1 - a0); g.scale(1, 1, 1.05); g.rotateZ(a0); g.rotateY(-Math.PI / 2); parentB.add(paint, g, 0, WR, zc); };
    fender(B, zR, 1.35, 3.3, WR + 0.012);
    B.box(black, 0.1, 0.09, 0.05, 0, 0.71, -1.03); B.box(red, 0.085, 0.07, 0.03, 0, 0.71, -1.058); B.box(std('#d9d3b8', 0.6), 0.2, 0.13, 0.006, 0, 0.55, -1.07, 0.2);
    B.build(this.body);
    { const K = new Batch(); K.rod(chrome, [0, 0, 0], [0.12, -0.26, -0.07], 0.011); this.kick = new THREE.Group(); K.build(this.kick); this.kick.position.set(0.12, 0.3, -0.05); this.body.add(this.kick); }
    this.rw = wheel(this.body, 0.075); this.rw.position.set(0, WR, zR);
    this.fork = new THREE.Group(); const rake = 0.44, hp = [0, 0.86, 0.4]; this.fork.position.set(...hp); this.fork.rotation.x = -rake; this.body.add(this.fork);
    this.ft = new THREE.Group(); this.fork.add(this.ft);
    const F = new Batch(), len = 0.68;
    for (const s of [-1, 1]) { F.rod(chrome, [s * 0.095, 0.1, 0.05], [s * 0.095, -0.38, 0.05], 0.017, 12); F.rod(alu, [s * 0.095, -0.3, 0.05], [s * 0.095, -len + 0.06, 0.05], 0.026, 12); F.tube(chrome, [[s * 0.03, 0.12, 0.04], [s * 0.12, 0.2, 0.03], [s * 0.26, 0.23, -0.05], [s * 0.38, 0.2, -0.17]], 0.0115, 20, 8); F.rod(rubber, [s * 0.27, 0.227, -0.06], [s * 0.39, 0.197, -0.18], 0.0175, 10); F.rod(alu, [s * 0.29, 0.21, 0.0], [s * 0.4, 0.18, -0.1], 0.006, 6); F.tube(chrome, [[s * 0.25, 0.23, -0.04], [s * 0.3, 0.34, -0.03], [s * 0.36, 0.38, -0.05]], 0.005, 10, 5); F.cyl(black, 0.055, 0.055, 0.018, s * 0.38, 0.4, -0.05, Math.PI / 2 - rake, 0, 0, 20); }
    F.box(alu, 0.24, 0.03, 0.09, 0, 0.09, 0.03); F.box(alu, 0.24, 0.03, 0.09, 0, -0.08, 0.03);
    F.cyl(black, 0.1, 0.06, 0.12, 0, 0.03, 0.15, Math.PI / 2 + rake, 0, 0, 28); F.add(chrome, new THREE.TorusGeometry(0.1, 0.008, 8, 32), 0, 0.055, 0.205, rake); for (const s of [-1, 1]) { F.cyl(black, 0.042, 0.042, 0.05, s * 0.05, 0.17, 0.05, 1.1, 0, 0, 20); F.cyl(std('#dcdccf', 0.4), 0.037, 0.037, 0.004, s * 0.05, 0.182, 0.026, 1.1, 0, 0, 20); }
    F.build(this.ft);
    this.lens = new THREE.Mesh(new THREE.CircleGeometry(0.093, 28), new THREE.MeshBasicMaterial({ color: '#999' })); this.lens.position.set(0, 0.057, 0.208); this.lens.rotation.x = rake; this.ft.add(this.lens);
    this.fw = wheel(this.ft, 0.12); this.fw.position.set(0, -len + 0.01, 0.05);
    const FF = new Batch(); const fg = new THREE.TorusGeometry(WR + 0.018, 0.07, 8, 22, 1.7); fg.rotateZ(0.95).rotateY(-Math.PI / 2); FF.add(paint, fg, 0, 0, 0); const fgp = FF.build(null); fgp.position.copy(this.fw.position); fgp.rotation.x = rake; this.ft.add(fgp);
    this.body.updateMatrixWorld(true);
    this.dy = 0; const wp = new THREE.Vector3(); this.fw.getWorldPosition(wp); this.dy = WR - wp.y; this.body.position.y = 0;
    this.fw.position.y += this.dy * 0.9; fgp.position.copy(this.fw.position);
    this.light = { p: [0, 0, 0], I: 0, c: [1, 0.93, 0.8], d: [0, 0, 1], w: 0.72 };
    scene.add(this.g); this.sync();
  }
  get top() { return Math.abs(this.v) * 3.6; }
  update(dt, inp) {
    const drive = this.on ? inp : { thr: 0, brake: 0, steer: 0, hand: 0 }, F = [Math.sin(this.yaw), Math.cos(this.yaw)];
    this.thr = damp(this.thr, drive.thr, 8, dt);
    const G = [0, 13.5, 8.6, 6.2, 4.9, 4.1], v = Math.abs(this.v), rl = (g) => (v / WR) * G[g] * 12.9;
    if (this.v > 0.3 && !this.shiftT) { if (rl(this.gear) > 5900 && this.gear < 5) { this.gear++; this.shiftT = 0.22; } else if (this.gear > 1 && rl(this.gear - 1) < 4300 && rl(this.gear) < 2600) this.gear--; } else if (v < 0.5) this.gear = 1;
    this.shiftT = Math.max(0, (this.shiftT || 0) - dt);
    const slipR = 1100 + this.thr * (v < 4 ? 2300 : 500); this.rpm = damp(this.rpm, this.on ? Math.max(slipR, rl(this.gear)) : 0, this.shiftT ? 5 : 9, dt);
    const torque = this.shiftT ? 0 : 0.42 + 0.58 * Math.exp(-(((this.rpm - 4200) / 2300) ** 2));
    let a = this.thr * torque * G[this.gear] * 0.5 - Math.sign(this.v) * (0.28 + 0.00138 * v * v + (this.on && !this.thr ? 0.5 : 0)) * Math.min(1, v * 2);
    if (drive.brake) { if (this.v > 0.4) a -= 8.4 * drive.brake; else this.v = damp(this.v, -1.6, 2.5, dt); } else if (this.v < 0 && !drive.thr) a += 2.5;
    if (drive.hand) a -= Math.sign(this.v) * 4.6 * Math.min(1, v);
    const off = this.ground > 0; if (off && v > 9) a -= 2;
    this.v += a * dt; if (Math.abs(this.v) < 0.04 && !this.thr) this.v = 0;
    const mx = lerp(0.62, 0.035, clamp(v / 26)); this.steer = damp(this.steer, drive.steer * mx, v < 3 ? 6 : 4.2, dt);
    const yr = (this.v * Math.tan(this.steer)) / WB, lim = 8.2 / Math.max(v, 1), yaw = clamp(yr, -lim, lim) * (drive.hand && v > 4 ? 1.55 : 1);
    this.slip = damp(this.slip, drive.hand && v > 4 ? -Math.sign(this.steer) * 0.32 * Math.min(1, Math.abs(this.steer) * 9) : 0, 5, dt);
    this.yaw += yaw * dt;
    const want = this.on ? -clamp(Math.atan((this.v * yaw) / 9.81), -0.82, 0.82) : 0.17; this.lean = damp(this.lean, want, 6, dt);
    const px = this.p.x, pz = this.p.z, ang = this.yaw + this.slip * 0.4; this.p.x += Math.sin(ang) * this.v * dt; this.p.z += Math.cos(ang) * this.v * dt;
    let hit = 0; for (const o of [0.55, -0.45]) { const q = { x: this.p.x + F[0] * o, y: this.p.y, z: this.p.z + F[1] * o }, x0 = q.x, z0 = q.z, h = slide(q, 0.3, 1.2, 0.3); if (h > 0) { this.p.x += q.x - x0; this.p.z += q.z - z0; hit = Math.max(hit, h); } }
    let bump = 0; if (hit > 0.0005 && v > 0.6) { const real = Math.hypot(this.p.x - px, this.p.z - pz) / Math.max(dt, 1e-4); if (real < v * 0.75) { bump = v - real; this.v = Math.sign(this.v) * -Math.min(real * 0.3, 1.2) * (v > 3 ? 1 : 0); } }
    this.p.y = damp(this.p.y, groundAt(this.p.x, this.p.z), 14, dt);
    this.pitch = damp(this.pitch, clamp(-a * 0.007, -0.05, 0.06), 6, dt); this.spin += (this.v / WR) * dt; this.sync(); return bump;
  }
  sync() {
    this.g.position.copy(this.p); this.g.rotation.set(0, this.yaw + this.slip, 0); this.body.rotation.set(this.pitch, 0, this.lean); this.ft.rotation.y = this.steer + (this.on ? 0 : 0.35);
    this.kick.rotation.x = damp(this.kick.rotation.x, this.on ? 1.35 : 0, 8, 0.016); this.rw.rotation.x = this.fw.rotation.x = this.spin; this.g.updateMatrixWorld(true);
    const p = new THREE.Vector3(0, 0.95, 0.72).applyMatrix4(this.body.matrixWorld), y = this.yaw + this.steer * 0.7; this.light.p = [p.x, p.y, p.z]; this.light.d = [Math.sin(y) * 0.992, -0.12, Math.cos(y) * 0.992]; this.light.I = this.on ? 330 : 0; this.lens.material.color.setScalar(this.on ? 7 : 0.35);
  }
  get rig() {
    this.fork.updateMatrixWorld(true); const inv = this.body.matrixWorld.clone().invert(), g = (s) => { const v = new THREE.Vector3(s * 0.335, 0.212, -0.12).applyMatrix4(this.ft.matrixWorld).applyMatrix4(inv); return [v.x / 0.95, v.y / 0.95, v.z / 0.95]; };
    return { seat: [0, 0.995, -0.4], gripL: g(1), gripR: g(-1), peg: [0.25, 0.36, 0.06], foot: clamp(1 - Math.abs(this.v) / 1.6) };
  }
}
