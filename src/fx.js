import * as THREE from 'three';
import { std } from './gate.js';
import { textTexture } from './materials.js';
import { groundAt } from './physics.js';

const N = 900, UP = new THREE.Vector3(0, 0, 1);
export class FX {
  constructor(scene) {
    this.scene = scene; this.n = 0;
    this.pt = Array.from({ length: N }, () => ({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0, gs: 0, c: [1, 1, 1], a: 1, g: 0, dr: 0 }));
    const g = (this.pg = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('col', new THREE.BufferAttribute(new Float32Array(N * 4), 4)); g.setAttribute('sz', new THREE.BufferAttribute(new Float32Array(N), 1));
    this.pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 } }, vertexShader: 'attribute vec4 col;attribute float sz;uniform float h;varying vec4 c;void main(){c=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(sz*h*projectionMatrix[1][1]/max(-m.z,.1),400.);}', fragmentShader: 'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;float a=c.a*smoothstep(1.,.15,r);if(a<.004)discard;gl_FragColor=vec4(c.rgb,a);}' });
    const pts = new THREE.Points(g, this.pm); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);

    const add = (o) => new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, ...o });
    this.tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.009, 0.004, 1, 5).rotateX(Math.PI / 2), add({ color: '#ffffff', opacity: 0.8 }), 48); this.tr.frustumCulled = false; this.tr.count = 0; scene.add(this.tr);
    this.dk = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.09), new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, map: textTexture(64, 64, (c) => { const r = c.createRadialGradient(32, 32, 3, 32, 32, 30); r.addColorStop(0, 'rgba(6,5,5,1)'); r.addColorStop(0.32, 'rgba(18,15,13,.95)'); r.addColorStop(0.5, 'rgba(120,110,100,.55)'); r.addColorStop(1, 'rgba(120,110,100,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); }) }), 120);
    this.dk.frustumCulled = false; this.dk.count = 0; this.dn = 0; scene.add(this.dk);
    this.cs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0045, 0.005, 0.04, 8).rotateX(Math.PI / 2), std('#b98a3c', 0.25, 0.9), 40); this.cs.frustumCulled = false; this.cs.count = 0; this.cl = []; this.ci = 0; scene.add(this.cs);
    const ft = textTexture(128, 128, (c) => { c.translate(64, 64); for (let i = 0; i < 9; i++) { c.rotate(0.7 + Math.random() * 0.3); const l = 26 + Math.random() * 36, r = c.createLinearGradient(0, 0, l, 0); r.addColorStop(0, 'rgba(255,244,210,1)'); r.addColorStop(0.5, 'rgba(255,170,70,.7)'); r.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = r; c.beginPath(); c.moveTo(0, -7); c.lineTo(l, 0); c.lineTo(0, 7); c.fill(); } const r = c.createRadialGradient(0, 0, 0, 0, 0, 26); r.addColorStop(0, 'rgba(255,255,240,1)'); r.addColorStop(1, 'rgba(255,160,60,0)'); c.fillStyle = r; c.fillRect(-64, -64, 128, 128); });
    this.flash = new THREE.Group(); const fm = add({ map: ft, side: THREE.DoubleSide, color: new THREE.Color(5, 4, 3) });
    for (const [w, rx, ry] of [[0.3, 0, 0], [0.4, 0, Math.PI / 2], [0.4, Math.PI / 2, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.8), fm); m.rotation.set(rx, ry, 0); m.position.z = rx || ry ? 0.1 : 0; this.flash.add(m); } this.flash.visible = false;
    this.D = new THREE.Object3D(); this.tracers = [];
  }
  spawn(p, v, o) {
    const q = this.pt[this.n++ % N]; q.p.copy(p); q.v.copy(v); q.life = q.max = o.life; q.s = o.s; q.gs = o.gs || 0; q.c = o.c; q.a = o.a ?? 1; q.g = o.g || 0; q.dr = o.dr ?? 2;
  }
  burst(p, n, k, sp, o) { const v = new THREE.Vector3(); for (let i = 0; i < k; i++) { v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(sp).addScaledVector(n, sp * (0.4 + Math.random() * 0.8)); this.spawn(p, v, { ...o, life: o.life * (0.6 + Math.random() * 0.8), s: o.s * (0.6 + Math.random() * 0.8) }); } }
  impact(p, h, amb) {
    const n = new THREE.Vector3(h.nx, h.ny, h.nz), k = amb, dust = { ground: [0.34, 0.31, 0.27], stone: [0.5, 0.45, 0.38], wood: [0.36, 0.27, 0.18], leaf: [0.2, 0.3, 0.1], metal: [0.3, 0.3, 0.3], glass: [0.6, 0.7, 0.75] }[h.mat] || [0.4, 0.4, 0.4];
    if (h.mat === 'metal') this.burst(p, n, 14, 5, { life: 0.35, s: 0.018, c: [7, 4, 1.5], g: 9, dr: 1 }); else this.burst(p, n, 7, 2.6, { life: 0.7, s: 0.02, c: dust.map((c) => c * 0.5 * k), g: 9, dr: 0.6 });
    this.burst(p, n, 5, 0.8, { life: 0.9, s: 0.1, gs: 0.5, c: dust.map((c) => c * k), a: 0.32, dr: 3, g: -0.15 });
    if (h.mat === 'leaf') return;
    const D = this.D; D.position.copy(p).addScaledVector(n, 0.004); D.quaternion.setFromUnitVectors(UP, n); D.rotateZ(Math.random() * 6); D.scale.setScalar(0.7 + Math.random() * 0.6); D.updateMatrix(); this.dk.setMatrixAt(this.dn++ % 120, D.matrix); this.dk.count = Math.min(this.dn, 120); this.dk.instanceMatrix.needsUpdate = true;
  }
  shell(p, v) { this.cl[this.ci++ % 40] = { p: p.clone(), v: v.clone(), r: Math.random() * 6, w: 18 + Math.random() * 14, b: 0 }; }
  update(dt, tracers) {
    const P = this.pg.attributes.position, C = this.pg.attributes.col, S = this.pg.attributes.sz;
    for (let i = 0; i < N; i++) { const q = this.pt[i]; if (q.life <= 0) { S.array[i] = 0; C.array[i * 4 + 3] = 0; continue; } q.life -= dt; q.v.multiplyScalar(Math.exp(-q.dr * dt)); q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt); if (q.g > 1 && q.p.y < 0.01) { q.p.y = 0.01; q.v.y *= -0.3; } q.s += q.gs * dt; q.p.toArray(P.array, i * 3); const f = Math.max(0, q.life / q.max); C.array.set([...q.c, q.a * f], i * 4); S.array[i] = q.s; }
    P.needsUpdate = C.needsUpdate = S.needsUpdate = true;
    const D = this.D; let n = 0;
    for (const t of tracers) { if (n >= 48 || !t.tracer) continue; const l = Math.min(t.trav, t.len); if (l < 0.5) continue; D.position.copy(t.p).addScaledVector(t.dir, -l / 2); D.quaternion.setFromUnitVectors(UP, t.dir); D.scale.set(t.w, t.w, l); D.updateMatrix(); this.tr.setMatrixAt(n, D.matrix); this.tr.setColorAt(n++, t.col); }
    this.tr.count = n; this.tr.instanceMatrix.needsUpdate = true; if (this.tr.instanceColor) this.tr.instanceColor.needsUpdate = true;
    this.cl.forEach((c, i) => { if (c.b < 4) { c.v.y -= 9.8 * dt; c.p.addScaledVector(c.v, dt); c.r += c.w * dt; const g = groundAt(c.p.x, c.p.z) + 0.006; if (c.p.y < g) { c.p.y = g; c.v.y *= -0.35; c.v.x *= 0.5; c.v.z *= 0.5; c.w *= 0.4; c.b++; } } D.position.copy(c.p); D.rotation.set(c.b > 3 ? 0 : c.r, c.r * 0.7, 0); D.scale.setScalar(1.15); D.updateMatrix(); this.cs.setMatrixAt(i, D.matrix); });
    this.cs.count = this.cl.length; this.cs.instanceMatrix.needsUpdate = true;
  }
}
