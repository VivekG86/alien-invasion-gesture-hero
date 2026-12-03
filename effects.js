/* effects.js — pooled particles, shockwave rings, floating text, screen shake and flashes. */
'use strict';
(() => {
  const { U, glow } = INV, MAX = 420;
  class Effects {
    constructor() { this.pool = []; for (let i = 0; i < MAX; i++) this.pool.push({ on: false }); this.clear(); }
    clear() {
      this.pool.forEach(p => { p.on = false; });
      this.rings = []; this.texts = []; this.next = 0; this.shakeAmt = 0; this.flashA = 0; this.flashC = '#fff';
    }
    emit(x, y, vx, vy, life, size, color, opt) {
      const p = this.pool[this.next]; this.next = (this.next + 1) % MAX;
      p.on = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = p.max = life; p.size = size; p.color = color;
      p.g = (opt && opt.g) || 0; p.drag = (opt && opt.drag) || 0; p.shape = (opt && opt.shape) || 'glow'; p.rot = U.rand(0, 6);
    }
    burst(x, y, n, colors, speed = 260, opt) {
      for (let i = 0; i < n; i++) {
        const a = U.rand(0, U.TAU), s = U.rand(.2, 1) * speed;
        this.emit(x, y, Math.cos(a) * s, Math.sin(a) * s, U.rand(.25, .8), U.rand(4, 13), U.pick(colors), opt || { drag: 2 });
      }
    }
    explosion(x, y, size = 1, colors = ['#fff3b0', '#ffb347', '#ff5e3a', '#b56bff']) {
      this.burst(x, y, (16 * size) | 0, colors, 260 * Math.sqrt(size), { drag: 2.4 });
      for (let i = 0; i < 6 * size; i++)
        this.emit(x, y, U.rand(-260, 260) * size, U.rand(-380, -60), U.rand(.5, 1.1), U.rand(4, 9), U.pick(['#556', '#889', '#445']), { g: 1100, shape: 'shard' });
      this.ring(x, y, 90 * size, colors[1]);
      this.emit(x, y, 0, 0, .25, 70 * size, '#ffffff');
      this.shake(5 * size);
    }
    ring(x, y, r, color) { if (this.rings.length < 40) this.rings.push({ x, y, r, color, t: 0 }); }
    text(x, y, str, color = '#fff', size = 22) { if (this.texts.length < 40) this.texts.push({ x, y, str, color, size, t: 0 }); }
    shake(a) { this.shakeAmt = Math.min(26, Math.max(this.shakeAmt, a)); }
    flash(color, a) { this.flashC = color; this.flashA = Math.max(this.flashA, a); }
    update(dt) {
      for (const p of this.pool) {
        if (!p.on) continue;
        p.life -= dt; if (p.life <= 0) { p.on = false; continue; }
        p.vy += p.g * dt;
        if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 6;
      }
      for (const r of this.rings) r.t += dt * 2.2;
      this.rings = this.rings.filter(r => r.t < 1);
      for (const t of this.texts) { t.t += dt; t.y -= 55 * dt; }
      this.texts = this.texts.filter(t => t.t < 1);
      this.shakeAmt *= Math.exp(-6 * dt); this.flashA *= Math.exp(-3.5 * dt);
    }
    draw(c) {
      for (const p of this.pool) {
        if (!p.on) continue;
        const k = p.life / p.max;
        if (p.shape === 'shard') {
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = Math.min(1, k * 2);
          INV.Draw.poly(c, [-p.size, -p.size * .5, p.size, 0, -p.size * .3, p.size * .7], p.color); c.restore();
        } else if (p.shape === 'dot') {
          c.globalAlpha = k; INV.Draw.ellipse(c, p.x, p.y, p.size * .5, p.size * .5, p.color); c.globalAlpha = 1;
        } else glow(c, p.x, p.y, p.size * (.5 + k * .8), p.color, k);
      }
      for (const r of this.rings) {
        c.globalAlpha = 1 - r.t;
        INV.Draw.ellipse(c, r.x, r.y, r.r * Math.sqrt(r.t), r.r * Math.sqrt(r.t), null, r.color, 7 * (1 - r.t) + 1);
        c.globalAlpha = 1;
      }
      c.textAlign = 'center';
      for (const t of this.texts) {
        c.globalAlpha = 1 - t.t * t.t; c.font = `800 ${t.size}px Orbitron, "Trebuchet MS", sans-serif`;
        c.lineWidth = 4; c.strokeStyle = 'rgba(4,6,20,.85)'; c.strokeText(t.str, t.x, t.y);
        c.fillStyle = t.color; c.fillText(t.str, t.x, t.y); c.globalAlpha = 1;
      }
    }
    drawFlash(c) {
      if (this.flashA < .02) return;
      c.globalAlpha = Math.min(1, this.flashA); c.fillStyle = this.flashC; c.fillRect(0, 0, INV.CFG.W, INV.CFG.H); c.globalAlpha = 1;
    }
  }
  INV.Effects = Effects;
})();
