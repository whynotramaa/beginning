export class Input {
  constructor(el) {
    Object.assign(this, { k: new Set(), hit: new Set(), dx: 0, dy: 0, fire: false, aim: false, touch: false, mx: 0, my: 0, el, locked: false, on: false });
    addEventListener('keydown', (e) => { if (!this.on) return; if (['Space', 'Tab', 'AltLeft', 'AltRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.hit.add(e.code); this.k.add(e.code); });
    addEventListener('keyup', (e) => this.k.delete(e.code));
    addEventListener('blur', () => { this.k.clear(); this.fire = this.aim = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; this.onlock?.(this.locked); });
    el.addEventListener('mousedown', (e) => { if (!this.on || this.touch) return; if (!this.locked) { this.lock(); if (this.canLock) return; } if (e.button === 0) { this.fire = true; this.hit.add('Fire'); } if (e.button === 2) { this.aim = true; this.aimT = performance.now(); } });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; if (e.button === 2 && this.aim) { this.aim = false; if (performance.now() - this.aimT < 220) this.hit.add('Ads'); } });
    addEventListener('mousemove', (e) => { if (!this.on || this.touch || !(this.locked || !this.canLock)) return; this.dx += e.movementX; this.dy += e.movementY; });
    el.addEventListener('wheel', (e) => { if (this.on) this.hit.add(e.deltaY > 0 ? 'Next' : 'Prev'); }, { passive: true });
    this.canLock = !!el.requestPointerLock;
  }
  lock() { if (this.touch || !this.canLock) return; try { this.el.requestPointerLock()?.catch?.(() => (this.canLock = false)); } catch { this.canLock = false; } }
  has(...c) { return c.some((x) => this.k.has(x)); }
  take(c) { return this.hit.delete(c); }
  end() { this.hit.clear(); this.dx = this.dy = 0; }
  bindTouch(root) {
    this.touch = true; const js = root.querySelector('#stick'), nub = js.firstElementChild; let sid = null, lid = null, lx, ly;
    const mv = (t) => { const b = js.getBoundingClientRect(); let x = (t.clientX - b.x) / b.width * 2 - 1, y = (t.clientY - b.y) / b.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.mx = x; this.my = y; this.far = l > 1.25 && y < -0.7; nub.style.transform = `translate(${x * 36}px,${y * 36}px)`; };
    js.addEventListener('touchstart', (e) => { e.preventDefault(); sid = e.changedTouches[0].identifier; mv(e.changedTouches[0]); }, { passive: false });
    addEventListener('touchmove', (e) => { for (const t of e.changedTouches) { if (t.identifier === sid) mv(t); else if (t.identifier === lid) { this.dx += (t.clientX - lx) * 2.4; this.dy += (t.clientY - ly) * 2.4; lx = t.clientX; ly = t.clientY; } } }, { passive: false });
    const up = (e) => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; this.mx = this.my = 0; this.far = false; nub.style.transform = ''; } if (t.identifier === lid) lid = null; } }; addEventListener('touchend', up); addEventListener('touchcancel', up);
    this.el.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; if (lid === null) { lid = t.identifier; lx = t.clientX; ly = t.clientY; } }, { passive: false });
    root.querySelectorAll('[data-k]').forEach((b) => { const k = b.dataset.k; b.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); if (k === 'Fire') { this.fire = true; const t = e.changedTouches[0]; lid = t.identifier; lx = t.clientX; ly = t.clientY; } else this.k.add(k); this.hit.add(k); }, { passive: false }); const off = () => { if (k === 'Fire') this.fire = false; else this.k.delete(k); }; b.addEventListener('touchend', off); b.addEventListener('touchcancel', off); });
  }
}
