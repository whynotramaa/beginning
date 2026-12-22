import { GARDEN, FRONT_Z, LIMIT, gardenSdf, clamp } from './layout.js';

const CELL = 8;
const grid = new Map();
const key = (i, j) => i * 4096 + j;
let stamp = 0;

function insert(c, x0, x1, z0, z1) {
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const k = key(i, j);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(c);
    }
  c.on = true;
  c.s = 0;
  return c;
}
export const addBox = (x, y0, z, w, h, d, mat = 'stone') =>
  insert({ x0: x - w / 2, x1: x + w / 2, y0, y1: y0 + h, z0: z - d / 2, z1: z + d / 2, mat }, x - w / 2, x + w / 2, z - d / 2, z + d / 2);
export const addPost = (x, z, r, h, mat = 'wood') => insert({ x, z, r, y0: 0, y1: h, mat, round: true }, x - r, x + r, z - r, z + r);

function* near(x0, x1, z0, z1) {
  const s = ++stamp;
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const l = grid.get(key(i, j));
      if (l) for (const c of l) if (c.on && c.s !== s) { c.s = s; yield c; }
    }
}

export function groundAt(x, z) {
  if (gardenSdf(x, z) < 0) return GARDEN.h * clamp((GARDEN.rx - 0.2 - Math.abs(x - GARDEN.x)) / 1.5);
  if (Math.abs(x) < 9 && z < FRONT_Z + 5.5 && z > FRONT_Z) return 0.45;
  if (Math.abs(x) < 3 && z < FRONT_Z + 6.7 && z > FRONT_Z) return 0.45 * clamp((FRONT_Z + 6.7 - z) / 1.2);
  return 0;
}
export function floorAt(x, z, y) {
  let h = groundAt(x, z);
  for (const c of near(x - 0.1, x + 0.1, z - 0.1, z + 0.1)) {
    if (c.y1 > y + 0.42 || c.y1 <= h) continue;
    if (c.round ? Math.hypot(x - c.x, z - c.z) < c.r : x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) h = c.y1;
  }
  return h;
}

export function slide(p, r, height = 1.7, step = 0.42) {
  let hit = 0;
  for (let it = 0; it < 2; it++)
    for (const c of near(p.x - r, p.x + r, p.z - r, p.z + r)) {
      if (c.y1 <= p.y + step || c.y0 >= p.y + height) continue;
      let dx, dz, need;
      if (c.round) { dx = p.x - c.x; dz = p.z - c.z; need = r + c.r; }
      else {
        dx = p.x - clamp(p.x, c.x0, c.x1); dz = p.z - clamp(p.z, c.z0, c.z1); need = r;
        if (!dx && !dz) {
          const e = [p.x - c.x0, c.x1 - p.x, p.z - c.z0, c.z1 - p.z], m = Math.min(...e), i = e.indexOf(m);
          if (i < 2) p.x += i ? m + r : -m - r; else p.z += i === 3 ? m + r : -m - r;
          hit = Math.max(hit, 1);
          continue;
        }
      }
      const d = Math.hypot(dx, dz);
      if (d < need && d > 1e-5) { p.x += (dx / d) * (need - d); p.z += (dz / d) * (need - d); hit = Math.max(hit, need - d); }
    }
  p.x = clamp(p.x, LIMIT.x0, LIMIT.x1);
  p.z = clamp(p.z, LIMIT.z0, LIMIT.z1);
  return hit;
}

export function raycast(o, d, max) {
  let best = { t: max, mat: null, nx: 0, ny: 1, nz: 0 };
  if (d.y < 0) { const t = -o.y / d.y; if (t >= 0 && t < best.t) best = { t, mat: 'ground', nx: 0, ny: 1, nz: 0 }; }
  const steps = Math.ceil(max / 24);
  for (let s = 0; s < steps; s++) {
    const a = (max * s) / steps, b = (max * (s + 1)) / steps;
    if (a > best.t) break;
    const xa = o.x + d.x * a, xb = o.x + d.x * b, za = o.z + d.z * a, zb = o.z + d.z * b;
    for (const c of near(Math.min(xa, xb), Math.max(xa, xb), Math.min(za, zb), Math.max(za, zb))) {
      if (c.round) {
        const px = o.x - c.x, pz = o.z - c.z, A = d.x * d.x + d.z * d.z, B = px * d.x + pz * d.z, C = px * px + pz * pz - c.r * c.r, q = B * B - A * C;
        if (q < 0 || A < 1e-9) continue;
        const t = (-B - Math.sqrt(q)) / A, y = o.y + d.y * t;
        if (t > 0 && t < best.t && y < c.y1 && y > c.y0) best = { t, mat: c.mat, nx: (px + d.x * t) / c.r, ny: 0, nz: (pz + d.z * t) / c.r };
      } else {
        let t0 = 0, t1 = best.t, ax = -1, sg = 0, ok = true;
        for (const [i, oo, dd, lo, hi] of [[0, o.x, d.x, c.x0, c.x1], [1, o.y, d.y, c.y0, c.y1], [2, o.z, d.z, c.z0, c.z1]]) {
          if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) { ok = false; break; } continue; }
          let u = (lo - oo) / dd, v = (hi - oo) / dd, g = -1;
          if (u > v) { [u, v] = [v, u]; g = 1; }
          if (u > t0) { t0 = u; ax = i; sg = g; }
          if (v < t1) t1 = v;
          if (t0 > t1) { ok = false; break; }
        }
        if (ok && ax >= 0 && t0 < best.t) best = { t: t0, mat: c.mat, nx: ax === 0 ? sg : 0, ny: ax === 1 ? sg : 0, nz: ax === 2 ? sg : 0 };
      }
    }
  }
  return best;
}
