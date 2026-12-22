import * as THREE from 'three';
import { Batch } from './batch.js';
import { std } from './gate.js';
import { damp, clamp, rng } from './layout.js';
import { raycast, slide } from './physics.js';

const ZONES = [[2, 118, 26], [-1, 74, 24], [0, 40, 16], [0, -20, 18], [-18, -44, 18], [26, -46, 18], [-42, -92, 26], [58, -96, 26], [8, -122, 30], [-95, -90, 34], [112, -90, 34], [8, -160, 24]];
function model() {
  const B = new Batch(), sh = std('#2b2e31', 0.35, 0.3), dk = std('#0f1011', 0.6, 0.3), al = std('#8b8f93', 0.35, 0.8), g = new THREE.Group();
  const s = new THREE.SphereGeometry(1, 28, 18), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, Math.sign(x) * Math.abs(x) ** 0.75 * 0.135, y * 0.062 * (y > 0 ? 1.25 : 1), Math.sign(z) * Math.abs(z) ** 0.8 * 0.235); } s.computeVertexNormals(); B.add(sh, s);
  B.box(dk, 0.13, 0.05, 0.2, 0, 0.055, -0.05); B.cyl(al, 0.012, 0.012, 0.06, 0, 0.1, -0.12); B.cyl(dk, 0.04, 0.04, 0.012, 0, 0.135, -0.12, 0, 0, 0, 20);
  B.cyl(al, 0.03, 0.03, 0.03, 0, -0.065, 0.14); B.add(dk, new THREE.SphereGeometry(0.052, 20, 14), 0, -0.105, 0.15); B.cyl(al, 0.024, 0.024, 0.02, 0, -0.105, 0.2, Math.PI / 2, 0, 0, 18);
  B.box(dk, 0.05, 0.055, 0.24, 0, -0.11, -0.02); B.rod(dk, [0, -0.115, 0.08], [0, -0.115, 0.4], 0.0085); B.cyl(dk, 0.015, 0.015, 0.05, 0, -0.115, 0.4, Math.PI / 2);
  const rot = [], blur = new THREE.MeshBasicMaterial({ color: '#0a0b0c', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false });
  for (const x of [-1, 1]) for (const z of [-1, 1]) { B.rod(sh, [x * 0.09, 0.01, z * 0.1], [x * 0.36, 0.05, z * 0.32], 0.016, 8); B.cyl(al, 0.026, 0.03, 0.055, x * 0.36, 0.07, z * 0.32, 0, 0, 0, 16); B.rod(dk, [x * 0.34, 0.04, z * 0.3], [x * 0.35, -0.14, z * 0.3], 0.008, 6); const r = new THREE.Group(), b = new Batch(); b.box(dk, 0.36, 0.004, 0.026, 0, 0, 0, 0.12); b.build(r, false); const d = new THREE.Mesh(new THREE.CircleGeometry(0.185, 28).rotateX(-Math.PI / 2), blur); r.add(d); r.position.set(x * 0.36, 0.105, z * 0.32); g.add(r); rot.push(r); }
  B.build(g); const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 6, 1) })); eye.position.set(0, -0.105, 0.212); g.add(eye);
  const nav = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 0.3, 0.2) })); nav.position.set(0, 0.02, -0.24); g.add(nav); g.scale.setScalar(1.35);
  return { g, rot, eye, nav };
}

export class Drones {
  constructor(scene) { this.scene = scene; this.r = rng(9); this.list = ZONES.map((z) => { const m = model(); scene.add(m.g); return { m, z, p: new THREE.Vector3(), v: new THREE.Vector3(), goal: new THREE.Vector3() }; }); this.reset(); }
  reset() { for (const d of this.list) { Object.assign(d, { hp: 100, dead: false, alert: 0, t: this.r() * 3, cool: 2, burst: 0, yaw: this.r() * 6, seen: false, fall: 0, down: false }); d.p.set(d.z[0], 5 + this.r() * 3, d.z[1]); d.v.set(0, 0, 0); d.goal.copy(d.p); d.m.g.visible = true; d.m.g.rotation.set(0, 0, 0); d.m.eye.visible = d.m.nav.visible = true; } }
  get alive() { return this.list.filter((d) => !d.dead).length; }
  hitTest(a, dir, len) { let best = null; for (const d of this.list) { if (d.dead) continue; const o = d.p.clone().sub(a), t = clamp(o.dot(dir), 0, len), q = o.addScaledVector(dir, -t); if (Math.hypot(q.x, q.y * 1.7, q.z) < 0.46 && (!best || t < best.t)) best = { t, d }; } return best; }
  damage(d, k, dir) { d.hp -= k; d.alert = 1; d.v.addScaledVector(dir, 1.6); d.t = 0; if (d.hp <= 0 && !d.dead) { d.dead = true; d.spin = [(this.r() - 0.5) * 9, (this.r() - 0.5) * 14, (this.r() - 0.5) * 9]; d.m.eye.visible = d.m.nav.visible = false; return true; } return false; }
  noise(p, R) { for (const d of this.list) if (!d.dead && d.p.distanceTo(p) < R) d.alert = Math.max(d.alert, 0.55); }
  update(dt, time, target, ctx) {
    for (const d of this.list) {
      const g = d.m.g;
      if (d.dead) {
        if (d.down) { if (d.fall < 9) { d.fall += dt; if (Math.random() < dt * 9) ctx.smoke(d.p); } continue; }
        d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); g.rotation.x += d.spin[0] * dt; g.rotation.y += d.spin[1] * dt; g.rotation.z += d.spin[2] * dt; if (Math.random() < dt * 40) ctx.smoke(d.p); const q = { x: d.p.x, y: d.p.y, z: d.p.z }; slide(q, 0.35, 0.3, 0); d.p.x = q.x; d.p.z = q.z;
        if (d.p.y < 0.2) { d.p.y = 0.2; d.down = true; ctx.crash(d.p); } g.position.copy(d.p); for (const r of d.m.rot) r.rotation.y += dt * 12; continue;
      }
      const to = target.p.clone().sub(d.p), dist = to.length(); to.multiplyScalar(1 / dist); d.t -= dt; d.look = (d.look || 0) - dt;
      if (d.look <= 0) { d.look = 0.18 + this.r() * 0.1; d.seen = !target.dead && dist < 85 && raycast(d.p, to, dist - 0.6).mat === null; }
      const vis = (target.prone ? 26 : target.crouch ? 42 : 60) * (target.light ? 1.3 : 1); if (d.seen && dist < vis) d.alert = Math.min(1, d.alert + dt * clamp(1.5 - dist / vis, 0.25, 1.4)); else d.alert = Math.max(0, d.alert - dt * 0.09);
      const hot = d.alert > 0.75;
      if (d.t <= 0) {
        if (hot) { const a = Math.atan2(d.p.x - target.p.x, d.p.z - target.p.z) + (this.r() - 0.5) * 1.5, R = 13 + this.r() * 11; d.goal.set(target.p.x + Math.sin(a) * R, target.p.y + 3 + this.r() * 5, target.p.z + Math.cos(a) * R); d.t = 1.3 + this.r() * 1.8; }
        else if (d.alert > 0.4) { d.goal.copy(target.p); d.goal.y = 7; d.t = 2; } else { const a = this.r() * 6.283, R = this.r() * d.z[2]; d.goal.set(d.z[0] + Math.sin(a) * Math.min(R, Math.abs(d.z[0]) < 4 && d.z[1] > 12 ? 3.5 : R), 4.5 + this.r() * 4, d.z[1] + Math.cos(a) * R); d.t = 4 + this.r() * 4; }
      }
      const want = d.goal.clone().sub(d.p), L = want.length(), sp = hot ? 8 : 3; want.multiplyScalar((Math.min(1, L / 3) * sp) / Math.max(L, 0.01)); const ax = want.x - d.v.x, az = want.z - d.v.z; d.v.x = damp(d.v.x, want.x, 1.7, dt); d.v.y = damp(d.v.y, want.y, 2.2, dt); d.v.z = damp(d.v.z, want.z, 1.7, dt); d.p.addScaledVector(d.v, dt); const q = { x: d.p.x, y: d.p.y - 0.3, z: d.p.z }; if (slide(q, 0.7, 0.6, 0) > 0) { d.p.x = q.x; d.p.z = q.z; d.goal.y += 0.6; } d.p.y = Math.max(d.p.y, 1.6);
      const yw = hot || d.alert > 0.4 ? Math.atan2(to.x, to.z) : Math.atan2(d.v.x, d.v.z); let dy = ((yw - d.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; d.yaw += clamp(dy, -3.2 * dt, 3.2 * dt); const s = Math.sin(d.yaw), c = Math.cos(d.yaw), f = clamp((ax * s + az * c) * 0.07, -0.42, 0.42), l = clamp((ax * c - az * s) * 0.07, -0.42, 0.42);
      g.rotation.order = 'YXZ'; g.rotation.set(damp(g.rotation.x, f + (hot ? 0.1 : 0), 5, dt), d.yaw, damp(g.rotation.z, -l, 5, dt)); g.position.copy(d.p); g.position.y += Math.sin(time * 2 + d.z[0]) * 0.05; for (const r of d.m.rot) r.rotation.y += dt * 70;
      d.m.eye.material.color.setRGB(...(hot ? [9, 0.4, 0.2] : d.alert > 0.35 ? [7, 4, 0.3] : [0.2, 5, 1])); d.m.nav.visible = (time * 1.1 + d.z[1]) % 1 < 0.12;
      d.cool -= dt; if (hot && d.seen && Math.abs(dy) < 0.25 && d.cool <= 0) { if (!d.burst) d.burst = 3 + ((this.r() * 3) | 0); d.burst--; d.cool = d.burst ? 0.13 : 1.5 + this.r() * 1.5; const o = d.p.clone(); o.y -= 0.15; o.x += s * 0.5; o.z += c * 0.5; const e = 0.017 + target.speed * 0.0045, a = target.p.clone().addScaledVector(target.v, dist / 420).sub(o).normalize(); a.x += (this.r() - 0.5) * e * 2; a.y += (this.r() - 0.5) * e * 2; a.z += (this.r() - 0.5) * e * 2; ctx.shoot(o, a.normalize(), dist); }
    }
  }
}
