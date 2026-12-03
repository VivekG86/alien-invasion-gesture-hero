/* player.js — hero physics, gesture-to-action control and procedural animation. */
'use strict';
(() => {
  const { CFG, U, Draw, glow, Collision } = INV;
  class Player {
    constructor(game) { this.g = game; this.spawn(200, CFG.LIVES); }
    spawn(x, lives) {
      Object.assign(this, {
        x, y: CFG.GROUND, vx: 0, vy: 0, hp: CFG.MAX_HP, lives, grounded: true, plat: null,
        state: 'idle', t: 0, runPhase: 0, inv: 1.5, hurtT: 0, deadT: 0, fireCd: 0, shootT: 0, aim: 0,
        rapid: 0, shield: 0, leap: false, buffer: 0, coyote: 0, lastRun: 99, teeter: 0, safeX: x,
        jumpSeen: this.g.gesture.jumpSeq, squash: 0, landed: 0, noHit: true
      });
    }
    hitbox() { return { x: this.x - 15, y: this.y - 88, w: 30, h: 82 }; }
    vulnerable() { return this.inv <= 0 && this.state !== 'dead' && this.state !== 'victory'; }

    hurt(dmg, force) {
      if (!force && !this.vulnerable()) return false;
      if (this.state === 'dead' || this.state === 'victory') return false;
      if (this.shield > 0 && !force) {
        this.inv = .5; this.shield = Math.max(0, this.shield - 2.5); this.g.audio.play('shield');
        this.g.fx.ring(this.x, this.y - 50, 80, '#5fd8ff'); return false;
      }
      this.noHit = false; this.hp -= dmg; this.hurtT = .35; this.inv = 1.3;
      this.g.audio.play('hurt'); this.g.fx.shake(9); this.g.fx.flash('#ff2040', .3);
      this.g.fx.burst(this.x, this.y - 55, 10, ['#ff4f6d', '#ffd34a'], 240);
      if (this.hp <= 0) this.die();
      return true;
    }
    die() {
      this.hp = 0; this.state = 'dead'; this.deadT = 0; this.vx = -120; this.vy = -420; this.grounded = false; this.plat = null;
      this.g.audio.play('die'); this.g.fx.explosion(this.x, this.y - 50, .8, ['#5ff', '#fff', '#b56bff']);
    }
    revive() {
      this.lives--;
      const l = this.lives; const seq = { rapid: 0, shield: 0, noHit: false };
      const x = this.safeX; this.spawn(x, l); Object.assign(this, seq); this.inv = 2.6;
      this.g.shots.clearHostile(); this.g.fx.ring(x, this.y - 50, 140, '#5ff');
    }

    update(dt) {
      const g = this.g, L = g.level;
      this.t += dt;
      this.inv = Math.max(0, this.inv - dt); this.hurtT = Math.max(0, this.hurtT - dt);
      this.rapid = Math.max(0, this.rapid - dt); this.shield = Math.max(0, this.shield - dt);
      this.shootT = Math.max(0, this.shootT - dt); this.fireCd = Math.max(0, this.fireCd - dt);
      this.squash *= Math.exp(-9 * dt);

      if (this.state === 'dead') {
        this.deadT += dt; this.vy += CFG.GRAVITY * .7 * dt; this.x += this.vx * dt; this.y += this.vy * dt;
        this.x = Math.max(this.x, g.camX + 40);
        if (this.y > CFG.GROUND && !Collision.pitAt(L, this.x)) { this.y = CFG.GROUND; this.vy = 0; this.vx *= Math.exp(-6 * dt); }
        if (this.deadT > 1.7) { if (this.lives > 1) this.revive(); else { this.lives = 0; g.gameOver(); } }
        return;
      }
      const win = this.state === 'victory', input = win ? 'none' : g.gesture.get(g.inputNow());
      const run = input === 'paper', shoot = input === 'rock';

      /* Jump: one per SCISSORS gesture, with input buffering so small delays are forgiven. */
      if (g.gesture.jumpSeq !== this.jumpSeen) { this.jumpSeen = g.gesture.jumpSeq; if (!win) this.buffer = .3; }
      this.buffer = Math.max(0, this.buffer - dt); this.coyote = Math.max(0, this.coyote - dt);
      this.lastRun = run ? 0 : this.lastRun + dt;
      if (this.buffer > 0 && (this.grounded || this.coyote > 0)) this.jump();

      /* Horizontal motion. On ice, both speeding up and stopping are sluggish. */
      const ice = L.theme === 'ice' && this.grounded && !g.bossActive();
      let target = run ? CFG.RUN_SPEED : 0;
      if (!this.grounded && this.leap) target = CFG.RUN_SPEED;
      const rate = !this.grounded ? 9 : ice ? (run ? 3.2 : 1.5) : (run ? 10 : 8);
      this.vx += (target - this.vx) * U.ease(rate, dt);
      if (this.hurtT > .2) this.vx *= Math.exp(-6 * dt);
      let nx = this.x + this.vx * dt;

      if (g.bossActive() && !win) {
        if (!run && this.grounded) nx -= g.boss.repulse * dt;        // boss repulsor pushes an idle hero back
        nx = U.clamp(nx, g.arenaX + 90, g.arenaX + g.boss.def.reach);
      }
      if (g.gate) nx = Math.min(nx, g.gate.wall - 30);
      nx = Math.max(nx, g.camX + 30);

      const wall = Collision.blocking(L, nx, this.y);
      if (wall) { nx = this.x < wall.x + wall.w / 2 ? wall.x - 16 : wall.x + wall.w + 16; if (this.grounded) this.vx = 0; }

      /* Teeter at pit edges: a grace period to switch from PAPER to SCISSORS. */
      if (this.grounded && nx > this.x && !Collision.supported(L, nx, this.y) && (!run || this.teeter < L.edgeGrace)) {
        nx = Math.min(this.x, nx); this.vx = 0; if (run) this.teeter += dt; else this.teeter = Math.max(0, this.teeter - dt * 2);
      } else if (this.grounded && Collision.supported(L, nx + 30, this.y)) this.teeter = 0;

      if (this.y > CFG.GROUND + 34) {                                 // inside a pit: its walls are solid
        const pit = L.pits.find(p => this.x > p.x - 20 && this.x < p.x + p.w + 20);
        if (pit) nx = U.clamp(nx, pit.x + 18, pit.x + pit.w - 18);
      }
      this.x = nx;

      /* Vertical motion. */
      const prev = this.y;
      if (this.plat) {
        this.x += this.plat.dx; this.y = this.plat.y;
        if (this.x < this.plat.x - 14 || this.x > this.plat.x + this.plat.w + 14) { this.plat = null; this.leaveGround(); }
      } else {
        this.vy += CFG.GRAVITY * dt; this.y += this.vy * dt;
        const hit = this.vy >= 0 ? Collision.landing(L, this.x, prev, this.y) : null;
        if (hit) {
          if (!this.grounded) this.land();
          this.y = hit.y; this.vy = 0; this.grounded = true; this.plat = hit.plat;
        } else if (this.grounded) this.leaveGround();
        else if (this.vy > 0 && this.y > CFG.GROUND && this.y < CFG.GROUND + 34 && !Collision.pitAt(L, this.x + 22) && this.leap) {
          this.y = CFG.GROUND; this.x += 22; this.vy = 0; this.grounded = true; this.land();   // ledge grab
        }
      }
      if (this.grounded && !this.plat && !Collision.pitAt(L, this.x) && !Collision.pitAt(L, this.x + 50) && !Collision.pitAt(L, this.x - 40)
        && !L.obstacles.some(o => this.x > o.x - 26 && this.x < o.x + o.w + 26)) this.safeX = this.x;
      if (this.y > CFG.H + 90) {                                       // fell in
        this.hurt(L.pitDamage, true);
        if (this.state === 'dead') return;
        Object.assign(this, { x: this.safeX, y: CFG.GROUND - 160, vx: 0, vy: 0, leap: false, plat: null, inv: 2, teeter: 0 });
      }

      /* Shooting. */
      if (shoot && this.fireCd <= 0) this.fire();
      if (!shoot && this.shootT <= 0) this.aim += (0 - this.aim) * U.ease(8, dt);

      if (!win) this.state = this.hurtT > 0 ? 'hurt' : !this.grounded ? 'jump' : shoot || this.shootT > 0 ? 'shoot' : this.vx > 40 ? 'run' : 'idle';
      if (this.grounded && this.vx > 30) {
        this.runPhase += this.vx * dt * .042;
        if (Math.random() < dt * 14) g.fx.emit(this.x - 12, this.y - 2, U.rand(-70, -20), U.rand(-60, -10), .4, 7, L.dust, { shape: 'dot' });
      }
      if (win && this.grounded && Math.random() < dt * 1.6) { this.vy = -420; this.grounded = false; this.leap = false; this.plat = null; }
    }
    leaveGround() { this.grounded = false; this.coyote = .12; this.plat = null; }
    land() { this.squash = 1; this.leap = false; this.g.audio.play('land'); this.g.fx.burst(this.x, this.y, 6, [this.g.level.dust], 120, { shape: 'dot', drag: 3 }); }
    jump() {
      const g = this.g, ahead = g.level.hazardAhead(this.x, 330);
      this.leap = g.bossActive() ? this.lastRun < .4 : (this.lastRun < 1 || ahead);
      this.vy = -CFG.JUMP_V; this.grounded = false; this.plat = null; this.buffer = 0; this.coyote = 0; this.squash = -1; this.teeter = 0;
      if (this.leap) this.vx = Math.max(this.vx, CFG.RUN_SPEED);
      g.audio.play('jump'); g.fx.ring(this.x, this.y, 50, '#5ff');
      g.fx.burst(this.x, this.y, 8, ['#5ff', '#fff'], 150);
    }
    /** Aim assist: the hero tracks the most urgent target ahead, so ROCK alone is enough to fight. */
    target() {
      const g = this.g, ox = this.x + 20, oy = this.y - 62;
      let best = null, score = 1e9;
      const consider = (x, y, bias) => {
        const dx = x - ox, dy = y - oy;
        if (dx < 10 || dx > 1000 || Math.abs(dy) > dx * 3 + 60 || x > g.camX + CFG.W + 20) return;
        const s = Math.hypot(dx, dy) * bias;
        if (s < score) { score = s; best = { x, y }; }
      };
      for (const s of g.shots.shots) if (s.hp > 0) consider(s.x + s.vx * .12, s.y + s.vy * .12, .7);
      for (const e of g.enemies.list) if (!e.dead) consider(e.x + e.vx * .18, e.cy(), 1);
      if (!best && g.bossActive()) { const b = g.boss.aimPoint(); best = b; }
      return best;
    }
    fire() {
      const g = this.g, t = this.target(), ox = this.x + 8, oy = this.y - 66;
      this.aim = t ? U.clamp(Math.atan2(t.y - oy, t.x - ox), -1.35, .5) : 0;
      this.fireCd = this.rapid > 0 ? .095 : .17; this.shootT = .22;
      const mx = ox + Math.cos(this.aim) * 50, my = oy + Math.sin(this.aim) * 50;
      g.shots.laser(mx, my, this.aim, this.rapid > 0); g.audio.play('laser');
      g.fx.emit(mx, my, 0, 0, .09, 26, this.rapid > 0 ? '#ffd84a' : '#8ff');
    }

    draw(c) {
      if (this.inv > 0 && this.state !== 'dead' && Math.floor(this.inv * 14) % 2 && this.hurtT <= 0) c.globalAlpha = .4;
      c.save(); c.translate(this.x, this.y);
      Player.sprite(c, this);
      c.restore(); c.globalAlpha = 1;
      if (this.shield > 0) {
        glow(c, this.x, this.y - 50, 92, '#2ab8ff', .35);
        Draw.ellipse(c, this.x, this.y - 50, 58, 70, null, `rgba(110,220,255,${.5 + .3 * Math.sin(this.t * 10)})`, 3);
      }
      if (this.rapid > 0) glow(c, this.x, this.y - 55, 74, '#ffc93a', .35);
    }

    /** Draws the hero at the origin (feet at 0,0) from an animation snapshot. */
    static sprite(c, p) {
      const t = p.t, st = p.state, run = st === 'run' || (st === 'shoot' && p.vx > 60 && p.grounded), ph = p.runPhase || 0;
      let lean = 0, bob = Math.sin(t * 2.6) * 1.6, l1 = -.1, l1b = -.06, l2 = .16, l2b = .1, armB = -.25, armB2 = .35, rot = 0;
      if (run) {
        lean = .17; bob = -Math.abs(Math.sin(ph)) * 5;
        l1 = Math.sin(ph) * .95; l1b = l1 - .35 - Math.max(0, -Math.cos(ph)) * 1.1 + .1;
        l2 = Math.sin(ph + Math.PI) * .95; l2b = l2 - .35 - Math.max(0, Math.cos(ph)) * 1.1 + .1;
        armB = -Math.sin(ph) * .8; armB2 = armB + 1.1;
      } else if (st === 'jump') {
        const up = p.vy < 0; lean = up ? .12 : -.06; l1 = up ? .95 : .45; l1b = up ? -.35 : .05; l2 = up ? -.35 : -.3; l2b = up ? -1.1 : -.7; armB = -1; armB2 = -.5;
      } else if (st === 'hurt') { lean = -.35; l1 = .35; l1b = .1; l2 = -.15; l2b = -.5; armB = 1.6; armB2 = 2.1; }
      else if (st === 'dead') { rot = -Math.min(1.5, (p.deadT || 0) * 3.2); l1 = .4; l1b = .1; l2 = -.1; l2b = -.4; armB = 2; armB2 = 2.4; }
      else if (st === 'victory') { armB = -2.35 + Math.sin(t * 8) * .18; armB2 = -2.75 + Math.sin(t * 8) * .2; l1 = -.2; l1b = -.16; l2 = .2; l2b = .16; bob = -Math.abs(Math.sin(t * 5)) * 3; }
      else if (st === 'shoot') { lean = -.06; l1 = -.32; l1b = -.18; l2 = .34; l2b = .14; }
      if (p.teeter > 0 && st === 'idle') { lean = .22 + Math.sin(t * 18) * .1; armB = -2 + Math.sin(t * 22) * .6; armB2 = armB; }

      if (st !== 'dead') { c.globalAlpha *= .9; Draw.ellipse(c, 0, 1, 26, 5, 'rgba(0,0,0,.35)'); c.globalAlpha /= .9; }
      const sq = p.squash || 0; c.scale(1 + sq * .12, 1 - sq * .12);
      if (rot) { c.translate(0, -14); c.rotate(rot); c.translate(0, 8); }
      const hipY = -46 + bob, aim = p.aim || 0, aiming = st === 'shoot' || p.shootT > 0;

      // Back leg
      const b = Draw.limb(c, -3, hipY, l2, 23, l2b, 22, 11, '#27407f'); boot(b.x, b.y, l2b);
      c.save(); c.translate(0, hipY); c.rotate(lean);
      // Energy scarf: flows with speed
      const wind = U.clamp((p.vx || 0) / 310, 0, 1) + .15, f1 = Math.sin(t * 9) * 6, f2 = Math.sin(t * 9 - 1.2) * 9;
      c.beginPath(); c.moveTo(-4, -37);
      c.bezierCurveTo(-22, -37 + f1, -30 - wind * 18, -30 + f1 - wind * 8, -34 - wind * 36, -20 + f2 - wind * 18);
      c.bezierCurveTo(-30 - wind * 14, -18 + f1, -20, -26 + f1, -4, -28); c.closePath();
      c.fillStyle = '#ff3d71'; c.fill(); c.strokeStyle = '#8f1440'; c.lineWidth = 2; c.stroke();
      // Back arm
      Draw.limb(c, -4, -32, armB, 17, armB2, 16, 9, '#27407f');
      // Jetpack
      Draw.round(c, -23, -38, 15, 28, 5, '#8c97b8', '#10183a', 2.5); Draw.round(c, -20, -34, 4, 18, 2, '#5ff');
      if (st === 'jump' && p.vy < 100) { glow(c, -15, -2, 26, '#39d8ff', .9); Draw.poly(c, [-20, -9, -10, -9, -15, 10 + Math.random() * 12], '#bff'); }
      // Torso
      const tg = c.createLinearGradient(-14, -40, 14, 0);
      tg.addColorStop(0, '#5aa2ff'); tg.addColorStop(.5, '#2f63e0'); tg.addColorStop(1, '#1b2f86');
      Draw.poly(c, [-13, -36, 11, -38, 15, -24, 10, 2, -10, 2, -14, -18], tg, '#0a1024', 2.5);
      Draw.poly(c, [-2, -34, 11, -35, 13, -23, 5, -16, -5, -22], '#dfe8ff', '#0a1024', 1.5);
      Draw.ellipse(c, 5, -26, 4.2, 4.2, '#3df2ff'); glow(c, 5, -26, 17, '#3df2ff', .6 + .3 * Math.sin(t * 6));
      Draw.round(c, -11, -4, 22, 6, 2, '#ffcf3a', '#0a1024', 1.5);
      c.restore();
      // Front leg
      const f = Draw.limb(c, 4, hipY, l1, 23, l1b, 22, 12, '#3a62d8');
      Draw.ellipse(c, f.kx, f.ky, 5.5, 5.5, '#dfe8ff', '#0a1024', 1.5); boot(f.x, f.y, l1b);
      // Head
      c.save(); c.translate(0, hipY); c.rotate(lean); c.translate(3, -51); c.rotate(aiming ? aim * .3 : 0);
      const hg = c.createRadialGradient(-5, -7, 2, 0, 0, 18);
      hg.addColorStop(0, '#fff'); hg.addColorStop(.5, '#c9d6f7'); hg.addColorStop(1, '#6d7fb8');
      Draw.ellipse(c, 0, 0, 16, 16.5, hg, '#0a1024', 2.5);
      const vg = c.createLinearGradient(0, -8, 16, 8); vg.addColorStop(0, '#0d3a66'); vg.addColorStop(.5, '#21c7ff'); vg.addColorStop(1, '#0b2b57');
      c.beginPath(); c.moveTo(-2, -8); c.quadraticCurveTo(12, -11, 15, -2); c.quadraticCurveTo(15, 8, 6, 9); c.quadraticCurveTo(-4, 8, -2, -8); c.fillStyle = vg; c.fill();
      c.strokeStyle = '#0a1024'; c.lineWidth = 2; c.stroke();
      Draw.line(c, 4, -5, 10, -4, 'rgba(255,255,255,.85)', 2.5);
      Draw.poly(c, [-10, -13, -1, -23, 5, -15], '#ff3d71', '#0a1024', 2); Draw.ellipse(c, -8, 1, 4, 5, '#ffcf3a', '#0a1024', 1.5);
      c.restore();
      // Front arm and blaster
      if (st === 'victory') Draw.limb(c, 4, hipY - 32, -armB, 17, -armB2, 17, 10, '#3a62d8');
      else if (st === 'dead' || st === 'hurt') Draw.limb(c, 4, hipY - 32, -.9, 17, -1.2, 16, 10, '#3a62d8');
      else {
        const a = aiming ? aim : run ? .35 + Math.sin(ph * 2) * .06 : .28, kick = p.fireCd > .1 ? 4 : 0;
        c.save(); c.translate(5, hipY - 31); c.rotate(a);
        Draw.line(c, 0, 0, 20 - kick, 2, '#0a1024', 14); Draw.line(c, 0, 0, 20 - kick, 2, '#3a62d8', 10);
        c.translate(-kick, 0);
        Draw.poly(c, [15, -7, 42, -6, 46, -2, 46, 4, 28, 6, 26, 14, 19, 14, 17, 6], '#39405f', '#0a1024', 2);
        Draw.round(c, 22, -5, 18, 4, 2, '#3df2ff'); Draw.ellipse(c, 46, 1, 3, 4, '#bff');
        Draw.ellipse(c, 19, 4, 5.5, 5.5, '#dfe8ff', '#0a1024', 1.5); c.restore();
      }
      function boot(x, y, a) {
        c.save(); c.translate(x, y); c.rotate(U.clamp(-a * .6, -.2, 1));
        Draw.poly(c, [-8, -7, 5, -7, 12, 0, 12, 5, -8, 5], '#dfe8ff', '#0a1024', 2); Draw.line(c, -7, 5, 11, 5, '#3df2ff', 2); c.restore();
      }
    }
  }
  INV.Player = Player;
})();
