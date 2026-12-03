/* ui.js — screens, HUD, settings controls, toasts/banners and hands-free gesture menu navigation. */
'use strict';
(() => {
  const { CFG, U, Store } = INV, $ = id => document.getElementById(id);
  const NAMES = { rock: '✊ ROCK', scissors: '✌ SCISSORS', paper: '✋ PAPER', none: '· NONE' };
  const HOLD = 1.1;      // seconds of ROCK needed to press a button
  class UI {
    constructor(game) {
      this.g = game; this.screen = null; this.cache = {}; this.tried = {}; this.sel = 0; this.hold = 0; this.armed = false; this.jumpSeen = 0;
      game.gesture.views = [$('camHud'), $('camTest')];
      $('stage').addEventListener('click', e => {
        const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
        game.audio.unlock(); game.audio.play('select'); b.blur(); game.action(b.dataset.act, b.dataset.arg);
      });
      $('stage').addEventListener('pointerover', e => { const b = e.target.closest('.btn'); if (b && b !== this.lastOver) game.audio.play('ui'); this.lastOver = b; });
      this.slider('sConf', 'confidence', v => $('vConf').textContent = Math.round(v * 100) + '%');
      this.slider('sSens', 'sensitivity', v => $('vSens').textContent = ['', 'Very steady', 'Steady', 'Balanced', 'Fast', 'Instant'][v]);
      this.slider('sMusic', 'music', () => game.audio.applyVolumes()); this.slider('sSfx', 'sfx', () => game.audio.applyVolumes());
      this.sound();
    }
    slider(id, key, fn) { const el = $(id); el.value = Store.data[key]; fn(Store.data[key]); el.addEventListener('input', () => { Store.data[key] = +el.value; Store.save(); fn(+el.value); this.cache.thr = null; }); }
    sound() { document.querySelectorAll('[data-sound]').forEach(b => { b.textContent = Store.data.sound ? 'SOUND: ON' : 'SOUND: OFF'; }); }
    /** Writes to the DOM only when a value changes. */
    set(key, val, fn) { if (this.cache[key] !== val) { this.cache[key] = val; fn(val); } }

    show(name) {
      this.screen = name;
      document.querySelectorAll('.screen').forEach(s => { s.hidden = s.id !== 's-' + name; });
      $('hud').hidden = !!name; this.sel = 0; this.hold = 0; this.armed = false; this.jumpSeen = this.g.gesture.jumpSeq;
      document.querySelectorAll('.btn.sel').forEach(b => b.classList.remove('sel'));
      if (name === 'menu') $('best').textContent = Store.data.best.toLocaleString();
      if (name === 'levels') this.levels();
    }
    fade(fn) { clearTimeout(this.fadeT); $('fade').classList.add('on'); this.fading = true; this.fadeT = setTimeout(() => { fn(); $('fade').classList.remove('on'); this.fading = false; }, 290); }
    toast(msg, cls) { const t = $('toast'); t.className = ''; void t.offsetWidth; t.textContent = msg; t.className = 'show ' + cls; }
    banner(main, sub, cls, d = 3) { const b = $('banner'); b.className = ''; void b.offsetWidth; b.textContent = main; if (sub) { const s = document.createElement('small'); s.textContent = sub; b.appendChild(s); } b.style.setProperty('--d', d + 's'); b.className = 'show ' + cls; }
    clearMessages() { $('toast').className = ''; $('banner').className = ''; }

    levels() {
      const list = $('lvList'); list.textContent = '';
      INV.Level.DEFS.forEach((d, i) => {
        const open = i < Store.data.unlocked, b = document.createElement('button'); b.dataset.act = 'level'; b.dataset.arg = i; b.disabled = !open;
        const c = document.createElement('canvas'); c.width = 240; c.height = 150; const x = c.getContext('2d'), bg = new INV.Background();
        bg.load(d.theme); x.save(); x.scale(240 / CFG.W, 240 / CFG.W); bg.draw(x, 300); x.restore();
        x.save(); x.translate(130, 72); x.scale(.28, .28); INV.Boss.sprite(x, i, 1); x.restore();
        const n = document.createElement('b'), s = document.createElement('span'); n.textContent = open ? 'LEVEL ' + (i + 1) : '🔒 LOCKED'; s.textContent = d.name; b.append(c, n, s); list.appendChild(b);
      });
    }

    /* ---- camera test ---- */
    openCamera(mode) {
      this.camMode = mode; this.tried = {};
      $('camTitle').textContent = mode === 'play' ? 'CAMERA CHECK' : mode === 'settings' ? 'SETTINGS' : 'CAMERA & MODEL TEST';
      $('btnBegin').hidden = mode !== 'play'; this.cache = {}; this.show('camera'); this.camStatus();
      this.buildBars();
    }
    buildBars() {
      const box = $('bars'); box.textContent = '';
      this.bars = this.g.gesture.classes.map(k => { const r = document.createElement('div'); r.className = 'bar'; const s = document.createElement('span'), d = document.createElement('div'), i = document.createElement('i'), u = document.createElement('u'), n = document.createElement('span'); s.textContent = k.label; d.append(i, u); r.append(s, d, n); box.appendChild(r); return { r, i, u, n, g: k.g }; });
    }
    camStatus() {
      const g = this.g.gesture, st = g.status, el = $('camStatus'), load = $('camLoad');
      el.textContent = st === 'ready' ? '✔ Camera and model ready' : st === 'off' ? 'Camera is off' : g.message; el.className = 'status' + (st === 'error' ? ' err' : st === 'ready' ? ' ok' : '');
      load.className = 'camload' + (st === 'loading' || st === 'camera' ? ' spin' : ''); load.textContent = st === 'error' ? '📷' : '';
      $('btnBegin').disabled = st !== 'ready'; $('btnRetry').hidden = !(st === 'error' || st === 'off'); if (st === 'ready' && this.screen === 'camera') this.buildBars();
    }
    camera() {
      const g = this.g.gesture, ready = g.status === 'ready', thr = Store.data.confidence, cur = ready ? g.get() : 'none';
      if (ready && cur !== 'none') this.tried[cur] = true;
      (this.bars || []).forEach((b, i) => { const v = ready ? g.ema[i] || 0 : 0; b.i.style.transform = `scaleX(${v.toFixed(3)})`; const n = Math.round(v * 100) + '%'; if (b.n.textContent !== n) b.n.textContent = n; b.u.style.left = thr * 100 + '%'; b.r.classList.toggle('on', ready && v >= thr); });
      document.querySelectorAll('[data-try]').forEach(s => s.classList.toggle('ok', !!this.tried[s.dataset.try]));
      const all = this.tried.rock && this.tried.paper && this.tried.scissors;
      const hint = !ready ? '' : this.camMode !== 'play' ? `Recognition speed: ${g.fps()} per second` : all ? 'Ready! Hold ✊ to start, or press START MISSION' : 'Show your hand the way you trained the model, then try all three gestures';
      this.set('camHint', hint, v => { $('camHint').textContent = v; });
      return all;
    }

    /* ---- per-frame ---- */
    update(dt) {
      const all = this.screen === 'camera' ? this.camera() : true;
      const sc = this.screen && $('s-' + this.screen);
      if (!sc || !sc.hasAttribute('data-gnav') || this.fading || this.g.gesture.status !== 'ready') return;
      if (this.screen === 'camera' && (this.camMode !== 'play' || !all)) { this.jumpSeen = this.g.gesture.jumpSeq; this.armed = false; return; }
      const bs = [...sc.querySelectorAll('.btn')].filter(b => !b.hidden && !b.disabled); if (!bs.length) return;
      const g = this.g.gesture, cur = g.get();
      if (g.jumpSeq !== this.jumpSeen) { this.jumpSeen = g.jumpSeq; this.sel++; this.hold = 0; this.g.audio.play('ui'); }
      this.sel %= bs.length; bs.forEach((b, i) => b.classList.toggle('sel', i === this.sel));
      if (cur !== 'rock') { this.armed = true; this.hold = Math.max(0, this.hold - dt * 3); } else if (this.armed) this.hold += dt;   // ROCK must be released first
      const b = bs[this.sel]; bs.forEach(x => x.style.setProperty('--hold', x === b ? Math.min(1, this.hold / HOLD).toFixed(2) : 0));
      if (this.hold >= HOLD) { this.hold = 0; this.armed = false; b.style.setProperty('--hold', 0); b.click(); }
    }
    hud() {
      const g = this.g, p = g.player, L = g.level, B = g.boss;
      this.set('lv', L.index, i => { $('hLevel').textContent = `LEVEL ${i + 1} · ${L.name}`; });
      this.set('hp', Math.max(0, Math.round(p.hp)), v => { $('hHp').style.transform = `scaleX(${v / CFG.MAX_HP})`; $('hHpN').textContent = v + ' / ' + CFG.MAX_HP; $('hHp').parentNode.classList.toggle('low', v <= 30); });
      this.set('li', p.lives, v => { $('hLives').textContent = '❤️'.repeat(v) + '🖤'.repeat(Math.max(0, CFG.LIVES - v)); });
      this.set('bf', (p.rapid > 0 ? `⚡${Math.ceil(p.rapid)}s ` : '') + (p.shield > 0 ? `🛡${Math.ceil(p.shield)}s` : ''), v => { $('hBuff').textContent = v; });
      this.set('pr', Math.round(U.clamp(p.x / L.length, 0, 1) * 200), v => { $('hProg').style.transform = `scaleX(${v / 200})`; });
      this.set('sc', g.score, v => { $('hScore').textContent = v.toLocaleString(); }); this.set('ki', g.kills, v => { $('hKills').textContent = v; }); this.set('co', g.coins, v => { $('hCoins').textContent = v; });
      this.set('ti', g.time | 0, v => { $('hTime').textContent = `${v / 60 | 0}:${String(v % 60).padStart(2, '0')}`; });
      this.set('bb', !!B && B.state !== 'dead' && B.shown > 0, v => { $('bossBar').hidden = !v; if (v) $('bName').textContent = B.def.name; });
      if (B) { this.set('bh', Math.round(B.hp / B.maxHp * B.shown * 400), v => { $('bHp').style.transform = `scaleX(${v / 400})`; }); this.set('bs', B.shield, v => { $('bHp').parentNode.classList.toggle('shield', v); }); }
      const G = g.gesture, cur = G.get(g.inputNow());
      this.set('gc', cur, v => { $('hCam').dataset.g = v; }); this.set('gl', cur !== 'none' ? cur : G.raw, () => { $('hG').textContent = NAMES[cur !== 'none' ? cur : G.raw]; });
      this.set('gp', Math.round(G.confidence * 100), v => { $('hC').textContent = v + '%'; $('hCb').style.transform = `scaleX(${v / 100})`; }); this.set('thr', Store.data.confidence, v => { $('hThr').style.left = v * 100 + '%'; });
    }
    over(g) { $('overScore').textContent = g.score.toLocaleString(); $('overMsg').textContent = g.boss ? `${g.boss.def.name} had ${Math.ceil(g.boss.hp / g.boss.maxHp * 100)}% of its hull left.` : 'The aliens have overwhelmed you. CONTINUE resumes at the last checkpoint for half your score.'; this.show('over'); }
    complete(t) {
      $('compMsg').textContent = t.name; const s = $('compStars'); s.textContent = ''; for (let i = 0; i < 3; i++) { const e = document.createElement(i < t.stars ? 'i' : 'span'); e.textContent = '★'; s.appendChild(e); }
      const tb = $('tally'); tb.textContent = ''; for (const [k, v] of t.rows) { const r = tb.insertRow(); r.insertCell().textContent = k; r.insertCell().textContent = v; if (k === 'TOTAL SCORE') r.className = 'total'; } this.show('complete');
    }
    victory(g) { $('vScore').textContent = g.score.toLocaleString(); $('vKills').textContent = g.totalKills; $('vLevels').textContent = `${g.levelsDone.size} / ${INV.Level.DEFS.length}`; this.show('victory'); }
    pauseMsg(m) { $('pauseMsg').textContent = m || ''; }
  }
  INV.UI = UI;
})();
