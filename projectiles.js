/* projectiles.js — player lasers, alien shots, and telegraphed boss hazard zones. */
'use strict';
(() => {
  const { CFG, U, Draw, glow, Collision } = INV;
  class ProjectileManager {
    constructor(game) { this.g = game; this.clear(); }
    clear() { this.lasers = []; this.shots = []; this.zones = []; }
    clearHostile() { this.shots = []; this.zones = []; }

    laser(x, y, angle, rapid) {
      if (this.lasers.length > 60) return;
      this.lasers.push({ x, y, vx: Math.cos(angle) * 1150, vy: Math.sin(angle) * 1150, life: 1.05, a: angle, rapid });
    }
    /** kind: orb | bolt | bomb | missile | wave | icicle */
    shot(o) {
      if (this.shots.length > 90) return;
      this.shots.push(Object.assign({ vx: 0, vy: 0, r: 11, dmg: 10, kind: 'orb', color: '#b6ff3a', life: 7, g: 0, hp: 0, t: 0 }, o));
    }
    /** Column (dodge by running) or sweep (dodge by jumping): harmless while `tele` counts down. */
    zone(o) { this.zones.push(Object.assign({ t: 0, tele: 1.2, active: .5, dmg: 14, fired: false, hit: false, color: '#ff4fd8' }, o)); }

    update(dt) {
      const g = this.g, p = g.player, hb = p.hitbox();
      for (const l of this.lasers) {
        l.x += l.vx * dt; l.y += l.vy * dt; l.life -= dt;
        if (l.life <= 0 || l.x > g.camX + CFG.W + 60 || l.y < -60 || l.y > CFG.H) { l.dead = true; continue; }
        if (l.y > CFG.GROUND) { l.dead = true; g.fx.burst(l.x, CFG.GROUND, 3, ['#5ff'], 90); continue; }
        let hit = false;
        for (const s of this.shots)
          if (s.hp > 0 && !s.dead && Math.hypot(s.x - l.x, s.y - l.y) < s.r + 16) {
            if (--s.hp <= 0) { s.dead = true; g.fx.explosion(s.x, s.y, .6); g.audio.play('boom'); g.addScore(25, s.x, s.y); }
            hit = true; break;
          }
        if (!hit) hit = g.enemies.laserHit(l);
        if (!hit && g.boss) hit = g.boss.laserHit(l);
        if (hit) l.dead = true;
      }
      for (const s of this.shots) {
        if (s.dead) continue;
        s.t += dt; s.life -= dt; s.vy += s.g * dt;
        if (s.kind === 'missile') {
          const want = Math.atan2(p.y - 50 - s.y, p.x - s.x), cur = Math.atan2(s.vy, s.vx), sp = Math.hypot(s.vx, s.vy);
          let d = want - cur; d = Math.atan2(Math.sin(d), Math.cos(d));
          const na = cur + U.clamp(d, -s.turn * dt, s.turn * dt);
          s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp;
          if (Math.random() < dt * 40) g.fx.emit(s.x, s.y, -s.vx * .2, -s.vy * .2, .4, 8, '#ff9a3a');
        }
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.life <= 0 || s.x < g.camX - 120 || s.y > CFG.H + 80) { s.dead = true; continue; }
        if (s.kind === 'wave') {
          s.y = CFG.GROUND;
          if (p.vulnerable() && Collision.rects(hb, { x: s.x - 16, y: CFG.GROUND - 44, w: 32, h: 44 })) { p.hurt(s.dmg); s.dead = true; }
          continue;
        }
        if (s.y > CFG.GROUND - 6 && s.kind !== 'bolt' && !Collision.pitAt(g.level, s.x)) {
          s.dead = true;
          if (s.kind === 'bomb' || s.kind === 'missile') {
            g.fx.explosion(s.x, CFG.GROUND - 10, .8); g.audio.play('boom');
            if (p.vulnerable() && Collision.circleRect(s.x, CFG.GROUND - 20, 52, hb)) p.hurt(s.dmg);
          } else if (s.kind === 'icicle') { g.fx.burst(s.x, CFG.GROUND - 8, 12, ['#dff', '#8cf'], 200); g.audio.play('clank'); }
          else g.fx.burst(s.x, CFG.GROUND - 4, 5, [s.color], 120);
          continue;
        }
        if (p.vulnerable() && Collision.circleRect(s.x, s.y, s.r * .75, hb)) {
          p.hurt(s.dmg); s.dead = true; g.fx.burst(s.x, s.y, 8, [s.color], 200);
        }
      }
      for (const z of this.zones) {
        z.t += dt;
        if (!z.fired && z.t >= z.tele) { z.fired = true; g.audio.play('beam'); g.fx.shake(7); }
        if (z.fired && !z.hit && z.t < z.tele + z.active && p.vulnerable()) {
          const inCol = z.type === 'column' && Math.abs(p.x - z.x) < z.w / 2 + 8;
          const inSweep = z.type === 'sweep' && hb.y + hb.h > CFG.GROUND - z.h;
          if (inCol || inSweep) { z.hit = true; p.hurt(z.dmg); }
        }
      }
      this.lasers = this.lasers.filter(l => !l.dead);
      this.shots = this.shots.filter(s => !s.dead);
      this.zones = this.zones.filter(z => z.t < z.tele + z.active);
    }

    draw(c) {
      const g = this.g;
      for (const z of this.zones) this.drawZone(c, z, g);
      for (const l of this.lasers) {
        const col = l.rapid ? '#ffd84a' : '#3df2ff', dx = Math.cos(l.a), dy = Math.sin(l.a);
        glow(c, l.x, l.y, 24, col, .8);
        Draw.line(c, l.x - dx * 34, l.y - dy * 34, l.x, l.y, col, 6);
        Draw.line(c, l.x - dx * 28, l.y - dy * 28, l.x, l.y, '#fff', 2.5);
      }
      for (const s of this.shots) {
        const a = Math.atan2(s.vy, s.vx);
        c.save(); c.translate(s.x, s.y);
        if (s.kind === 'orb') {
          glow(c, 0, 0, s.r * 2.6, s.color, .9);
          Draw.ellipse(c, 0, 0, s.r + Math.sin(s.t * 18) * 1.5, s.r, s.color); Draw.ellipse(c, -2, -2, s.r * .5, s.r * .5, '#fff');
        } else if (s.kind === 'bolt') {
          glow(c, 0, 0, 26, s.color, .8); c.rotate(a);
          Draw.line(c, -20, 0, 12, 0, s.color, 8); Draw.line(c, -14, 0, 10, 0, '#fff', 3);
        } else if (s.kind === 'bomb') {
          glow(c, 0, 0, 28, '#ff5a3a', .4 + .4 * Math.sin(s.t * 20)); c.rotate(s.t * 4);
          Draw.ellipse(c, 0, 0, s.r, s.r, '#2b2340', '#ff8a5a', 3);
          for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); Draw.poly(c, [-4, -s.r, 0, -s.r - 7, 4, -s.r], '#ff8a5a'); }
          Draw.ellipse(c, 0, 0, 4, 4, '#ffd');
        } else if (s.kind === 'missile') {
          c.rotate(a); glow(c, -18, 0, 20, '#ffae3a', .9);
          Draw.poly(c, [18, 0, 6, -7, -16, -7, -16, 7, 6, 7], '#cfd6ea', '#3a3f5c', 2);
          Draw.poly(c, [-16, -7, -24, -14, -8, -7], '#ff4f6d'); Draw.poly(c, [-16, 7, -24, 14, -8, 7], '#ff4f6d');
          Draw.ellipse(c, 6, 0, 3, 3, '#ff2d55');
        } else if (s.kind === 'wave') {
          glow(c, 0, -18, 52, s.color, .8);
          for (let i = 0; i < 3; i++) {
            const h = 46 - i * 12, o = i * 13;
            Draw.poly(c, [o - 14, 0, o - 18, -h * .5, o - 8 + Math.sin(s.t * 20 + i) * 4, -h, o + 8, -h * .4, o + 14, 0], i ? s.color : '#fff');
          }
        } else if (s.kind === 'icicle') {
          Draw.poly(c, [-11, -26, 11, -26, 0, 22], '#bfeaff', '#fff', 2); glow(c, 0, 0, 30, '#6cf', .4);
        }
        c.restore();
      }
    }
    drawZone(c, z, g) {
      const tele = !z.fired, k = tele ? z.t / z.tele : 1 - (z.t - z.tele) / z.active;
      const blink = .35 + .3 * Math.sin(z.t * 22);
      c.save();
      if (z.type === 'column') {
        const x = z.x - z.w / 2, top = z.top || 0;
        if (tele) {
          c.globalAlpha = .12 + .16 * k; c.fillStyle = z.color; c.fillRect(x, top, z.w, CFG.GROUND - top);
          c.globalAlpha = blink + .3; c.setLineDash([14, 10]); c.lineDashOffset = -z.t * 60;
          c.strokeStyle = z.color; c.lineWidth = 3; c.strokeRect(x, top, z.w, CFG.GROUND - top); c.setLineDash([]);
        } else {
          c.globalAlpha = Math.min(1, k * 1.6); c.fillStyle = z.color; c.fillRect(x, top, z.w, CFG.GROUND - top);
          c.fillStyle = '#fff'; c.fillRect(z.x - z.w * .28, top, z.w * .56, CFG.GROUND - top);
          glow(c, z.x, CFG.GROUND, z.w * 1.5, z.color, 1);
        }
      } else {
        const y = CFG.GROUND - z.h, x = g.camX;
        if (tele) {
          c.globalAlpha = .12 + .2 * k; c.fillStyle = z.color; c.fillRect(x, y, CFG.W, z.h);
          c.globalAlpha = blink + .3; Draw.line(c, x, y, x + CFG.W, y, z.color, 2);
        } else {
          c.globalAlpha = Math.min(1, k * 1.6); c.fillStyle = z.color; c.fillRect(x, y, CFG.W, z.h);
          c.fillStyle = '#fff'; c.fillRect(x, y + z.h * .25, CFG.W, z.h * .5);
        }
      }
      c.restore();
      if (tele && z.hint) {
        const p = g.player;
        c.font = '800 24px Orbitron, "Trebuchet MS", sans-serif'; c.textAlign = 'center';
        c.lineWidth = 5; c.strokeStyle = '#060818'; c.strokeText(z.hint, p.x, p.y - 138);
        c.fillStyle = z.t * 6 % 2 < 1 ? '#ffe14a' : '#fff'; c.fillText(z.hint, p.x, p.y - 138);
      }
    }
  }
  INV.ProjectileManager = ProjectileManager;
})();
