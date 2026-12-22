export const GATE_Z = 0;
export const FRONT_Z = -70;
export const GARDEN = { x: 3, z: -54, rx: 24, rz: 6.4, h: 0.7 };
export const LIMIT = { x0: -185, x1: 185, z0: -205, z1: 252 };

const box = (x, z, hx, hz) => ({ x, z, hx, hz });
export const ROADS = [
  box(0, 135, 5, 130), box(0, 4, 10, 10), box(0, -22, 5, 24),
  box(3, -54, 34, 14.5), box(-37, -50, 9, 3.5), box(48, -50, 14, 3.5),
  box(-42, -83, 3.5, 40), box(58, -83, 3.5, 40), box(8, -122, 53, 3.5),
  box(-100, -90, 60, 3.5), box(115, -90, 60, 3.5), box(8, -165, 3.5, 45),
];
export const BLOCKS = [
  { x: -92, z: -72, w: 44, d: 13, f: 3 }, { x: -92, z: -109, w: 44, d: 13, f: 3 },
  { x: 108, z: -72, w: 44, d: 13, f: 3 }, { x: 108, z: -109, w: 44, d: 13, f: 3 },
  { x: -28, z: -150, w: 40, d: 13, f: 2 }, { x: 45, z: -150, w: 40, d: 13, f: 2 },
];

const K = 2.5;
const smin = (a, b) => { const h = Math.max(K - Math.abs(a - b), 0) / K; return Math.min(a, b) - h * h * K * 0.25; };
export function gardenSdf(x, z) {
  const px = (x - GARDEN.x) / GARDEN.rx, pz = (z - GARDEN.z) / GARDEN.rz;
  const k0 = Math.hypot(px, pz), k1 = Math.hypot(px / GARDEN.rx, pz / GARDEN.rz);
  return k1 < 1e-6 ? -GARDEN.rz : (k0 * (k0 - 1)) / k1;
}
export function roadSdf(x, z) {
  let d = 1e3;
  for (const r of ROADS) {
    const dx = Math.abs(x - r.x) - r.hx, dz = Math.abs(z - r.z) - r.hz;
    d = smin(d, Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0));
  }
  return Math.max(d, -gardenSdf(x, z));
}
export const roadGlsl = `
float smin_(float a,float b){float h=max(${K.toFixed(1)}-abs(a-b),0.)/${K.toFixed(1)};return min(a,b)-h*h*${(K / 4).toFixed(4)};}
float box_(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return length(max(d,0.))+min(max(d.x,d.y),0.);}
float garden_(vec2 p){vec2 r=vec2(${GARDEN.rx.toFixed(2)},${GARDEN.rz.toFixed(2)});vec2 q=(p-vec2(${GARDEN.x.toFixed(2)},${GARDEN.z.toFixed(2)}))/r;float a=length(q),b=length(q/r);return a*(a-1.)/max(b,1e-5);}
float road_(vec2 p){float d=1e3;
${ROADS.map((r) => `d=smin_(d,box_(p,vec2(${r.x.toFixed(2)},${r.z.toFixed(2)}),vec2(${r.hx.toFixed(2)},${r.hz.toFixed(2)})));`).join('\n')}
return max(d,-garden_(p));}`;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
