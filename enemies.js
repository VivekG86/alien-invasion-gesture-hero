/* enemies.js — alien types, AI, spawning and drawing. */
'use strict';
(() => {
  const { CFG, U, Draw, glow, Collision } = INV;
  /* r = hit radius, cy = centre height above feet, speed = walking speed, touch = contact damage */
  const TYPES = {
    soldier: { hp: 2, w: 36, h: 66, speed: 95, touch: 10, score: 100 },
    crawler: { hp: 1, w: 48, h: 40, speed: 190, touch: 8, score: 120 },
    flyer: { hp: 2, w: 58, h: 44, speed: 150, touch: 10, score: 150, air: 250 },
    robot: { hp: 4, w: 46, h: 82, speed: 85, touch: 12, score: 200 },
    strider: { hp: 6, w: 70, h: 130, speed: 60, touch: 14, score: 300 },
    armored: { hp: 9, w: 70, h: 104, speed: 52, touch: 16, score: 400 },
    drone: { hp: 12, w: 62, h: 62, speed: 120, touch: 10, score: 350, air: 300 }
  };
  const PAL = {
    city: { skin: '#7dff5a', dark: '#1f7a2e', suit: '#6a3bd1', glow: '#9dff4a', eye: '#170a2e' },
    desert: { skin: '#ffb04a', dark: '#8a4212', suit: '#8c2f39', glow: '#ff9a2e', eye: '#2b0a06' },
    ice: { skin: '#8ae6ff', dark: '#22669a', suit: '#3450b8', glow: '#5fe0ff', eye: '#06152e' },
    factory: { skin: '#c8ff3a', dark: '#5a7a10', suit: '#4c5a66', glow: '#b6ff2e', eye: '#1a0606' },
    mother: { skin: '#ff6adf', dark: '#841a78', suit: '#3a1a6e', glow: '#ff4fd8', eye: '#12001f' }
  };
  class EnemyManager {
    constructor(game) { this.g = game; this.clear(); }
    clear() { this.list = []; }
    spawn(type, o = {}) {
      const L = this.g.level, d = TYPES[type];
      const e = {
        type, d, x: o.x || this.g.camX + CFG.W + 60, y: CFG.GROUND, vx: 0, t: U.rand(0, 5), hitT: 0, dead: false,
        hp: Math.ceil(d.hp * L.hpScale), cd: U.rand(1, 2) / L.rate, atk: 0, pal: PAL[L.theme], seed: U.rand(0, 6), minion: !!o.minion, gate: !!o.gate, hop: 0, charge: 0,
        bob: 0, slot: o.slot || 0, anchor: o.anchor || null
      };
      if (d.air) e.y = o.y || U.rand(200, 320);
      if (o.hp) e.hp = o.hp;
      e.max = e.hp;
      e.cy = () => e.d.air ? e.y : e.y - e.d.h * .55;
      this.list.push(e); return e;
    }
    alive(pred) { return this.list.some(e => !e.dead && pred(e)); }
    laserHit(l) {
      for (const e of this.list) {
        if (e.dead) continue;
        const w = e.d.w / 2 + 13, h = e.d.h / 2 + 10;
        if (Math.abs(l.x - e.x) < w && Math.abs(l.y - e.cy()) < h) { this.damage(e, 1, l.x, l.y); return true; }
      }
      return false;
    }
    damage(e, n, x, y) {
      e.hp -= n; e.hitT = .12;
      const armored = e.type === 'armored' || e.type === 'robot' || e.type === 'strider' || e.type === 'drone';
      this.g.audio.play(armored ? 'clank' : 'hit');
      this.g.fx.burst(x, y, 5, ['#fff', e.pal.glow], 170);
      if (!armored) e.x += 5;
      if (e.hp <= 0) this.kill(e);
    }
    kill(e) {
      if (e.dead) return;
      e.dead = true; const g = this.g;
      g.fx.explosion(e.x, e.cy(), e.d.hp > 5 ? 1.5 : .9, ['#fff', e.pal.glow, e.pal.skin, '#ffb347']);
      g.audio.play('boom'); g.kills++; g.addScore(e.d.score, e.x, e.cy() - 20);
      if (!e.minion || Math.random() < .35) {
        const r = Math.random();
        if (g.player.hp < 45 && r < .3) g.level.drop('energy', e.x, e.cy());
        else if (r < .07) g.level.drop('rapid', e.x, e.cy());
        else if (r < .11) g.level.drop('shield', e.x, e.cy());
        else if (r < .18) g.level.drop('energy', e.x, e.cy());
        else g.level.drop('coin', e.x, e.cy());
      }
    }
    killAll() { for (const e of this.list) if (!e.dead) { e.minion = true; this.kill(e); } }

    update(dt) {
      const g = this.g, L = g.level, p = g.player, hb = p.hitbox();
      for (const e of this.list) {
        if (e.dead) continue;
        e.t += dt; e.hitT = Math.max(0, e.hitT - dt); e.cd -= dt; e.atk = Math.max(0, e.atk - dt);
        const ahead = e.x - p.x, sp = e.d.speed * L.speedScale, shoots = p.state !== 'dead' && ahead > 140 && ahead < 980;
        let want = -sp;
        if (e.d.air) this.air(e, dt, p, L, ahead, shoots);
        else {
          if (e.type === 'robot') {
            if (ahead > 0 && ahead < 560) want = ahead < 330 ? -sp * .25 : 0;
            if (shoots && e.cd <= 0) {
              e.cd = U.rand(1.9, 2.7) / L.rate; e.atk = .35; g.audio.play('alien');
              g.shots.shot({ kind: 'bolt', x: e.x - 34, y: e.y - 52, vx: -380 * Math.sqrt(L.speedScale), dmg: L.dmg(9), color: e.pal.glow, r: 12 });
            }
          } else if (e.type === 'strider') {
            if (ahead > 0 && ahead < 480) want = -sp * .2;
            if (shoots && e.cd <= 0) {
              e.cd = U.rand(2.2, 3) / L.rate; e.atk = .4; g.audio.play('alien');
              const T = 1.25, G = 900;
              g.shots.shot({ kind: 'bomb', x: e.x - 20, y: e.y - 120, vx: U.clamp((p.x - e.x) / T, -640, 0), vy: 115 / T - G * T / 2, g: G, r: 12, dmg: L.dmg(11), color: e.pal.glow });
            }
          } else if (e.type === 'armored') {
            e.charge = Math.max(0, e.charge - dt);
            if (e.charge > 0) want = e.charge > .9 ? 0 : -sp * 4;
            else if (ahead > 0 && ahead < 420 && e.cd <= 0) { e.cd = U.rand(3.4, 4.4) / L.rate; e.charge = 1.6; g.audio.play('alien'); }
            else if (shoots && e.cd <= .9 && e.cd > .88) { e.atk = .4; g.audio.play('wave'); g.shots.shot({ kind: 'wave', x: e.x - 40, y: CFG.GROUND, vx: -330, color: e.pal.glow, dmg: L.dmg(9) }); }
          } else if (e.type === 'soldier') {
            if (L.index >= 1 && shoots && ahead > 320 && e.cd <= 0) {
              e.cd = U.rand(2.6, 3.8) / L.rate; e.atk = .3; g.audio.play('alien');
              g.shots.shot({ x: e.x - 24, y: e.y - 44, vx: -300, r: 9, dmg: L.dmg(7), color: e.pal.glow });
            }
          } else if (e.type === 'crawler' && ahead > 0 && ahead < 240) want = -sp * 1.35;
          e.vx += (want - e.vx) * U.ease(6, dt); e.x += e.vx * dt;
          const fy = Collision.enemyFloor(L, e.x - 12);
          e.y += (fy - e.y) * U.ease(12, dt);
          e.hover = !!Collision.pitAt(L, e.x) && fy === CFG.GROUND;
        }
        if (e.x < g.camX - 90 || e.x < p.x - 900) { e.dead = true; continue; }
        if (p.vulnerable() && Collision.rects(hb, { x: e.x - e.d.w * .4, y: e.cy() - e.d.h * .42, w: e.d.w * .8, h: e.d.h * .84 })) {
          p.hurt(L.dmg(e.d.touch)); p.vx = Math.min(p.vx, -40);
          if (e.d.hp <= 2) this.kill(e);            // light aliens are destroyed on impact
        }
      }
      this.list = this.list.filter(e => !e.dead);
    }
    air(e, dt, p, L, ahead, shoots) {
      const g = this.g;
      if (e.type === 'drone' && e.anchor) {          // boss shield generator
        const a = e.anchor();
        const tx = a.x + Math.cos(e.t * .9 + e.slot * Math.PI) * 60, ty = a.y + Math.sin(e.t * 1.4 + e.slot * 2) * 50;
        const ox = e.x; e.x += (tx - e.x) * U.ease(2.5, dt); e.y += (ty - e.y) * U.ease(2.5, dt); e.vx = (e.x - ox) / Math.max(dt, .001);
        if (shoots && e.cd <= 0) { e.cd = U.rand(2.6, 3.6); this.aimed(e, p, L, 300); }
        return;
      }
      const tx = p.x + 360 + Math.sin(e.t * .7 + e.seed) * 210, lim = e.d.speed * L.speedScale * 1.6;
      const ty = 270 + Math.sin(e.t * 1.6 + e.seed * 2) * 75 + (e.charge > 0 ? 150 : 0);
      const leaving = e.t > 34;                      // never outstay: avoids unreachable stragglers
      const vx = leaving ? -260 : U.clamp((tx - e.x) * 1.6, -lim, lim);
      e.vx += (vx - e.vx) * U.ease(4, dt); e.x += e.vx * dt; e.y += (ty - e.y) * U.ease(2.6, dt);
      e.charge = Math.max(0, e.charge - dt);
      if (shoots && e.cd <= 0) {
        e.cd = U.rand(2, 3) / L.rate; e.atk = .3; e.charge = Math.random() < .3 ? .9 : 0;
        this.aimed(e, p, L, 290 * Math.sqrt(L.speedScale));
      }
    }
    aimed(e, p, L, sp) {
      const a = Math.atan2(p.y - 48 - e.y, p.x - e.x);
      this.g.audio.play('alien'); e.atk = .3;
      this.g.shots.shot({ x: e.x, y: e.y + 12, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 9, dmg: L.dmg(8), color: e.pal.glow });
    }

    draw(c) {
      for (const e of this.list) {
        if (e.x > this.g.camX + CFG.W + 120) continue;
        c.save(); c.translate(e.x, e.y); EnemyManager.sprite(c, e); c.restore();
        if (e.hitT > 0) glow(c, e.x, e.cy(), e.d.h * .9, '#ffffff', .75);
        if (e.max > 3 && e.hp < e.max) {
          const y = e.cy() - e.d.h * .5 - 22;
          Draw.round(c, e.x - 28, y, 56, 7, 3, 'rgba(5,8,24,.8)', '#334', 1);
          Draw.round(c, e.x - 27, y + 1, 54 * e.hp / e.max, 5, 2, e.pal.glow);
        }
      }
    }
    static sprite(c, e) {
      const p = e.pal, t = e.t, O = '#0b0718', w = Math.sin(t * 9), s = Math.min(1, Math.abs(e.vx) / 40);
      if (!e.d.air) Draw.ellipse(c, 0, 0, e.d.w * .55, 5, 'rgba(0,0,0,.35)');
      if (e.hover) for (const x of [-10, 10]) { glow(c, x, 4, 18, p.glow, .9); Draw.poly(c, [x - 5, -2, x + 5, -2, x, 14 + Math.random() * 8], '#fff'); }
      switch (e.type) {
        case 'soldier': {
          Draw.limb(c, 5, -28, -w * .6 * s, 14, -w * .6 * s + .3 * s, 14, 7, p.dark, O);
          Draw.limb(c, -4, -28, w * .6 * s, 14, w * .6 * s + .3 * s, 14, 7, p.skin, O);
          Draw.poly(c, [-13, -50, 13, -50, 10, -25, -10, -25], p.suit, O, 2.5);
          Draw.ellipse(c, 0, -38, 4.5, 4.5, p.glow);
          Draw.limb(c, -9, -46, -1.1, 11, -1.5, 12, 6, p.skin, O);
          Draw.poly(c, [-40, -42, -20, -45, -16, -38, -22, -32, -26, -36, -40, -37], '#3c3350', O, 2);
          glow(c, -41, -40, e.atk > 0 ? 24 : 9, p.glow, .9);
          c.save(); c.translate(0, -60 + Math.sin(t * 5) * 1.5);
          const hg = c.createRadialGradient(-5, -8, 2, 0, 0, 24); hg.addColorStop(0, '#fff'); hg.addColorStop(.3, p.skin); hg.addColorStop(1, p.dark);
          c.beginPath(); c.moveTo(0, 13); c.bezierCurveTo(-12, 12, -25, -2, -20, -14); c.bezierCurveTo(-14, -27, 14, -27, 20, -14); c.bezierCurveTo(25, -2, 12, 12, 0, 13);
          c.fillStyle = hg; c.fill(); c.strokeStyle = O; c.lineWidth = 2.5; c.stroke();
          c.save(); c.translate(-10, -3); c.rotate(.5); Draw.ellipse(c, 0, 0, 7, 10, p.eye); Draw.ellipse(c, -2, -4, 2, 3, '#fff'); c.restore();
          c.save(); c.translate(7, -3); c.rotate(-.5); Draw.ellipse(c, 0, 0, 6, 9, p.eye); Draw.ellipse(c, -2, -4, 1.6, 2.5, '#fff'); c.restore();
          for (const k of [-1, 1]) { const ax = k * 13, ay = -34 + Math.sin(t * 6 + k) * 3; Draw.line(c, k * 8, -21, ax, ay, p.dark, 3); Draw.ellipse(c, ax, ay, 3.5, 3.5, p.glow); }
          c.restore(); break;
        }
        case 'crawler': {
          for (let i = 0; i < 4; i++) { const a = Math.sin(t * 24 + i * 1.7) * .5; Draw.limb(c, -15 + i * 10, -16, -.9 + a, 13, .25 + a * .4, 13, 4, p.dark, O); }
          const g = c.createRadialGradient(-6, -28, 2, 0, -20, 28); g.addColorStop(0, '#fff'); g.addColorStop(.3, p.skin); g.addColorStop(1, p.dark);
          Draw.ellipse(c, 4, -22, 25, 15, g, O, 2.5);
          for (let i = 0; i < 4; i++) Draw.poly(c, [-8 + i * 9, -34, -2 + i * 9, -46 + i * 2, 2 + i * 9, -33], p.suit, O, 1.5);
          Draw.ellipse(c, -17, -21, 11, 10, p.suit, O, 2); for (const k of [-20, -13]) { Draw.ellipse(c, k, -23, 3, 4, '#fff23a'); glow(c, k, -23, 9, '#ff3', .7); }
          Draw.poly(c, [-27, -16, -34, -10 + w * 3, -22, -13], '#fff', O, 1); Draw.poly(c, [-22, -13, -27, -5 + w * 3, -17, -12], '#fff', O, 1); break;
        }
        case 'flyer': {
          const f = Math.sin(t * 18);
          for (const k of [-1, 1]) {
            c.beginPath(); c.moveTo(k * 8, -4); c.quadraticCurveTo(k * 34, -38 + f * 18, k * 56, -14 + f * 24); c.quadraticCurveTo(k * 34, -2 + f * 6, k * 10, 10); c.closePath();
            c.globalAlpha = .82; c.fillStyle = k < 0 ? p.suit : p.dark; c.fill(); c.globalAlpha = 1; c.strokeStyle = p.glow; c.lineWidth = 2; c.stroke();
          }
          for (let i = -1; i < 2; i++) { c.beginPath(); c.moveTo(i * 8, 14); c.quadraticCurveTo(i * 8 + Math.sin(t * 7 + i) * 9, 26, i * 10 + Math.sin(t * 7 + i + 1) * 10, 38); c.strokeStyle = p.dark; c.lineWidth = 5; c.lineCap = 'round'; c.stroke(); c.strokeStyle = p.skin; c.lineWidth = 2.5; c.stroke(); }
          const g = c.createRadialGradient(-6, -8, 2, 0, 0, 24); g.addColorStop(0, '#fff'); g.addColorStop(.35, p.skin); g.addColorStop(1, p.dark);
          Draw.ellipse(c, 0, 0, 22, 20, g, O, 2.5); Draw.ellipse(c, -5, -1, 11, 11, '#fff', O, 2); Draw.ellipse(c, -8, 1, 5.5, 6.5, p.eye); Draw.ellipse(c, -10, -2, 2, 2, '#fff');
          glow(c, 0, 20, e.atk > 0 ? 34 : 18, p.glow, .7); break;
        }
        case 'robot': {
          Draw.limb(c, 8, -38, -w * .4 * s, 19, .1 - w * .3 * s, 18, 10, '#4a546e', O); Draw.limb(c, -8, -38, w * .4 * s, 19, .1 + w * .3 * s, 18, 10, '#6c7896', O);
          Draw.round(c, -16, -6, 18, 7, 3, '#8d99b8', O, 2); Draw.round(c, 0, -6, 18, 7, 3, '#6c7896', O, 2);
          const g = c.createLinearGradient(-22, 0, 22, 0); g.addColorStop(0, '#b9c4e0'); g.addColorStop(1, '#4d5674');
          Draw.poly(c, [-21, -72, 21, -72, 17, -36, -17, -36], g, O, 2.5);
          Draw.poly(c, [-13, -66, 13, -66, 9, -48, -9, -48], p.suit, O, 1.5); Draw.ellipse(c, 0, -57, 6, 6, p.glow); glow(c, 0, -57, 20, p.glow, .5 + .3 * Math.sin(t * 8));
          Draw.round(c, -15, -93, 30, 20, 6, '#9aa6c6', O, 2.5); Draw.round(c, -15, -87, 24, 8, 3, '#160a18'); const ex = -9 + Math.sin(t * 3) * 5; Draw.ellipse(c, ex, -83, 4, 3, '#ff3b4f'); glow(c, ex, -83, 14, '#ff2d55', .9);
          Draw.line(c, 8, -93, 12, -106, '#667', 2.5); Draw.ellipse(c, 12, -107, 3, 3, Math.sin(t * 10) > 0 ? '#f35' : '#722');
          Draw.round(c, -40 + (e.atk > 0 ? 5 : 0), -60, 34, 15, 5, '#5b6684', O, 2.5); Draw.ellipse(c, -40, -52, 4, 6, p.glow); glow(c, -42, -52, e.atk > 0 ? 34 : 11, p.glow, .9);
          Draw.ellipse(c, 2, -60, 9, 9, '#8d99b8', O, 2); break;
        }
        case 'strider': {
          const a = Math.sin(t * 5) * .16 * s;
          for (const [x, k] of [[16, .55], [0, 0], [-16, -.55]]) { const l = Draw.limb(c, x, -92, k + a * (k ? 1 : -1), 48, -k * .35, 48, 8, k ? '#8a5a4a' : '#5c3a38', O); Draw.ellipse(c, l.kx, l.ky, 7, 7, p.suit, O, 2); Draw.ellipse(c, l.x, l.y, 8, 4, '#553', O, 2); }
          const g = c.createLinearGradient(0, -138, 0, -86); g.addColorStop(0, '#ffdca8'); g.addColorStop(.4, p.suit); g.addColorStop(1, '#2a0f1a');
          Draw.ellipse(c, 0, -110, 42, 24, g, O, 3); Draw.ellipse(c, 2, -128, 21, 15, p.glow + '99', '#fff', 1.5); Draw.ellipse(c, 2, -124, 9, 10, p.dark); Draw.ellipse(c, -1, -126, 2.5, 4, '#fff'); Draw.ellipse(c, 6, -126, 2.5, 4, '#fff');
          for (let i = -2; i < 3; i++) Draw.ellipse(c, i * 14, -104, 3, 3, (t * 6 + i | 0) % 2 ? p.glow : '#422');
          Draw.round(c, -54, -116, 22, 13, 5, '#5c4a52', O, 2); glow(c, -54, -110, e.atk > 0 ? 40 : 13, p.glow, .9); break;
        }
        case 'armored': {
          const rush = e.charge > 0 && e.charge < .9; c.rotate(rush ? -.14 : e.charge > 0 ? .08 + Math.sin(t * 40) * .02 : 0);
          Draw.limb(c, 14, -42, -w * .45 * s, 20, .1, 20, 17, '#39324f', O); Draw.limb(c, -12, -42, w * .45 * s, 20, .1, 20, 18, p.suit, O);
          const g = c.createLinearGradient(-34, -100, 30, -30); g.addColorStop(0, '#d6dcf2'); g.addColorStop(.35, p.suit); g.addColorStop(1, '#15102a');
          Draw.poly(c, [-34, -92, -10, -106, 26, -100, 36, -70, 26, -36, -24, -36, -36, -62], g, O, 3);
          Draw.poly(c, [-28, -70, 18, -76, 16, -48, -20, -46], '#231b3d', p.glow, 2); Draw.ellipse(c, -4, -60, 8, 8, p.glow); glow(c, -4, -60, 30, p.glow, .7);
          for (const x of [-26, 24]) { Draw.ellipse(c, x, -92, 17, 14, '#9aa3c4', O, 2.5); Draw.poly(c, [x - 6, -102, x, -124, x + 6, -102], '#e6e9f7', O, 2); }
          Draw.ellipse(c, -6, -106, 15, 15, p.skin, O, 2.5); Draw.poly(c, [-22, -112, 10, -112, 8, -104, -20, -103], '#9aa3c4', O, 2);
          for (const x of [-14, -4]) { Draw.ellipse(c, x, -101, 3.5, 2.5, '#ff3b4f'); glow(c, x, -101, e.charge > 0 ? 22 : 10, '#ff2d55', 1); }
          Draw.limb(c, -24, -86, -.5 + w * .15, 24, -.9, 22, 15, '#8a93b4', O); Draw.ellipse(c, -52, -50, 12, 12, '#cfd6ea', O, 2.5);
          if (e.charge > .9) { c.font = '900 34px Orbitron, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ff3b4f'; c.fillText('!', 0, -136); } break;
        }
        case 'drone': {
          glow(c, 0, 0, 78, '#6af', .5); c.save(); c.rotate(t * 1.6);
          for (let i = 0; i < 3; i++) { c.rotate(U.TAU / 3); Draw.poly(c, [-12, -22, 0, -40, 12, -22, 8, -14, -8, -14], '#8d99d8', O, 2); } c.restore();
          Draw.ellipse(c, 0, 0, 24, 24, '#29235c', '#8fb8ff', 3); Draw.ellipse(c, 0, 0, 13 + w * 2, 13 + w * 2, '#6ad8ff'); Draw.ellipse(c, -3, -3, 5, 5, '#fff'); break;
        }
      }
    }
  }
  EnemyManager.PAL = PAL;
  INV.EnemyManager = EnemyManager;
})();
