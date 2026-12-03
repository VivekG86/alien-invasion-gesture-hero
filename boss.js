/* boss.js — the five spaceship bosses: intro, attack patterns, phases, damage and destruction. */
'use strict';
(() => {
  const { CFG, U, Draw, glow, Collision } = INV, G = CFG.GROUND;
  /* reach = how far right the hero may advance in the arena; every list entry is an attack method. */
  const BOSSES = [
    { name: 'SCOUT LANDER', hp: 80, rx: 130, ry: 58, y: 270, reach: 640, gap: 1.9, color: '#9dff4a', hull: ['#dfe8ff', '#6a78b8', '#232a5c'], repulse: 46, attacks: ['volley', 'column', 'bombs', 'wave'] },
    { name: 'DUNE HARVESTER', hp: 115, rx: 185, ry: 76, y: 265, reach: 600, gap: 1.6, color: '#ff9a2e', hull: ['#ffe0b0', '#b0603a', '#4a1a1e'], repulse: 54, attacks: ['volley', 'bombs', 'wave', 'column', 'minions'] },
    { name: 'CRYO DREADNOUGHT', hp: 140, rx: 230, ry: 86, y: 255, reach: 560, gap: 1.4, color: '#5fe0ff', hull: ['#f4fdff', '#5f9fd4', '#16336e'], repulse: 60, attacks: ['sweep', 'volley', 'missiles', 'wave', 'icicles', 'column'] },
    { name: 'IRON LEVIATHAN', hp: 160, rx: 250, ry: 100, y: 250, reach: 540, gap: 1.5, color: '#b6ff2e', hull: ['#d4dcc8', '#66705c', '#22281f'], repulse: 64, armor: true, attacks: ['missiles', 'sweep', 'volley', 'bombs', 'column', 'wave', 'minions'] },
    { name: 'THE MOTHERSHIP', hp: 230, rx: 330, ry: 130, y: 235, reach: 520, gap: 1.4, color: '#ff4fd8', hull: ['#f3d6ff', '#7d3bb8', '#22093f'], repulse: 68, shields: true, attacks: ['rain', 'volley', 'missiles', 'sweep', 'wave', 'columns', 'bombs', 'minions'] }
  ];

  class Boss {
    constructor(game, index) {
      const d = BOSSES[index];
      Object.assign(this, { g: game, index, def: d, hp: d.hp, maxHp: d.hp, state: 'intro', t: 0, clock: 0, hitT: 0, cd: 2.2, tilt: 0, charge: 0, shield: false, nextShield: d.shields ? 2 : 0, core: d.armor ? 0 : 1, bag: [], shown: 0, seenPhase: 0, aimed: 0, repulse: 0 });
      this.x = game.arenaX + CFG.W + d.rx + 120; this.y = 60;
    }
    homeX() { return this.g.arenaX + (this.index >= 4 ? 1080 : this.index >= 2 ? 1030 : 1000); }
    phase() { const r = this.hp / this.maxHp; return r > .66 ? 0 : r > .33 ? 1 : 2; }
    aimPoint() { return { x: this.x - this.def.rx * .3, y: this.y + this.def.ry * .1 }; }
    muzzle() { return { x: this.x - this.def.rx * .62, y: this.y + this.def.ry * .55 }; }
    dmg(n) { return this.g.level.dmg(n); }

    laserHit(l) {
      if (this.state !== 'fight' || !Collision.circleEllipse(l.x, l.y, 8, this.x, this.y, this.def.rx * .9, this.def.ry * .95)) return false;
      const g = this.g;
      if (this.shield) { g.audio.play('shield'); g.fx.burst(l.x, l.y, 4, ['#6af', '#fff'], 130); this.shieldHit = .2; return true; }
      const near = U.clamp((g.player.x - g.arenaX - 90) / (this.def.reach - 90), 0, 1);     // advancing = more damage
      let n = 1 + near * .6;
      if (this.def.armor && this.core < .5) { n *= .5; g.audio.play('clank'); } else g.audio.play('hit');
      this.hp -= n; this.hitT = .08;
      g.fx.burst(l.x, l.y, 4, ['#fff', this.def.color], 190); g.addScore(5);
      if (near > .6 && Math.random() < .12) g.fx.text(l.x, l.y - 14, 'CLOSE HIT!', '#ffe14a', 18);
      if (this.nextShield && this.hp <= this.maxHp * this.nextShield / 3) { this.nextShield--; this.hp = Math.max(1, this.hp); this.raiseShield(); }
      const ph = this.phase();
      if (ph > this.seenPhase && this.hp > 0) {                // each phase drops an energy cell
        this.seenPhase = ph; g.level.drop('energy', this.x - this.def.rx * .5, this.y + this.def.ry); g.fx.explosion(l.x, l.y, 1.8); g.audio.play('boom');
      }
      if (this.hp <= 0) this.die();
      return true;
    }
    raiseShield() {
      const g = this.g; this.shield = true; g.audio.play('shield'); g.ui.toast('SHIELD UP!  ✊ DESTROY THE GENERATORS', 'warn');
      for (let i = 0; i < 2; i++) g.enemies.spawn('drone', { x: this.x - 100, y: this.y, slot: i, minion: true, anchor: () => ({ x: this.x - 320, y: this.y + 80 + i * 60 }) });
    }
    die() {
      const g = this.g; this.hp = 0; this.state = 'dying'; this.t = 0; this.next = 0;
      g.shots.clearHostile(); g.clearTimers(); g.enemies.killAll(); g.audio.stopMusic(); g.audio.play('bossDie');
      g.slow = .9; g.fx.flash('#fff', .8); g.player.inv = 99;
    }

    update(dt) {
      const g = this.g, d = this.def; this.t += dt; this.clock += dt;
      this.hitT = Math.max(0, this.hitT - dt); this.charge = Math.max(0, this.charge - dt); this.shieldHit = Math.max(0, (this.shieldHit || 0) - dt);
      if (this.state === 'intro') {
        const k = Math.min(1, this.t / 2.8), e = 1 - Math.pow(1 - k, 3);
        this.x = U.lerp(g.arenaX + CFG.W + d.rx + 120, this.homeX(), e); this.y = U.lerp(40, d.y, e); this.tilt = (1 - e) * .25; this.shown = U.clamp((this.t - 1.6) / 1.4, 0, 1);
        g.fx.shake(3 * (1 - k));
        if (this.t > 3.2) { this.state = 'fight'; this.t = 0; g.ui.toast('✊ FIRE   ✌ JUMP   ✋ ADVANCE FOR EXTRA DAMAGE', 'good'); }
        return;
      }
      if (this.state === 'dying') { this.dying(dt); return; }
      if (this.state === 'dead') return;
      this.shown = 1; this.repulse = d.repulse * (1 + .15 * this.phase());
      const sw = this.clock, bob = Math.sin(sw * 1.3) * 26, sway = Math.sin(sw * .62) * 46;
      this.x += (this.homeX() + sway - this.x) * U.ease(2, dt); this.y += (d.y + bob - this.y) * U.ease(2, dt); this.tilt = Math.sin(sw * .9) * .045;
      if (d.armor) this.core = U.clamp(this.core + ((sw % 8) > 3.2 ? dt * 2 : -dt * 2), 0, 1);
      if (this.shield && !g.enemies.alive(e => e.type === 'drone')) { this.shield = false; g.audio.play('boom'); g.fx.ring(this.x, this.y, d.rx + 60, '#6af'); g.ui.toast('SHIELD DOWN!  ✊ FIRE!', 'good'); g.addScore(500); }
      if (this.hp < this.maxHp * .5 && Math.random() < dt * 9) g.fx.emit(this.x + U.rand(-d.rx, d.rx) * .6, this.y + U.rand(-30, 20), -30, -90, 1, 18, '#3b3550', { shape: 'dot' });
      if (g.player.state === 'dead') { this.cd = Math.max(this.cd, 2); return; }
      this.cd -= dt;
      if (this.cd <= 0) {
        if (!this.bag.length) { this.bag = d.attacks.slice().sort(() => Math.random() - .5); }
        const a = this.bag.pop(); this.charge = .7;
        const extra = this[a]() || 0;
        this.cd = extra + d.gap * (1 - .12 * this.phase());
      }
    }

    /* ---- attacks: each returns how long it lasts ---- */
    after(t, fn) { this.g.after(t, () => { if (this.state === 'fight') fn(); }); }
    aimedOrb(sp, spread = 0) {
      const p = this.g.player, m = this.muzzle(), a = Math.atan2(p.y - 46 - m.y, p.x - m.x) + spread;
      this.g.audio.play('bossShot');
      this.g.shots.shot({ x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 14, dmg: this.dmg(10), color: this.def.color });
    }
    volley() {
      const n = 2 + Math.min(2, this.index >> 1) + (this.phase() > 1 ? 1 : 0); this.g.audio.play('charge');
      for (let i = 0; i < n; i++) this.after(.6 + i * .62, () => { this.aimedOrb(370 + this.index * 22); if (this.index >= 3 && i === n - 1) this.aimedOrb(370, .22); });
      return .6 + n * .62;
    }
    column() {
      const g = this.g; g.audio.play('charge');
      const n = this.index >= 2 ? 2 : 1;
      for (let i = 0; i < n; i++) this.after(i * 1.5, () => g.shots.zone({ type: 'column', x: g.player.x, w: 120, tele: 1.3, active: .45, dmg: this.dmg(14), color: this.def.color, hint: '✋ RUN!' }));
      return 1.2 + (n - 1) * 1.5;
    }
    columns() {
      const g = this.g; g.audio.play('charge');
      for (let i = 0; i < 3; i++) this.after(i * 1.25, () => g.shots.zone({ type: 'column', x: g.player.x + 10, w: 110, tele: 1.2, active: .4, dmg: this.dmg(14), color: '#b56bff', hint: '✋ RUN!' }));
      return 3.9;
    }
    rain() {
      const g = this.g; g.audio.play('charge');
      for (let i = 0; i < 5; i++) if (i !== 1 + (this.clock | 0) % 3) g.shots.zone({ type: 'column', x: g.arenaX + 110 + i * 130, w: 78, tele: 1.7, active: .5, dmg: this.dmg(13), color: '#ff4fd8', hint: i === 0 ? '✋ FIND THE GAP' : '' });
      return 2.2;
    }
    sweep() {
      const g = this.g; g.audio.play('charge');
      g.shots.zone({ type: 'sweep', h: 54, tele: 1.5, active: .3, dmg: this.dmg(14), color: '#ff2d55', hint: '✌ JUMP!' });
      return 1.8;
    }
    wave() {
      const g = this.g, n = this.index >= 3 ? 2 : 1; g.audio.play('charge');
      for (let i = 0; i < n; i++) this.after(.5 + i * 1.5, () => { g.audio.play('wave'); g.fx.shake(8); g.shots.shot({ kind: 'wave', x: this.x - this.def.rx * .3, y: G, vx: -(390 + this.index * 14), color: this.def.color, dmg: this.dmg(11) }); });
      return .8 + n * 1.2;
    }
    bombs() {
      const g = this.g, n = 3 + (this.index >> 1);
      for (let i = 0; i < n; i++) this.after(.3 + i * .5, () => {
        const m = this.muzzle(), T = 1.5, gr = 620, tx = g.player.x + U.rand(-90, 170);
        g.audio.play('bossShot'); g.shots.shot({ kind: 'bomb', x: m.x, y: m.y, vx: (tx - m.x) / T, vy: (G - 10 - m.y) / T - gr * T / 2, g: gr, r: 14, dmg: this.dmg(11), color: this.def.color });
      });
      return .5 + n * .5;
    }
    missiles() {
      const g = this.g, n = this.index >= 4 ? 3 : 2;
      for (let i = 0; i < n; i++) this.after(.2 + i * .7, () => { g.audio.play('missile'); g.shots.shot({ kind: 'missile', x: this.x - this.def.rx * .4, y: this.y - 20, vx: -240, vy: -120, turn: 1.15, hp: 2, r: 16, dmg: this.dmg(12), life: 6 }); });
      return 1 + n * .7;
    }
    icicles() {
      const g = this.g;
      for (let i = 0; i < 4; i++) this.after(.3 + i * .5, () => g.shots.shot({ kind: 'icicle', x: g.player.x + U.rand(-40, 130), y: 20, vy: 40, g: 560, r: 15, dmg: this.dmg(10) }));
      return 2.4;
    }
    minions() {
      const g = this.g; if (g.enemies.list.length > 3) return .2;
      const set = [['soldier', 'soldier'], ['soldier', 'soldier'], ['crawler', 'flyer'], ['robot', 'flyer'], ['flyer', 'crawler', 'robot']][this.index];
      set.forEach((t, i) => this.after(.2 + i * .7, () => g.enemies.spawn(t, { x: this.x - (t === 'flyer' ? 80 : 20), y: this.y + 60, minion: true })));
      return 1.2;
    }

    dying(dt) {
      const g = this.g, d = this.def, big = this.index === 4, dur = big ? 4.6 : 3;
      this.next -= dt; this.y += dt * 22; this.tilt += dt * .07; g.fx.shake(6);
      if (this.next <= 0) { this.next = .13; g.fx.explosion(this.x + U.rand(-d.rx, d.rx) * .85, this.y + U.rand(-d.ry, d.ry) * .8, U.rand(.8, 1.7), ['#fff', d.color, '#ffb347', '#ff5e3a']); }
      if (this.t > dur) {
        this.state = 'dead'; g.fx.flash('#fff', 1.2); g.audio.play('boom');
        for (let i = 0; i < 6; i++) g.fx.explosion(this.x + U.rand(-d.rx, d.rx) * .6, this.y + U.rand(-60, 60), 2.6, ['#fff', d.color, '#ffb347', '#b56bff']);
        for (let i = 1; i < 5; i++) g.fx.ring(this.x, this.y, 170 * i + d.rx, i % 2 ? '#fff' : d.color);
        g.fx.shake(26); g.bossDefeated();
      }
    }

    draw(c) {
      if (this.state === 'dead') return;
      const d = this.def;
      if (this.state === 'fight') {                           // repulsor streaks
        c.globalAlpha = .16;
        for (let i = 0; i < 9; i++) { const k = (this.clock * .55 + i * .37) % 1; Draw.line(c, this.x - d.rx - k * 800, G - 40 - (i * 53) % 170, this.x - d.rx - k * 800 - 60, G - 40 - (i * 53) % 170, d.color, 2); }
        c.globalAlpha = 1;
      }
      c.save(); c.translate(this.x, this.y); c.rotate(this.tilt);
      Boss.sprite(c, this.index, this.clock, { core: this.core, hurt: 1 - this.hp / this.maxHp, charge: this.charge });
      c.restore();
      if (this.hitT > 0) glow(c, this.x - d.rx * .2, this.y, d.rx * 1.1, '#ffffff', .4);
      if (this.shield) {
        c.globalAlpha = .55 + .3 * Math.sin(this.clock * 8); glow(c, this.x, this.y, d.rx * 1.35, '#3a7aff', .35 + this.shieldHit * 2);
        Draw.ellipse(c, this.x, this.y, d.rx + 50, d.ry + 64, null, '#6ac0ff', 5); Draw.ellipse(c, this.x, this.y, d.rx + 40, d.ry + 54, null, 'rgba(160,220,255,.5)', 2); c.globalAlpha = 1;
        for (const e of this.g.enemies.list) if (e.type === 'drone') { c.globalAlpha = .6; Draw.line(c, e.x, e.y, this.x - d.rx * .7, this.y, '#6ac0ff', 3); c.globalAlpha = 1; }
      }
    }
    /** Shared by battles, the menu background and the ending. Draws at the origin. */
    static sprite(c, i, t, o = {}) {
      const d = BOSSES[i], rx = d.rx, ry = d.ry, col = d.color, O = '#07051a', hurt = o.hurt || 0, core = o.core === undefined ? 1 : o.core, charge = o.charge || 0;
      const hg = c.createLinearGradient(0, -ry, 0, ry); hg.addColorStop(0, d.hull[0]); hg.addColorStop(.42, d.hull[1]); hg.addColorStop(1, d.hull[2]);
      const dark = c.createLinearGradient(0, -ry * .2, 0, ry); dark.addColorStop(0, d.hull[1]); dark.addColorStop(1, '#0b0718');
      for (let k = -2; k <= 2; k++) { const x = k * rx * .34, y = ry * (.85 - Math.abs(k) * .12); glow(c, x, y + 8, rx * .3 + Math.sin(t * 9 + k) * 8, col, .75); }
      const dome = (x, y, r, h) => {
        const g = c.createRadialGradient(x - r * .3, y - h * .6, 2, x, y, r * 1.2); g.addColorStop(0, '#ffffff'); g.addColorStop(.25, col); g.addColorStop(1, '#0b1238');
        c.globalAlpha *= .92; c.beginPath(); c.ellipse(x, y, r, h, 0, Math.PI, 0); c.closePath(); c.fillStyle = g; c.fill(); c.globalAlpha /= .92; c.strokeStyle = O; c.lineWidth = 3; c.stroke();
        Draw.ellipse(c, x, y - h * .34, r * .26, h * .3, '#0a1a12'); for (const k of [-1, 1]) Draw.ellipse(c, x + k * r * .11, y - h * .38, r * .07, h * .1, '#fff');
        Draw.line(c, x - r * .55, y - h * .5, x - r * .3, y - h * .78, 'rgba(255,255,255,.8)', 4);
      };
      const lights = (n, w, y, curve) => { for (let k = 0; k < n; k++) { const u = k / (n - 1) * 2 - 1, on = ((t * 7 + k) | 0) % 3 === 0, x = u * w, yy = y + (1 - u * u) * curve; Draw.ellipse(c, x, yy, 6, 5, on ? '#fff' : col, O, 1.5); if (on) glow(c, x, yy, 20, col, .9); } };
      const cannon = (x, y, a, l) => { c.save(); c.translate(x, y); c.rotate(a); Draw.round(c, -l, -9, l, 18, 5, '#4a5070', O, 2.5); Draw.round(c, -l - 8, -12, 14, 24, 4, '#8089ac', O, 2); glow(c, -l - 8, 0, charge > 0 ? 46 : 18, col, .9); Draw.ellipse(c, 0, 0, 15, 15, '#6a7296', O, 2.5); c.restore(); };
      if (i === 0) {
        for (const k of [-1, 1]) { Draw.limb(c, k * 62, 24, k * .5, 34, k * .1, 26, 8, '#6a78b8', O); Draw.ellipse(c, k * 82, 80, 17, 6, '#8fa0d8', O, 2); }
        dome(0, -20, 60, 62); Draw.ellipse(c, 0, 8, rx, ry * .62, hg, O, 3.5); Draw.ellipse(c, 0, -8, rx * .72, ry * .3, 'rgba(255,255,255,.22)'); lights(9, rx * .78, 6, 18); Draw.ellipse(c, 0, 34, rx * .42, 15, dark, O, 3); glow(c, 0, 46, 60, col, .8); cannon(-rx * .66, 24, -.55, 34);
      } else if (i === 1) {
        for (const k of [-1, 1]) { Draw.poly(c, [k * rx * .5, -14, k * rx * .95, -74, k * rx * 1.12, -60, k * rx * .95, 22], hg, O, 3); glow(c, k * rx * 1.04, -66, 30, col, .6 + .3 * Math.sin(t * 6)); }
        dome(0, -38, 74, 66); Draw.poly(c, [-rx, 0, -rx * .72, -46, rx * .72, -46, rx, 0, rx * .62, 58, -rx * .62, 58], hg, O, 4); Draw.poly(c, [-rx * .86, -4, rx * .86, -4, rx * .56, 46, -rx * .56, 46], dark, O, 2);
        lights(11, rx * .78, -22, 0); for (let k = 0; k < 7; k++) { const x = -rx * .5 + k * rx / 6; Draw.poly(c, [x - 13, 56, x + 13, 56, x, 84 + Math.sin(t * 13 + k) * 7], '#e0c49a', O, 2); }
        Draw.ellipse(c, 0, 20, 27, 22, '#2a0a08', O, 3); Draw.ellipse(c, 0, 20, 18, 14, col); glow(c, 0, 20, 70, col, .9); cannon(-rx * .74, 30, -.4, 46);
      } else if (i === 2) {
        for (const k of [-1, 1]) Draw.poly(c, [k * 60, -20, k * rx * .6, -ry * 1.35, k * rx * .8, -ry * .5, k * rx * 1.08, -ry * .75, k * rx, 12, k * 60, 40], hg, O, 3.5);
        for (let k = -3; k <= 3; k++) Draw.poly(c, [k * 44 - 14, 46, k * 44 + 14, 46, k * 44, 92 - Math.abs(k) * 8], '#c9f2ff', '#2a6aa8', 2);
        dome(0, -40, 64, 60); Draw.poly(c, [-rx, 8, -rx * .45, -48, rx * .45, -48, rx, 8, rx * .4, 62, -rx * .4, 62], hg, O, 4); Draw.poly(c, [-rx * .8, 10, 0, -14, rx * .8, 10, 0, 44], dark, '#bfefff', 2); lights(9, rx * .42, -32, 0);
        c.save(); c.rotate(0); for (let k = 0; k < 3; k++) { const x = -120 + k * 120; Draw.ellipse(c, x, 15, 20, 16, '#072a5c', O, 2.5); Draw.ellipse(c, x, 15, 11 + Math.sin(t * 7 + k) * 2, 9, '#dffaff'); glow(c, x, 15, 44, col, .9); } c.restore(); cannon(-rx * .62, 38, -.35, 58); cannon(-rx * .34, 56, -.6, 44);
      } else if (i === 3) {
        for (const k of [-1, 1]) { Draw.round(c, k > 0 ? rx * .55 : -rx * .55 - 110, -84, 110, 150, 16, hg, O, 4); for (let j = 0; j < 4; j++) Draw.ellipse(c, k * rx * .77, -58 + j * 32, 10, 10, '#1a2014', col, 2); Draw.round(c, k * rx * .77 - 18, -116, 36, 36, 4, '#4d5646', O, 3); if (Math.sin(t * 5 + k) > 0) glow(c, k * rx * .77, -118, 34, '#ff7a3a', .7); }
        Draw.poly(c, [-rx * .7, -60, -rx * .4, -ry, rx * .4, -ry, rx * .7, -60, rx * .64, 66, rx * .3, 94, -rx * .3, 94, -rx * .64, 66], hg, O, 4); dome(0, -ry + 2, 58, 38);
        for (let j = 0; j < 12; j++) { const a = j / 12 * U.TAU; Draw.ellipse(c, Math.cos(a) * rx * .56, Math.sin(a) * ry * .72, 5, 5, '#d4dcc8', O, 1.5); }
        Draw.ellipse(c, 0, 8, 64, 56, '#12180c', O, 4); Draw.ellipse(c, 0, 8, 44 + Math.sin(t * 8) * 3, 38, col); Draw.ellipse(c, 0, 8, 20, 17, '#fff'); glow(c, 0, 8, 120 * core, col, .9);
        const open = core * 58; for (const k of [-1, 1]) { c.save(); c.beginPath(); c.ellipse(0, 8, 66, 58, 0, 0, U.TAU); c.clip(); Draw.poly(c, [k * open, -60, k * (open + 76), -60, k * (open + 76), 76, k * open, 76], '#7c8870', O, 3); for (let j = 0; j < 4; j++) Draw.line(c, k * (open + 12), -36 + j * 28, k * (open + 46), -36 + j * 28, '#ffcf3a', 4); c.restore(); }
        cannon(-rx * .5, 62, -.45, 70); cannon(-rx * .78, 40, -.25, 54);
      } else {
        for (let k = 0; k < 7; k++) { const u = k / 6 * 2 - 1, x = u * rx * .72, sw = Math.sin(t * 2 + k) * 16; c.beginPath(); c.moveTo(x - 13, 60); c.quadraticCurveTo(x + sw, 120, x + sw * 1.8, 160 - Math.abs(u) * 40); c.quadraticCurveTo(x + sw + 16, 120, x + 13, 60); c.fillStyle = dark; c.fill(); c.strokeStyle = O; c.lineWidth = 3; c.stroke(); glow(c, x + sw * 1.8, 158 - Math.abs(u) * 40, 24, col, .9); }
        for (const k of [-1, 1]) { Draw.poly(c, [k * rx * .3, -70, k * rx * .5, -ry * 1.36, k * rx * .6, -ry * .8, k * rx * .84, -ry * 1.1, k * rx * .86, -30], hg, O, 4); glow(c, k * rx * .5, -ry * 1.34, 34, '#b56bff', .8); }
        dome(0, -64, 128, 88); Draw.ellipse(c, 0, 4, rx, ry * .68, hg, O, 5); Draw.ellipse(c, 0, 24, rx * .84, ry * .44, dark, O, 3); Draw.ellipse(c, 0, -28, rx * .74, ry * .24, 'rgba(255,255,255,.15)'); lights(17, rx * .9, -12, 32);
        for (let k = -2; k <= 2; k++) { Draw.poly(c, [k * 104 - 30, 46, k * 104, 30, k * 104 + 30, 46, k * 104, 66], '#150428', col, 2.5); glow(c, k * 104, 48, 34, '#b56bff', .5 + .4 * Math.sin(t * 4 + k)); }
        Draw.ellipse(c, 0, 34, 70, 50, '#12021f', O, 4); Draw.ellipse(c, 0, 34, 52, 37, '#fff0fb', col, 4); const look = Math.sin(t * .8) * 10 - 10; Draw.ellipse(c, look, 36, 24, 27, col); Draw.ellipse(c, look, 36, 9, 22, '#12001f'); Draw.ellipse(c, look - 7, 26, 5, 6, '#fff'); glow(c, 0, 34, charge > 0 ? 150 : 100, col, .7);
        cannon(-rx * .7, 50, -.4, 66); cannon(-rx * .88, 18, -.2, 54);
      }
      for (let k = 0; k < hurt * 9; k++) { const x = Math.sin(k * 2.1 + 4) * rx * .72, y = Math.cos(k * 3.7) * ry * .4; Draw.poly(c, [x - 13, y, x - 3, y - 9, x + 14, y - 3, x + 4, y + 10], '#0a0612'); glow(c, x, y, 24 + Math.sin(t * 13 + k) * 8, '#ff7a2e', .9); }
    }
  }
  Boss.DEFS = BOSSES;
  INV.Boss = Boss;
})();
