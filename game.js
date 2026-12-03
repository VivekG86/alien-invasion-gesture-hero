/* game.js — the engine: one requestAnimationFrame loop, state machine, camera, scoring and level flow. */
'use strict';
(() => {
  const { CFG, U, Draw, glow, Store } = INV;
  const STEP = 1 / 60;
  class Game {
    constructor() {
      this.canvas = document.getElementById('game'); this.ctx = this.canvas.getContext('2d', { alpha: false });
      this.gesture = new INV.GestureController(); this.audio = new INV.AudioManager(); this.fx = new INV.Effects(); this.bg = new INV.Background();
      this.shots = new INV.ProjectileManager(this); this.enemies = new INV.EnemyManager(this); this.player = new INV.Player(this); this.ui = new INV.UI(this);
      this.inputNow = () => performance.now();
      this.state = 'menu'; this.clock = 0; this.camX = 0; this.score = this.kills = this.coins = this.totalKills = 0; this.timers = []; this.levelsDone = new Set(); this.pendingLevel = 0; this.raf = 0; this.last = 0; this.slow = 0;
      this.gesture.onStatus = () => this.ui.camStatus();
      this.gesture.onLost = msg => { if (this.state === 'playing') this.pause('📷 ' + msg); else this.ui.toast(msg, 'warn'); };
      addEventListener('resize', () => this.resize());
      addEventListener('keydown', e => { if (e.key === 'Escape' && !this.ui.fading) { if (this.state === 'playing') this.pause(); else if (this.state === 'paused' && this.ui.screen === 'pause') this.action('resume'); } });
      document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') this.pause(); });
      addEventListener('pagehide', () => this.gesture.stop());
      addEventListener('pointerdown', () => this.audio.unlock());
      this.resize(); this.ui.show('menu'); this.audio.music('menu'); this.startLoop();
    }
    resize() {
      const r = this.canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2), w = Math.round(U.clamp(r.width * d, 320, 1920));
      this.canvas.width = w; this.canvas.height = Math.round(w * CFG.H / CFG.W); this.scale = w / CFG.W;
    }
    startLoop() {                     // only ever one loop
      if (this.raf) return; this.last = performance.now();
      const tick = now => { this.raf = requestAnimationFrame(tick); const dt = U.clamp((now - this.last) / 1000, 0, .1); this.last = now; this.frame(dt); };
      this.raf = requestAnimationFrame(tick);
    }
    frame(dt) {
      this.clock += dt; this.ui.update(dt);
      if (this.state === 'playing' || this.state === 'cinematic') { let left = dt; while (left > 1e-4) { const s = Math.min(STEP, left); this.step(s); left -= s; if (this.state !== 'playing' && this.state !== 'cinematic') break; } }
      this.render(dt);
    }
    bossActive() { return !!this.boss && this.boss.state !== 'dead'; }
    after(t, fn) { this.timers.push({ t, fn }); }
    clearTimers() { this.timers = []; }
    addScore(n, x, y) { this.score += n; if (x !== undefined) this.fx.text(x, y, '+' + n, '#ffe14a', 20); }

    /* ---- simulation ---- */
    step(dt) {
      if (this.state === 'cinematic') { this.cine += dt; this.fx.update(dt); if (!this.cineBoom && this.cine > 4.2) { this.cineBoom = true; this.audio.play('bossDie'); this.ui.banner('EARTH IS SAVED', '', 'win', 4); } if (this.cine > 9) this.victory(); return; }
      if (this.slow > 0) { this.slow -= dt; dt *= .35; }
      const p = this.player, due = [];
      for (const t of this.timers) { t.t -= dt; if (t.t <= 0) due.push(t); }
      if (due.length) { this.timers = this.timers.filter(t => t.t > 0); for (const t of due) t.fn(); }
      if (!this.boss) this.time += dt; else if (this.boss.state === 'fight') this.time += dt;
      this.level.update(dt); p.update(dt); if (this.state !== 'playing') return;
      this.enemies.update(dt); this.shots.update(dt); if (this.boss) this.boss.update(dt); this.fx.update(dt);
      if (!this.boss && p.x >= this.level.length && p.state !== 'dead') this.startBoss();
      if (this.boss) this.camX += (this.arenaX - this.camX) * U.ease(4, dt);
      else { const tx = p.x - 330 + U.clamp(p.vx * .12, 0, 40); this.camX = Math.max(this.camX > tx + 260 ? tx : this.camX - 60 * dt, this.camX + (tx - this.camX) * U.ease(7, dt), 0); this.camX = Math.max(0, this.camX); }
    }
    loadLevel(i, o = {}) {
      this.level = new INV.Level(this, i); this.bg.load(this.level.theme); this.fx.clear(); this.enemies.clear(); this.shots.clear(); this.clearTimers();
      this.boss = null; this.gate = null; this.slow = 0; this.arenaX = 0; this.used = !!o.cp;
      if (!o.cp) { this.startScore = this.score; this.startKills = this.totalKills; this.kills = 0; this.coins = 0; this.time = 0; }
      const x = o.cp || 200; if (o.cp) this.level.skipTo(o.cp);
      this.player.spawn(x, CFG.LIVES); this.camX = Math.max(0, x - 330);
      if (o.boss) { this.player.x = this.level.length; this.camX = this.level.length - 330; }
      this.state = 'playing'; this.ui.cache = {}; this.ui.clearMessages(); this.ui.show(null); this.audio.pause(false); this.audio.music('l' + (i + 1));
      this.ui.banner(`LEVEL ${i + 1}`, `${this.level.name} — ${this.level.intro}`, 'info', 3.6);
    }
    startBoss() {
      this.arenaX = this.level.length - 330; this.level.queue = []; this.gate = null; this.enemies.killAll(); this.shots.clearHostile();
      this.level.checkpoint = this.level.length; this.boss = new INV.Boss(this, this.level.index);
      this.audio.music('boss'); this.audio.play('warning'); this.ui.banner('⚠ WARNING ⚠', `${this.boss.def.name} APPROACHING`, 'danger', 3); this.fx.flash('#ff2040', .35);
    }
    bossDefeated() {
      const p = this.player, i = this.level.index; p.state = 'victory'; this.enemies.killAll(); this.shots.clearHostile(); this.addScore(2000 + i * 1000, p.x + 120, p.y - 180);
      this.levelsDone.add(i); Store.data.unlocked = Math.max(Store.data.unlocked, Math.min(INV.Level.DEFS.length, i + 2)); Store.save();
      this.audio.play('win'); this.ui.banner('LEVEL COMPLETED', `${this.boss.def.name} DESTROYED`, 'win', 3.4);
      this.after(3.6, () => this.finishLevel());
    }
    finishLevel() {
      const p = this.player, L = this.level, i = L.index, timeBonus = Math.max(0, Math.round((L.par * 1.6 - this.time) * 25)), lifeBonus = p.lives * 500, coinBonus = this.coins * 10, perfect = p.noHit && !this.used ? 2500 : 0;
      this.score += timeBonus + lifeBonus + coinBonus + perfect; this.totalKills += this.kills; this.saveBest();
      if (i === INV.Level.DEFS.length - 1) { this.ui.fade(() => { this.state = 'cinematic'; this.cine = 0; this.cineBoom = false; this.ui.clearMessages(); document.getElementById('hud').hidden = true; this.audio.stopMusic(); this.audio.play('warning'); }); this.state = 'waiting'; return; }
      this.state = 'complete'; this.audio.music('win');
      const rows = [['Aliens destroyed', this.kills], ['Time bonus', '+' + timeBonus], ['Lives bonus', '+' + lifeBonus], ['Coin bonus', '+' + coinBonus]]; if (perfect) rows.push(['Untouchable!', '+' + perfect]); rows.push(['TOTAL SCORE', this.score.toLocaleString()]);
      this.ui.complete({ name: `${L.name} liberated`, stars: p.lives, rows });
    }
    victory() { this.state = 'victory'; this.audio.music('win'); this.audio.play('win'); this.ui.clearMessages(); this.ui.victory(this); }
    gameOver() { if (this.state !== 'playing') return; this.state = 'over'; this.saveBest(); this.audio.stopMusic(); this.audio.play('over'); this.ui.clearMessages(); this.ui.over(this); }
    saveBest() { if (this.score > Store.data.best) { Store.data.best = this.score; Store.save(); } }
    pause(msg) { if (this.state !== 'playing') return; this.state = 'paused'; this.audio.pause(true); this.ui.pauseMsg(msg); this.ui.show('pause'); }
    resume() { this.state = 'playing'; this.audio.pause(false); this.player.jumpSeen = this.gesture.jumpSeq; this.ui.cache = {}; this.ui.show(null); }
    toMenu() {
      this.gesture.stop(); this.clearTimers(); this.enemies.clear(); this.shots.clear(); this.fx.clear(); this.boss = null; this.gate = null;
      this.state = 'menu'; this.audio.pause(false); this.audio.music('menu'); this.ui.clearMessages(); this.ui.show('menu');
    }
    /** Every path into gameplay passes the camera check: the model is the controller. */
    newRun(level) { this.score = 0; this.totalKills = 0; this.levelsDone = new Set(); this.pendingLevel = level; this.pendingOpts = null; if (this.gesture.status === 'ready') this.ui.fade(() => this.loadLevel(level)); else this.openCamera('play'); }
    openCamera(mode) { this.ui.openCamera(mode); if (this.gesture.status !== 'ready') this.gesture.start(); }

    action(a, arg) {
      if (this.ui.fading) return;
      const L = this.level;
      switch (a) {
        case 'play': this.newRun(0); break;
        case 'again': this.newRun(0); break;
        case 'level': this.newRun(+arg); break;
        case 'how': this.ui.show('how'); break;
        case 'levels': this.ui.show('levels'); break;
        case 'camera': this.openCamera('test'); break;
        case 'settings': this.openCamera('settings'); break;
        case 'retry': this.gesture.start(); break;
        case 'begin': if (this.gesture.status === 'ready') { const o = this.pendingOpts || {}; this.pendingOpts = null; this.ui.fade(() => this.loadLevel(this.pendingLevel, o)); } break;
        case 'camback': if (this.ui.camMode === 'settings') { this.ui.pauseMsg(''); this.ui.show('pause'); } else this.toMenu(); break;
        case 'pause': this.pause(); break;
        case 'resume': if (this.gesture.status === 'ready') this.resume(); else this.openCamera('settings'); break;
        case 'restart': this.score = this.startScore; this.totalKills = this.startKills; this.pendingLevel = L.index; this.pendingOpts = null; if (this.gesture.status === 'ready') this.ui.fade(() => this.loadLevel(L.index)); else this.openCamera('play'); break;
        case 'continue': {
          const cp = L.checkpoint, boss = cp >= L.length; this.score = Math.round(this.score / 2);
          const opts = { cp: cp ? cp + 10 : 0, boss };
          if (this.gesture.status !== 'ready') { this.pendingLevel = L.index; this.pendingOpts = opts; this.openCamera('play'); break; }
          this.ui.fade(() => this.loadLevel(L.index, opts)); break;
        }
        case 'next': this.ui.fade(() => this.loadLevel(L.index + 1)); break;
        case 'menu': if (this.state === 'menu') this.ui.show('menu'); else this.ui.fade(() => this.toMenu()); break;
        case 'sound': this.audio.toggle(); this.ui.sound(); break;
      }
    }

    /* ---- rendering ---- */
    render(dt) {
      const c = this.ctx; c.setTransform(this.scale, 0, 0, this.scale, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      if (this.state === 'menu') { this.bg.menu(c, this.clock); return; }
      if (this.state === 'victory') { this.bg.victory(c, this.clock); return; }
      if (this.state === 'cinematic') { this.bg.cinematic(c, this.cine, Math.random); return; }
      const g = this, p = this.player, L = this.level; if (!L) return;
      const live = this.state === 'playing', sh = live ? this.fx.shakeAmt : 0, sx = U.rand(-sh, sh), sy = U.rand(-sh, sh), cam = this.camX;
      this.bg.draw(c, cam);
      c.save(); c.translate(-cam + sx, sy);
      this.bg.ground(c, L, cam, L.t); if (this.boss) this.boss.draw(c); L.draw(c); this.enemies.draw(c); p.draw(c); this.shots.draw(c); this.fx.draw(c);
      const hint = live && !this.boss ? L.prompt(p) : null;
      if (hint) { c.font = '800 20px Orbitron, "Trebuchet MS", sans-serif'; c.textAlign = 'center'; const w = c.measureText(hint).width + 34, y = p.y - 152 + Math.sin(this.clock * 6) * 3; Draw.round(c, p.x - w / 2, y - 25, w, 36, 10, 'rgba(6,8,36,.8)', '#3df2ff', 2); c.fillStyle = '#fff'; c.fillText(hint, p.x, y); }
      c.restore();
      this.bg.weather(c, live ? dt : 0, this.clock, p.vx);
      if (p.hp <= 30 && p.state !== 'dead') { const a = .2 + .12 * Math.sin(this.clock * 7), v = c.createRadialGradient(640, 360, 330, 640, 360, 760); v.addColorStop(0, 'rgba(255,0,50,0)'); v.addColorStop(1, `rgba(255,0,50,${a})`); c.fillStyle = v; c.fillRect(0, 0, CFG.W, CFG.H); }
      this.fx.drawFlash(c); if (live) this.ui.hud();
    }
  }
  INV.game = new Game();
})();
