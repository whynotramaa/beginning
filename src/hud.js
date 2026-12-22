import { roadSdf, LIMIT, BLOCKS, FRONT_Z } from './layout.js';

const $ = (i) => document.getElementById(i);
export class Hud {
  constructor() {
    const S = 1.6, w = Math.floor((LIMIT.x1 - LIMIT.x0) * S), h = Math.floor((LIMIT.z1 - LIMIT.z0) * S), c = (this.map = document.createElement('canvas')), g = c.getContext('2d'); this.S = S; c.width = w; c.height = h; const im = g.createImageData(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const d = roadSdf(LIMIT.x0 + i / S, LIMIT.z0 + j / S), q = d < 0 ? [118, 122, 126] : d < 0.7 ? [70, 76, 72] : [34, 44, 36]; im.data.set([...q, 255], (j * w + i) * 4); }
    g.putImageData(im, 0, 0); g.fillStyle = '#c08a4a'; const R = (x, z, a, b) => g.fillRect((x - a / 2 - LIMIT.x0) * S, (z - b / 2 - LIMIT.z0) * S, a * S, b * S); R(7, FRONT_Z - 6.7, 78, 13.4); for (const b of BLOCKS) R(b.x, b.z, b.w, b.d); g.fillStyle = '#d9c385'; R(0, 0, 370, 0.8);
    this.mm = $('mini'); this.mg = this.mm.getContext('2d'); this.cp = $('compass').getContext('2d'); this.last = {};
  }
  set(id, v) { if (this.last[id] !== v) { this.last[id] = v; $(id).textContent = v; } }
  cls(id, c, on) { const k = id + c; if (this.last[k] !== on) { this.last[k] = on; $(id).classList.toggle(c, on); } }
  feed(t) { const d = document.createElement('div'); d.textContent = t; $('feed').prepend(d); setTimeout(() => d.remove(), 4500); while ($('feed').children.length > 4) $('feed').lastChild.remove(); }
  mark(kill) { const m = $('hitmark'); m.className = kill ? 'kill' : ''; void m.offsetWidth; m.classList.add('on'); }
  hurt(a) { const d = $('dir'); d.style.setProperty('--a', `${a}rad`); d.classList.remove('on'); void d.offsetWidth; d.classList.add('on'); }
  update(s) {
    const g = this.mg, W = this.mm.width, z = 1.15; g.fillStyle = '#1c241d'; g.fillRect(0, 0, W, W); g.save(); g.translate(W / 2, W / 2); g.rotate(s.yaw); g.scale(z, z); g.drawImage(this.map, -(s.x - LIMIT.x0) * this.S, -(s.z - LIMIT.z0) * this.S);
    const dot = (x, y, c, r) => { g.fillStyle = c; g.beginPath(); g.arc((x - s.x) * this.S, (y - s.z) * this.S, r, 0, 7); g.fill(); }; dot(s.bike.x, s.bike.z, '#6fd0ff', 3.2); for (const c of s.crates) if (!c.used) dot(c.x, c.z, '#ffd66b', 2.8); for (const d of s.drones) if (!d.dead && (d.alert > 0.4 || Math.hypot(d.p.x - s.x, d.p.z - s.z) < 28)) dot(d.p.x, d.p.z, '#ff5a48', 3.2); g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W / 2, W / 2 - 8); g.lineTo(W / 2 + 5.5, W / 2 + 6); g.lineTo(W / 2, W / 2 + 3); g.lineTo(W / 2 - 5.5, W / 2 + 6); g.fill();
    const c = this.cp, cw = c.canvas.width, deg = ((-s.yaw * 57.2958) % 360 + 360) % 360; c.clearRect(0, 0, cw, 44); c.textAlign = 'center'; c.fillStyle = c.strokeStyle = '#fff'; for (let a = -75; a <= 75; a += 5) { const v = Math.round((deg + a) / 5) * 5, x = cw / 2 + (v - deg) * (cw / 150), m = ((v % 360) + 360) % 360; c.globalAlpha = 1 - Math.abs(x - cw / 2) / (cw / 2); if (m % 15 === 0) { c.font = m % 90 ? '18px system-ui' : '600 24px system-ui'; c.fillText({ 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[m] ?? m, x, 40); } c.fillRect(x - 0.75, 2, 1.5, m % 15 ? 7 : 12); } c.globalAlpha = 1;
  }
}
