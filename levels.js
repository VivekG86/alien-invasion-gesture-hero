/* levels.js — level builder, the five level layouts, obstacles, pickups, waves and checkpoints. */
'use strict';
(() => {
  const { CFG, U, Draw, glow, Collision } = INV, G = CFG.GROUND;

  /* Tiny layout language: each call places something and moves the cursor forward. */
  class Builder {
    constructor() { this.x = 900; this.pits = []; this.obstacles = []; this.platforms = []; this.pickups = []; this.waves = []; this.checkpoints = []; }
    run(d = 320) { this.x += d; return this; }
    solid(kind, w, h) { this.obstacles.push({ kind, x: this.x, w, h, solid: true }); this.x += w + 260; return this; }
    hazard(kind, w, h, o) { this.obstacles.push(Object.assign({ kind, x: this.x, w, h, t: 0 }, o)); this.x += w + 260; return this; }
    mine() { return this.hazard('mine', 44, 20); }
    spikes() { return this.hazard('spikes', 78, 34); }
    barrier() { return this.hazard('barrier', 24, 96); }
    laserGate(phase = 0) { return this.hazard('gate', 30, 330, { phase }); }
    icicle() { return this.hazard('icicle', 24, 60, { air: true }); }
    pit(w) { this.pits.push({ x: this.x, w }); this.coins(3, this.x + w / 2 - 50, 165); this.x += w + 300; return this; }
    /** Wide pit bridged by one moving platform. */
    bridge(w, mode, amp, speed = 1) {
      this.pits.push({ x: this.x, w });
      const pw = 220, x = this.x + w / 2 - pw / 2;
      this.platforms.push({ x, y: G, w: pw, ox: x, oy: G - 10, mode, amp, speed, dx: 0, t: 0 });
      this.x += w + 300; return this;
    }
    coins(n, x = this.x, h = 60) { for (let i = 0; i < n; i++) this.pickups.push({ kind: 'coin', x: x + i * 46, y: G - h - Math.sin((i + .5) / n * Math.PI) * 24, t: i * .3 }); if (x === this.x) this.x += n * 46 + 60; return this; }
    power(kind) { this.pickups.push({ kind, x: this.x, y: G - 70, t: 0 }); this.x += 140; return this; }
    /** Enemies enter from the right once the hero reaches this point. */
    wave(...types) { this.waves.push({ x: this.x, types, gate: false }); this.x += 480; return this; }
    /** Ambush: an energy wall blocks the way until every alien is destroyed. */
    ambush(...types) { this.waves.push({ x: this.x, types, gate: true }); this.x += 760; return this; }
    check() { this.checkpoints.push(this.x); this.x += 160; return this; }
    end() { this.length = this.x + 400; return this; }
  }

  const DEFS = [
    {
      name: 'ALIEN LANDING ZONE', theme: 'city', dust: '#8a7bd8', par: 100, hpScale: 1, speedScale: 1, rate: .8, dmgScale: .8, edgeGrace: 2, pitDamage: 20,
      intro: 'Alien scouts have landed in Neo City. Fight through the streets!',
      build: b => b.coins(4).wave('soldier').run(120).solid('debris', 80, 58).coins(4).wave('soldier', 'soldier').solid('car', 120, 64)
        .power('energy').wave('soldier', 'flyer').mine().solid('debris', 80, 72).check().ambush('soldier', 'soldier', 'flyer', 'soldier')
        .coins(5).solid('car', 120, 64).mine().power('rapid').wave('soldier', 'robot').solid('debris', 90, 66).run(60)
        .ambush('flyer', 'soldier', 'soldier', 'robot').coins(5).mine().power('energy').wave('soldier', 'flyer', 'soldier').coins(5).end()
    },
    {
      name: 'DESERT INVASION', theme: 'desert', dust: '#e0a868', par: 115, hpScale: 1, speedScale: 1.1, rate: .95, dmgScale: .9, edgeGrace: 1.8, pitDamage: 22,
      intro: 'War machines stalk the dunes. Mind the pits!',
      build: b => b.coins(4).wave('soldier', 'soldier').pit(120).wave('robot').solid('rock', 96, 70).pit(140).coins(4)
        .wave('strider').mine().power('energy').pit(150).check().ambush('soldier', 'crawler', 'strider', 'crawler').solid('rock', 90, 62)
        .pit(150).spikes().power('rapid').wave('robot', 'flyer', 'soldier').pit(140).mine().solid('rock', 96, 76).coins(5)
        .ambush('flyer', 'strider', 'soldier', 'armored').pit(160).power('energy').wave('crawler', 'soldier', 'robot').spikes().coins(5).end()
    },
    {
      name: 'FROZEN PLANET', theme: 'ice', dust: '#dff4ff', par: 125, hpScale: 1.1, speedScale: 1.25, rate: 1.05, dmgScale: 1, edgeGrace: 1.5, pitDamage: 24,
      intro: 'Slippery ice and swift hunters. Release PAPER early to stop in time!',
      build: b => b.coins(4).wave('crawler', 'crawler').solid('ice', 90, 66).pit(140).icicle().wave('soldier', 'flyer', 'crawler')
        .spikes().solid('ice', 100, 80).pit(150).power('energy').wave('robot', 'crawler').icicle().icicle().check()
        .ambush('crawler', 'crawler', 'flyer', 'robot', 'crawler').pit(160).spikes().solid('ice', 90, 70).power('shield').wave('armored', 'flyer')
        .pit(150).icicle().spikes().coins(5).wave('strider', 'crawler', 'crawler').pit(160).power('rapid')
        .ambush('flyer', 'flyer', 'armored', 'crawler', 'soldier').solid('ice', 100, 84).power('energy').spikes().coins(5).end()
    },
    {
      name: 'ALIEN INDUSTRIAL BASE', theme: 'factory', dust: '#9fae86', par: 140, hpScale: 1.15, speedScale: 1.3, rate: 1.1, dmgScale: .95, edgeGrace: 1.6, pitDamage: 22,
      intro: 'Their weapons factory. Ride the platforms and dodge the laser barriers!',
      build: b => b.coins(4).wave('robot', 'soldier').barrier().bridge(470, 'v', 50).wave('robot', 'flyer').solid('crate', 92, 78).laserGate()
        .power('energy').pit(150).barrier().wave('armored', 'robot').bridge(470, 'h', 60).check()
        .ambush('robot', 'flyer', 'robot', 'crawler', 'armored').laserGate(.5).barrier().power('rapid').bridge(465, 'v', 60, 1.2)
        .wave('strider', 'robot').solid('crate', 92, 84).mine().barrier().power('shield').wave('flyer', 'flyer', 'robot').bridge(475, 'h', 55, 1.1)
        .laserGate(.3).ambush('armored', 'robot', 'flyer', 'robot', 'strider').power('energy').pit(160).barrier().coins(5).end()
    },
    {
      name: 'THE MOTHERSHIP', theme: 'mother', dust: '#c77bff', par: 170, hpScale: 1.25, speedScale: 1.4, rate: 1.2, dmgScale: 1.05, edgeGrace: 1.5, pitDamage: 24,
      intro: 'The heart of the invasion. Destroy the mothership and save Earth!',
      build: b => b.coins(4).wave('soldier', 'crawler', 'flyer').barrier().pit(150).wave('robot', 'crawler', 'robot').laserGate().spikes()
        .power('energy').ambush('soldier', 'soldier', 'flyer', 'armored', 'crawler').bridge(470, 'v', 60, 1.2).barrier().wave('strider', 'flyer', 'crawler')
        .solid('crate', 92, 84).pit(160).power('rapid').check().ambush('robot', 'flyer', 'armored', 'crawler', 'robot', 'flyer').laserGate(.4).bridge(475, 'h', 55, 1.2)
        .mine().barrier().power('shield').wave('armored', 'strider').pit(160).spikes().wave('flyer', 'flyer', 'crawler', 'crawler')
        .power('energy').bridge(470, 'v', 70, 1.3).check().ambush('armored', 'robot', 'flyer', 'strider', 'crawler', 'armored', 'flyer').power('energy').barrier().coins(6).end()
    }
  ];

  class Level {
    constructor(game, index) {
      const d = DEFS[index], b = new Builder(); d.build(b);
      Object.assign(this, { g: game, index, t: 0 }, d, { pits: b.pits, obstacles: b.obstacles, platforms: b.platforms, pickups: b.pickups, waves: b.waves, checkpoints: b.checkpoints, length: b.length });
      this.queue = []; this.checkpoint = 0;
    }
    dmg(n) { return Math.round(n * this.dmgScale); }
    hazardAhead(x, d) {
      return this.pits.some(p => p.x + p.w > x && p.x < x + d) || this.obstacles.some(o => !o.gone && o.kind !== 'gate' && o.kind !== 'icicle' && o.x + o.w > x && o.x < x + d);
    }
    drop(kind, x, y) { if (this.pickups.length < 160) this.pickups.push({ kind, x, y, t: 0, vy: -260, fall: true, life: 14 }); }
    /** Start from a checkpoint: everything behind it is already done. */
    skipTo(x) {
      this.checkpoint = x; this.waves = this.waves.filter(w => w.x >= x - 10);
      this.pickups = this.pickups.filter(p => p.x > x - 200);
    }

    update(dt) {
      const g = this.g, p = g.player, hb = p.hitbox(); this.t += dt;
      for (const pl of this.platforms) {
        pl.t += dt; const s = Math.sin(pl.t * pl.speed * 1.5), px = pl.x;
        pl.x = pl.ox + (pl.mode === 'h' ? s * pl.amp : 0); pl.y = pl.oy - (pl.mode === 'v' ? (s + 1) * pl.amp * .8 : 12); pl.dx = pl.x - px;
      }
      for (const w of this.waves) if (!w.done && p.x >= w.x) {
        w.done = true;
        w.types.forEach((type, i) => this.queue.push({ type, t: i * (w.gate ? 1.05 : .8), gate: w.gate }));
        if (w.gate) { g.gate = { wall: p.x + 520, t: 0 }; g.ui.toast('⚠ AMBUSH!  ✊ DEFEAT ALL ALIENS', 'warn'); g.audio.play('alien'); }
      }
      for (const q of this.queue) { q.t -= dt; if (q.t <= 0) { q.done = true; g.enemies.spawn(q.type, { gate: q.gate }); } }
      this.queue = this.queue.filter(q => !q.done);
      if (g.gate) {
        g.gate.t += dt;
        if (!this.queue.some(q => q.gate) && !g.enemies.alive(e => e.gate)) {
          g.fx.explosion(g.gate.wall, G - 120, 1.4, ['#fff', '#3df2ff', '#b56bff']); g.audio.play('power');
          g.gate = null; g.addScore(250, p.x, p.y - 120); g.ui.toast('AREA CLEAR!  ✋ RUN', 'good');
        }
      }
      for (const cp of this.checkpoints) if (p.x > cp && this.checkpoint < cp) { this.checkpoint = cp; g.ui.toast('CHECKPOINT', 'good'); g.audio.play('coin'); }

      for (const o of this.obstacles) {
        if (o.solid || o.gone || Math.abs(o.x - p.x) > 900) continue;
        o.t += dt;
        if (o.kind === 'icicle') {
          if (p.x > o.x - 190 && p.x < o.x + 60 && !o.fall) o.fall = .45;
          if (o.fall) { o.fall -= dt; if (o.fall <= 0) { o.gone = true; g.shots.shot({ kind: 'icicle', x: o.x + 12, y: 130, vy: 60, g: 1100, r: 15, dmg: this.dmg(11) }); } }
          continue;
        }
        if (!p.vulnerable()) continue;
        if (o.kind === 'gate' && !this.gateOn(o)) continue;
        const pad = o.kind === 'gate' || o.kind === 'barrier' ? 2 : 8;
        if (Collision.rects(hb, { x: o.x + pad, y: G - o.h + 8, w: o.w - pad * 2, h: o.h })) {
          p.hurt(this.dmg(o.kind === 'mine' ? 18 : 12));
          if (o.kind === 'mine') { o.gone = true; g.fx.explosion(o.x + 22, G - 10, 1.2); g.audio.play('boom'); p.vy = -380; p.grounded = false; p.plat = null; }
        }
      }
      for (const k of this.pickups) {
        k.t += dt;
        if (k.fall) { k.vy += 800 * dt; k.y = Math.min(G - 34, k.y + k.vy * dt); if (k.y >= G - 34) k.vy = 0; k.life -= dt; if (k.life < 0) k.gone = true; }
        const dx = p.x - k.x, dy = p.y - 50 - k.y, dist = Math.hypot(dx, dy);
        if (p.state === 'dead') continue;
        if (dist < 160 || (k.fall && k.t > .7 && dist < 900)) { const s = (dist < 160 ? 520 : 460) * dt / Math.max(dist, 1); k.x += dx * s; k.y += dy * s; }  // magnet
        if (dist < 46) { k.gone = true; this.collect(k); }
      }
      this.pickups = this.pickups.filter(k => !k.gone);
    }
    gateOn(o) { return ((this.t + (o.phase || 0) * 3) % 3) < 1.25; }
    gateSoon(o) { return ((this.t + (o.phase || 0) * 3) % 3) > 2.45; }
    collect(k) {
      const g = this.g, p = g.player;
      if (k.kind === 'coin') { g.coins++; g.addScore(50); g.audio.play('coin'); g.fx.burst(k.x, k.y, 5, ['#ffe14a', '#fff'], 130); return; }
      g.audio.play('power'); g.fx.ring(p.x, p.y - 50, 110, '#7dff9a'); g.addScore(100);
      if (k.kind === 'energy') { p.hp = Math.min(CFG.MAX_HP, p.hp + 30); g.fx.text(p.x, p.y - 110, '+30 ENERGY', '#7dff9a'); }
      if (k.kind === 'rapid') { p.rapid = 9; g.fx.text(p.x, p.y - 110, 'RAPID FIRE!', '#ffd84a'); }
      if (k.kind === 'shield') { p.shield = 10; g.fx.text(p.x, p.y - 110, 'SHIELD!', '#6fd8ff'); }
    }

    /** Short gesture prompt above the hero while learning (levels 1 and 2). */
    prompt(p) {
      if (this.index > 1) return null;
      const near = this.pits.find(q => q.x > p.x - 20 && q.x - p.x < 190) || this.obstacles.find(o => !o.gone && o.x > p.x - 20 && o.x - p.x < 210);
      if (near && p.grounded) return '✌ SCISSORS: JUMP';
      if (this.index === 0 && this.g.enemies.alive(e => e.x - p.x < 780 && e.x > p.x)) return '✊ ROCK: SHOOT';
      if (this.index === 0 && p.vx < 30 && p.grounded && !this.g.gate) return '✋ PAPER: RUN';
      return null;
    }

    draw(c) {
      const g = this.g, x0 = g.camX - 160, x1 = g.camX + CFG.W + 160, t = this.t;
      for (const pl of this.platforms) if (pl.x + pl.w > x0 && pl.x < x1) {
        glow(c, pl.x + pl.w / 2, pl.y + 24, 90, '#3df2ff', .5);
        for (const x of [30, pl.w - 30]) Draw.poly(c, [pl.x + x - 10, pl.y + 24, pl.x + x + 10, pl.y + 24, pl.x + x, pl.y + 46 + Math.random() * 10], '#8ff');
        const gr = c.createLinearGradient(0, pl.y, 0, pl.y + 26); gr.addColorStop(0, '#8fa4c8'); gr.addColorStop(1, '#2a3350');
        Draw.poly(c, [pl.x, pl.y, pl.x + pl.w, pl.y, pl.x + pl.w - 16, pl.y + 26, pl.x + 16, pl.y + 26], gr, '#0a1024', 3);
        Draw.line(c, pl.x + 4, pl.y + 1, pl.x + pl.w - 4, pl.y + 1, '#3df2ff', 4);
        for (let i = 0; i < 5; i++) Draw.poly(c, [pl.x + 26 + i * 30, pl.y + 8, pl.x + 38 + i * 30, pl.y + 8, pl.x + 32 + i * 30, pl.y + 19, pl.x + 20 + i * 30, pl.y + 19], '#ffcf3a');
      }
      for (const cp of this.checkpoints) if (cp > x0 && cp < x1) {
        const on = this.checkpoint >= cp, col = on ? '#4dff9a' : '#7a88b8';
        Draw.line(c, cp, G, cp, G - 130, '#556', 6); Draw.line(c, cp, G, cp, G - 130, col, 2); glow(c, cp, G - 130, on ? 60 : 26, col, .8);
        const w = Math.sin(t * 5) * 5; Draw.poly(c, [cp, G - 128, cp + 54, G - 118 + w, cp, G - 90], col);
      }
      for (const o of this.obstacles) if (!o.gone && o.x + o.w > x0 && o.x < x1) { c.save(); c.translate(o.x, G); this.drawObstacle(c, o, t); c.restore(); }
      for (const k of this.pickups) if (k.x > x0 && k.x < x1 && !(k.life < 3 && (k.life * 8 | 0) % 2)) Level.drawPickup(c, k);
      if (g.gate) {
        const x = g.gate.wall, a = Math.min(1, g.gate.t * 2); c.globalAlpha = a;
        glow(c, x, G - 200, 220, '#b03dff', .35); c.fillStyle = 'rgba(176,61,255,.22)'; c.fillRect(x - 14, 60, 28, G - 60);
        for (let i = 0; i < 4; i++) { c.beginPath(); for (let y = 60; y <= G; y += 26) c.lineTo(x + Math.sin(y * .05 + t * 9 + i * 1.7) * (12 - i * 2), y); c.strokeStyle = i % 2 ? '#3df2ff' : '#d58bff'; c.lineWidth = 2.5; c.stroke(); }
        Draw.poly(c, [x - 24, G, x + 24, G, x + 16, G - 24, x - 16, G - 24], '#39324f', '#d58bff', 2); c.globalAlpha = 1;
      }
    }
    drawObstacle(c, o, t) {
      const w = o.w, h = o.h, O = '#0a0a1c';
      switch (o.kind) {
        case 'debris':
          Draw.poly(c, [0, 0, 4, -h * .5, w * .2, -h, w * .5, -h * .94, w * .82, -h, w, -h * .45, w, 0], '#4a4668', O, 3);
          Draw.poly(c, [w * .2, -h, w * .5, -h * .94, w * .42, -h * .5, w * .12, -h * .4], '#6c6892');
          Draw.poly(c, [w * .5, -h * .94, w * .82, -h, w * .9, -h * .5, w * .55, -h * .42], '#5a5680');
          Draw.line(c, w * .3, -h * .7, w * .16, -h - 18, '#8a7a6a', 4); Draw.line(c, w * .7, -h * .8, w * .84, -h - 12, '#8a7a6a', 4);
          glow(c, w * .5, -6, 46, '#ff6a2e', .35 + .2 * Math.sin(t * 7 + o.x)); break;
        case 'car':
          Draw.poly(c, [0, -12, 4, -36, 26, -40, 42, -h, 92, -h, 108, -40, w, -34, w, -12], '#b2325a', O, 3);
          Draw.poly(c, [32, -40, 45, -h + 5, 64, -h + 5, 64, -40], '#16304f', '#5ad', 1.5); Draw.poly(c, [69, -40, 69, -h + 5, 89, -h + 5, 100, -40], '#16304f', '#5ad', 1.5);
          for (const x of [26, 94]) { Draw.ellipse(c, x, -12, 13, 12, '#15131f', '#667', 4); Draw.ellipse(c, x, -12, 4, 4, '#3df2ff'); }
          Draw.line(c, 8, -26, 112, -24, '#ff7aa8', 2); glow(c, 6, -30, 26, '#ffdf7a', .6); break;
        case 'rock': {
          const g = c.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, '#d68a4c'); g.addColorStop(1, '#5e2b1c');
          Draw.poly(c, [0, 0, 8, -h * .55, w * .26, -h, w * .7, -h, w * .94, -h * .6, w, 0], g, '#36140c', 3); Draw.poly(c, [w * .26, -h, w * .52, -h, w * .4, -h * .45, 12, -h * .5], '#eba866');
          Draw.line(c, w * .6, -h * .9, w * .52, -h * .3, '#5e2b1c', 3); break;
        }
        case 'ice': {
          const g = c.createLinearGradient(0, -h, w, 0); g.addColorStop(0, '#f2fcff'); g.addColorStop(.5, '#86d4f5'); g.addColorStop(1, '#2d73b4');
          Draw.poly(c, [0, 0, 4, -h * .85, w * .18, -h, w * .86, -h, w, -h * .75, w, 0], g, '#164a7c', 3); c.globalAlpha = .6;
          Draw.poly(c, [w * .18, -h, w * .46, -h, w * .25, -h * .25, 6, -h * .4], '#fff'); c.globalAlpha = 1; Draw.line(c, w * .6, -h * .8, w * .8, -h * .3, '#dff6ff', 2); break;
        }
        case 'crate':
          Draw.round(c, 0, -h, w, h, 5, '#4d5a4a', O, 3); Draw.line(c, 8, -h + 8, w - 8, -8, '#2e382c', 7); Draw.line(c, w - 8, -h + 8, 8, -8, '#2e382c', 7);
          Draw.round(c, 5, -h + 5, w - 10, h - 10, 3, null, '#83946f', 4); Draw.ellipse(c, w / 2, -h / 2, 14, 14, '#1a2418', '#b6ff2e', 2.5); glow(c, w / 2, -h / 2, 32, '#b6ff2e', .4 + .3 * Math.sin(t * 5)); break;
        case 'mine': {
          const on = Math.sin(t * 12) > 0; Draw.ellipse(c, w / 2, -2, w / 2, 8, '#23202f', O, 2);
          c.beginPath(); c.arc(w / 2, -4, 17, Math.PI, 0); c.closePath(); c.fillStyle = '#5a5470'; c.fill(); c.strokeStyle = O; c.lineWidth = 2.5; c.stroke();
          for (const a of [-2.5, -2, -1.57, -1.1, -.6]) Draw.line(c, w / 2 + Math.cos(a) * 16, -4 + Math.sin(a) * 16, w / 2 + Math.cos(a) * 24, -4 + Math.sin(a) * 24, '#9a94b4', 4);
          Draw.ellipse(c, w / 2, -12, 5, 5, on ? '#ff2d4f' : '#611'); if (on) glow(c, w / 2, -12, 42, '#ff2d4f', .9); break;
        }
        case 'spikes': {
          const ice = this.theme === 'ice', mom = this.theme === 'mother';
          for (let i = 0; i < 4; i++) { const x = i * w / 4; Draw.poly(c, [x, 0, x + w / 8 + (i % 2 ? 4 : -3), -h - (i % 2 ? 8 : 0), x + w / 4, 0], ice ? '#a9e4ff' : mom ? '#c04dff' : '#c9a98a', ice ? '#2d73b4' : mom ? '#3a0a5e' : '#4a2c18', 2.5); Draw.line(c, x + w / 8, -4, x + w / 8 - 1, -h * .7, 'rgba(255,255,255,.6)', 2); }
          glow(c, w / 2, -8, 52, ice ? '#6cf' : '#f5a', .25); break;
        }
        case 'barrier': {
          const a = .75 + .25 * Math.sin(t * 24); glow(c, w / 2, -h / 2, 78, '#ff2d55', .5); c.globalAlpha = a;
          Draw.line(c, w / 2, -12, w / 2, -h + 6, '#ff2d55', 12); Draw.line(c, w / 2, -12, w / 2, -h + 6, '#fff', 4); c.globalAlpha = 1;
          Draw.poly(c, [-10, 0, w + 10, 0, w + 2, -16, -2, -16], '#454e60', O, 2.5); Draw.ellipse(c, w / 2, -h, 10, 8, '#8893a8', O, 2.5); break;
        }
        case 'gate': {
          const on = this.gateOn(o), soon = this.gateSoon(o), x = w / 2;
          Draw.poly(c, [-12, 0, w + 12, 0, w + 4, -14, -4, -14], '#454e60', O, 2.5); Draw.round(c, -6, -h - 10, w + 12, 22, 5, '#5b667c', O, 2.5);
          if (on) { glow(c, x, -h / 2, 190, '#ff3df0', .35); Draw.line(c, x, -14, x, -h + 10, '#ff3df0', 18); Draw.line(c, x, -14, x, -h + 10, '#fff', 6); }
          else { c.setLineDash([6, 14]); Draw.line(c, x, -14, x, -h + 10, soon ? '#ff3df0' : 'rgba(120,255,160,.5)', 3); c.setLineDash([]); }
          const col = on ? '#ff2d55' : soon ? '#ffcf3a' : '#4dff9a'; Draw.ellipse(c, x, -h + 1, 7, 7, col); glow(c, x, -h + 1, 34, col, .9); break;
        }
        case 'icicle': {
          const s = o.fall ? Math.sin(t * 70) * 3 : 0;
          c.translate(12 + s, 0); Draw.poly(c, [-40, -G + 96, 40, -G + 96, 24, -G + 116, -20, -G + 114], '#7cb8dd', '#164a7c', 2); Draw.poly(c, [-14, -G + 112, 14, -G + 112, 0, -G + 168], '#d4f2ff', '#4aa0d4', 2); break;
        }
      }
    }
    static drawPickup(c, k) {
      const y = k.y + Math.sin(k.t * 4) * 5;
      c.save(); c.translate(k.x, y);
      if (k.kind === 'coin') {
        const s = Math.cos(k.t * 5); glow(c, 0, 0, 30, '#ffcf3a', .6); c.scale(Math.max(.15, Math.abs(s)), 1);
        Draw.ellipse(c, 0, 0, 14, 14, '#ffc21f', '#8a5a00', 2.5); Draw.ellipse(c, 0, 0, 9, 9, '#ffe884'); Draw.poly(c, [2, -7, -4, 1, 0, 1, -2, 7, 4, -1, 0, -1], '#b97a00');
      } else {
        const col = { energy: '#4dff9a', rapid: '#ffcf3a', shield: '#5fd0ff' }[k.kind];
        glow(c, 0, 0, 56, col, .7); c.save(); c.rotate(k.t); Draw.poly(c, [0, -25, 22, -12, 22, 12, 0, 25, -22, 12, -22, -12], 'rgba(8,14,40,.85)', col, 3); c.restore();
        if (k.kind === 'energy') { Draw.round(c, -4, -12, 8, 24, 2, col); Draw.round(c, -12, -4, 24, 8, 2, col); }
        if (k.kind === 'rapid') Draw.poly(c, [4, -14, -9, 3, -1, 3, -4, 14, 9, -4, 1, -4], col);
        if (k.kind === 'shield') Draw.poly(c, [0, -13, 11, -8, 9, 5, 0, 13, -9, 5, -11, -8], col);
      }
      c.restore();
    }
  }
  Level.DEFS = DEFS;
  INV.Level = Level;
})();
