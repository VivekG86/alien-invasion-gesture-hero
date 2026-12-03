/* background.js — parallax scenery (pre-rendered once per level), ground, menu scene and the ending cinematic. */
'use strict';
(() => {
  const { CFG, U, Draw, glow } = INV, { W, H } = CFG, G = CFG.GROUND;
  const layer = (w, h, fn) => { const k = document.createElement('canvas'); k.width = w; k.height = h; fn(k.getContext('2d'), w, h); return k; };
  const vgrad = (c, stops, y0 = 0, y1 = H) => { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
  const stars = (c, n, r, h = H) => { for (let i = 0; i < n; i++) { c.globalAlpha = .25 + r() * .75; c.fillStyle = r() > .85 ? '#bfe3ff' : '#fff'; const s = r() * 1.7 + .4; c.fillRect(r() * W, r() * h, s, s); } c.globalAlpha = 1; };
  /* Horizontally seamless ridge. */
  const ridge = (c, w, base, amp, seed, fill) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= w; x += 10) { const a = x / w * U.TAU; c.lineTo(x, base - amp * (.5 * Math.sin(a * 2 + seed) + .3 * Math.sin(a * 5 + seed * 2) + .2 * Math.sin(a * 11 + seed * 3))); } c.lineTo(w, H); c.fillStyle = fill; c.fill(); };
  const planet = (c, x, y, r, a, b, d) => { const g = c.createRadialGradient(x - r * .4, y - r * .4, r * .1, x, y, r); g.addColorStop(0, a); g.addColorStop(.6, b); g.addColorStop(1, d); glow(c, x, y, r * 1.7, b, .45); Draw.ellipse(c, x, y, r, r, g); };

  const THEMES = {
    city: {
      sky: (c, r) => { c.fillStyle = vgrad(c, [[0, '#070420'], [.5, '#2a0f5c'], [.8, '#8a2a7e'], [1, '#ff5e8a']]); c.fillRect(0, 0, W, H); stars(c, 200, r, 400); planet(c, 1010, 130, 64, '#fff', '#c9b8ff', '#4a3a8a'); },
      far: (c, w, r) => towers(c, w, r, 26, 150, 330, '#1c1250', '#5a3ab0', .5),
      mid: (c, w, r) => towers(c, w, r, 17, 180, 420, '#110b34', '#3df2ff', 1),
      near: (c, w, r) => { for (let i = 0; i < 6; i++) { const x = (i + .5) * w / 6; Draw.line(c, x, G, x, G - 150, '#0c0826', 8); Draw.line(c, x, G - 150, x + 46, G - 160, '#0c0826', 6); glow(c, x + 46, G - 152, 80, '#ff6ad5', .55); Draw.round(c, x + 28, G - 163, 36, 7, 3, '#ffc2ec'); const q = r() > .5 ? '#3df2ff' : '#9dff4a'; Draw.round(c, x + 100, G - 120, 90, 46, 6, '#0c0826', q, 3); glow(c, x + 145, G - 97, 60, q, .35); Draw.line(c, x + 145, G - 72, x + 145, G, '#0c0826', 7); c.fillStyle = q; for (let k = 0; k < 4; k++) c.fillRect(x + 112 + k * 18, G - 108 + (k % 2) * 8, 10, 16); } },
      ground: ['#2b2058', '#0d0826', '#ff4fd8'], weather: 'embers'
    },
    desert: {
      sky: (c, r) => { c.fillStyle = vgrad(c, [[0, '#2a0f3c'], [.4, '#a13a4e'], [.7, '#ff8a4a'], [1, '#ffd38a']]); c.fillRect(0, 0, W, H); stars(c, 70, r, 200); planet(c, 940, 260, 88, '#fffbe0', '#ffd06a', '#ff8a3a'); planet(c, 1090, 190, 36, '#fff', '#ffa08a', '#c04a5a'); },
      far: (c, w, r) => { for (let i = 0; i < 9; i++) { const x = (i + .15) * w / 9, b = 100 + r() * 60, h = 110 + r() * 140; Draw.poly(c, [x, G, x + 14, G - h, x + b * .6, G - h - 8, x + b - 10, G - h + 10, x + b + 12, G], '#8a3a48'); Draw.poly(c, [x + b * .6, G - h - 8, x + b - 10, G - h + 10, x + b + 12, G, x + b * .7, G], '#6b2a40'); } ridge(c, w, 530, 30, 2, '#943f42'); },
      mid: (c, w, r) => { ridge(c, w, 510, 60, 1, '#b5583f'); for (let i = 0; i < 3; i++) { const x = 180 + i * w / 3, y = 480; for (const k of [-1, 0, 1]) Draw.limb(c, x + k * 14, y - 90, k * .4, 60, -k * .2, 64, 7, '#5a2432', '#5a2432'); Draw.ellipse(c, x, y - 104, 46, 24, '#5a2432'); glow(c, x - 20, y - 104, 30, '#ff5a3a', .9); } ridge(c, w, 560, 34, 4, '#8f3f36'); },
      near: (c, w, r) => { for (let i = 0; i < 8; i++) { const x = (i + r() * .5) * w / 8 + 40, h = 60 + r() * 50; Draw.line(c, x, G, x, G - h, '#4a2a3a', 18); Draw.limb(c, x, G - h * .5, 1.6, 20, 3.1, 26, 10, '#4a2a3a', '#4a2a3a'); Draw.limb(c, x, G - h * .4, -1.6, 20, -3.1, 20, 10, '#4a2a3a', '#4a2a3a'); } },
      ground: ['#e09a58', '#5e2b2a', '#ffcf7a'], weather: 'sand'
    },
    ice: {
      sky: (c, r) => { c.fillStyle = vgrad(c, [[0, '#030a26'], [.5, '#0c2f66'], [.85, '#3f86b8'], [1, '#b8e8ff']]); c.fillRect(0, 0, W, H); stars(c, 220, r, 420); for (let k = 0; k < 4; k++) { for (let x = 0; x < W; x += 6) { const y = 120 + k * 46 + Math.sin(x * .006 + k * 1.4) * 60 + Math.sin(x * .017 + k) * 18; const g = c.createLinearGradient(0, y - 110, 0, y + 20); g.addColorStop(0, 'rgba(80,255,200,0)'); g.addColorStop(.8, k % 2 ? 'rgba(150,90,255,.17)' : 'rgba(70,255,190,.2)'); g.addColorStop(1, 'rgba(80,255,200,0)'); c.fillStyle = g; c.fillRect(x, y - 110, 6, 130); } } planet(c, 220, 150, 48, '#fff', '#bfe8ff', '#2d5a9a'); },
      far: (c, w, r) => peaks(c, w, r, 8, 220, 340, '#3f74ac', '#b9dcf5', '#2b588f'),
      mid: (c, w, r) => { peaks(c, w, r, 9, 110, 230, '#5a9fd0', '#eefaff', '#3a78b0'); ridge(c, w, 565, 22, 3, '#8cc6e8'); },
      near: (c, w, r) => { for (let i = 0; i < 12; i++) { const x = (i + r() * .6) * w / 12 + 20, h = 46 + r() * 84; Draw.poly(c, [x - 20, G, x - 7, G - h, x + 9, G - h * .72, x + 24, G], 'rgba(160,225,255,.75)', '#e8faff', 2); Draw.poly(c, [x - 7, G - h, x + 9, G - h * .72, x + 2, G], 'rgba(255,255,255,.5)'); } },
      ground: ['#e6f8ff', '#3a78b4', '#ffffff'], weather: 'snow'
    },
    factory: {
      sky: (c, r) => { c.fillStyle = vgrad(c, [[0, '#060b0a'], [.6, '#152a24'], [1, '#3d5a1e']]); c.fillRect(0, 0, W, H); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(150,200,120,${r() * .07})`; c.fillRect(r() * W, r() * H, 60 + r() * 160, 40 + r() * 120); } },
      far: (c, w, r) => { for (let i = 0; i < 10; i++) { const x = i * w / 10, h = 220 + r() * 240, b = 60 + r() * 60; c.fillStyle = '#17241f'; c.fillRect(x + 12, G - h, b, h); c.fillStyle = '#0f1a16'; c.fillRect(x + 6, G - h, b + 12, 18); glow(c, x + 12 + b / 2, G - h, 60, '#7aff2e', .4); for (let k = 0; k < 4; k++) { c.fillStyle = r() > .5 ? '#b6ff2e66' : '#ff8a2e66'; c.fillRect(x + 22, G - h + 40 + k * 44, b - 20, 8); } } },
      mid: (c, w, r) => { for (let k = 0; k < 3; k++) { const y = 150 + k * 130; c.fillStyle = vgrad(c, [[0, '#55665a'], [.4, '#33413a'], [1, '#141c18']], y, y + 34); c.fillRect(0, y, w, 34); for (let x = 60; x < w; x += 200) { c.fillStyle = '#6b7d6e'; c.fillRect(x, y - 5, 18, 44); } } for (let i = 0; i < 5; i++) { const x = (i + .5) * w / 5, y = 330 + (i % 2) * 90, R = 62; c.save(); c.translate(x, y); for (let k = 0; k < 12; k++) { c.rotate(U.TAU / 12); c.fillStyle = '#2b362f'; c.fillRect(-9, -R - 14, 18, 24); } Draw.ellipse(c, 0, 0, R, R, '#2b362f', '#445248', 5); Draw.ellipse(c, 0, 0, 22, 22, '#141c18', '#b6ff2e', 3); c.restore(); } },
      near: (c, w, r) => { for (let i = 0; i < 7; i++) { const x = (i + .3) * w / 7; Draw.round(c, x, G - 150, 74, 150, 12, '#1c2721', '#48584d', 4); Draw.round(c, x + 12, G - 126, 50, 90, 8, '#39661266', '#9dff3a', 2); glow(c, x + 37, G - 80, 70, '#8aff2e', .5); for (let k = 0; k < 5; k++) Draw.ellipse(c, x + 20 + r() * 34, G - 50 - r() * 66, 4, 4, '#d4ff8a88'); } },
      ground: ['#4a564c', '#121814', '#b6ff2e'], weather: 'sparks'
    },
    mother: {
      sky: (c, r) => { c.fillStyle = vgrad(c, [[0, '#05010f'], [1, '#240a44']]); c.fillRect(0, 0, W, H); stars(c, 320, r); earth(c, 900, 300, 170, 1); },
      far: (c, w, r) => { c.fillStyle = '#1a0836'; c.fillRect(0, 0, w, 120); c.fillRect(0, 500, w, 220); for (let i = 0; i < 5; i++) { const x = i * w / 5; Draw.poly(c, [x - 40, 0, x + 60, 0, x + 34, 310, x + 60, 620, x - 40, 620, x - 14, 310], '#1a0836', '#5a2a96', 3); glow(c, x + 10, 310, 70, '#b04dff', .7); Draw.ellipse(c, x + 10, 310, 13, 30, '#ff6adf'); } },
      mid: (c, w, r) => { c.fillStyle = '#120526'; c.fillRect(0, 0, w, 74); for (let i = 0; i < 16; i++) { const x = (i + r() * .4) * w / 16, l = 80 + r() * 170; c.beginPath(); c.moveTo(x - 12, 60); c.bezierCurveTo(x - 24, 60 + l * .5, x + 22, 60 + l * .6, x, 70 + l); c.bezierCurveTo(x + 30, 60 + l * .6, x + 4, 60 + l * .4, x + 14, 60); c.fillStyle = '#2d0f52'; c.fill(); glow(c, x, 72 + l, 24, '#ff4fd8', .8); } ridge(c, w, 560, 22, 2, '#1c0738'); },
      near: (c, w, r) => { for (let i = 0; i < 8; i++) { const x = (i + .4) * w / 8; Draw.poly(c, [x, G, x + 10, G - 86, x + 60, G - 86, x + 70, G], '#22093f', '#8a3ad0', 3); Draw.ellipse(c, x + 35, G - 98, 24, 24, '#ff6adf55', '#ff9aec', 2.5); glow(c, x + 35, G - 98, 64, '#ff4fd8', .65); Draw.ellipse(c, x + 35, G - 96, 8, 12, '#5a0f5e'); } },
      ground: ['#4a1f80', '#12041f', '#ff4fd8'], weather: 'spores'
    }
  };
  function towers(c, w, r, n, lo, hi, body, light, a) {
    for (let i = 0; i < n; i++) {
      const x = i * w / n, b = w / n * (.7 + r() * .22), h = lo + r() * (hi - lo), y = G - h; c.fillStyle = vgrad(c, [[0, body], [1, '#06031a']], y, G + 40); c.fillRect(x, y, b, h + 40);
      if (r() > .5) Draw.poly(c, [x + b * .2, y, x + b * .5, y - 46 * r() - 10, x + b * .8, y], body); if (r() > .5) { Draw.line(c, x + b * .5, y, x + b * .5, y - 60, body, 3); glow(c, x + b * .5, y - 60, 16, '#ff3b6f', .9); }
      for (let yy = y + 14; yy < G - 10; yy += 19) for (let xx = x + 8; xx < x + b - 12; xx += 15) if (r() > .58) { c.globalAlpha = a * (.25 + r() * .6); c.fillStyle = r() > .72 ? '#ff9ad8' : r() > .4 ? light : '#ffe9a8'; c.fillRect(xx, yy, 7, 9); } c.globalAlpha = 1;
      if (a === 1 && r() > .7) Draw.line(c, x + 2, y + 4, x + 2, G, light, 2);
    }
  }
  function peaks(c, w, r, n, lo, hi, a, snow, shade) {
    for (let i = 0; i < n; i++) { const b = w / n * .85, x = U.clamp((i + .5) * w / n, b, w - b), h = lo + r() * (hi - lo); Draw.poly(c, [x - b, G + 20, x, G - h, x + b, G + 20], a); Draw.poly(c, [x, G - h, x + b, G + 20, x + b * .12, G + 20], shade); Draw.poly(c, [x - b * .28, G - h * .7, x, G - h, x + b * .28, G - h * .7, x + b * .1, G - h * .64, x, G - h * .74, x - b * .12, G - h * .62], snow); }
  }
  function earth(c, x, y, r, lit) {
    glow(c, x, y, r * 1.5, '#3aa0ff', .5 * lit); const g = c.createRadialGradient(x - r * .4, y - r * .4, r * .1, x, y, r * 1.05); g.addColorStop(0, '#9fe0ff'); g.addColorStop(.5, '#2a78e0'); g.addColorStop(1, '#06163f'); Draw.ellipse(c, x, y, r, r, g);
    c.save(); c.beginPath(); c.arc(x, y, r, 0, U.TAU); c.clip(); c.globalAlpha = .85;
    for (const [a, b, w, h, rot] of [[-.4, -.35, .34, .22, .4], [-.22, .05, .16, .2, .2], [-.1, .4, .18, .34, -.2], [.4, -.3, .42, .22, .2], [.36, .12, .24, .34, .1], [.7, .4, .18, .12, 0]]) { c.beginPath(); c.ellipse(x + a * r, y + b * r, w * r, h * r, rot, 0, U.TAU); c.fillStyle = '#3fae5a'; c.fill(); }
    c.globalAlpha = .5; for (let k = 0; k < 7; k++) { c.beginPath(); c.ellipse(x + Math.sin(k * 2.4) * r * .6, y - r * .8 + k * r * .27, r * .36, r * .045, .1, 0, U.TAU); c.fillStyle = '#fff'; c.fill(); }
    const s = c.createRadialGradient(x - r * .3, y - r * .3, r * .45, x, y, r * 1.12); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(1,3,20,.7)'); c.globalAlpha = 1; c.fillStyle = s; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
  }

  class Background {
    constructor() { this.key = null; const r = U.seeded(77); this.menuStars = []; for (let i = 0; i < 170; i++) this.menuStars.push({ x: r() * W, y: r() * H, z: .2 + r() * .8 }); this.flakes = []; for (let i = 0; i < 70; i++) this.flakes.push({ x: r() * W, y: r() * H, z: .4 + r() * .6, s: r() * 6 }); }
    load(key) {
      if (this.key === key) return; this.key = key; const th = this.th = THEMES[key]; let r = U.seeded(key.length * 991 + key.charCodeAt(0));
      this.sky = layer(W, H, c => th.sky(c, r)); this.layers = [['far', 1600, .12], ['mid', 1900, .28], ['near', 2200, .55]].map(([n, w, k]) => ({ img: layer(w, H, c => th[n](c, w, r)), w, k }));
      this.tile = layer(400, H - G, (c, w, h) => { const [a, b, edge] = th.ground; c.fillStyle = vgrad(c, [[0, a], [1, b]], 0, h); c.fillRect(0, 0, w, h);
        if (key === 'city' || key === 'factory' || key === 'mother') { c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 3; for (let x = 0; x <= 400; x += 100) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.beginPath(); c.moveTo(0, 46); c.lineTo(w, 46); c.stroke(); for (let x = 12; x < 400; x += 100) { c.fillStyle = edge; c.globalAlpha = .35; c.fillRect(x, 20, 30, 4); c.globalAlpha = 1; } if (key === 'factory') for (let x = 0; x < 400; x += 40) Draw.poly(c, [x, 10, x + 20, 10, x + 10, 24, x - 10, 24], 'rgba(255,207,58,.35)'); }
        else for (let i = 0; i < 46; i++) { c.globalAlpha = .12 + r() * .16; Draw.ellipse(c, 20 + r() * 360, 14 + r() * 110, 4 + r() * 17, 2 + r() * 4, r() > .5 ? '#fff' : b); } c.globalAlpha = 1; c.fillStyle = edge; c.fillRect(0, 0, w, 4); c.globalAlpha = .4; c.fillRect(0, 4, w, 5); c.globalAlpha = 1; });
    }
    draw(c, camX) {
      c.drawImage(this.sky, 0, 0);
      for (const l of this.layers) { let x = -((camX * l.k) % l.w); if (x > 0) x -= l.w; for (; x < W; x += l.w) c.drawImage(l.img, x, 0); }
    }
    /** World-space: call with the camera transform applied. */
    ground(c, level, camX, t) {
      const x0 = camX - 60, x1 = camX + W + 60, edge = this.th.ground[2]; let x = x0;
      const seg = (a, b) => { if (b <= a) return; c.save(); c.beginPath(); c.rect(a, G, b - a, H - G + 40); c.clip(); for (let k = Math.floor(a / 400) * 400; k < b; k += 400) c.drawImage(this.tile, k, G); c.fillStyle = this.th.ground[1]; c.fillRect(a, H, b - a, 40); c.restore(); };
      for (const p of level.pits) {
        if (p.x + p.w < x0 || p.x > x1) continue; seg(x, p.x);
        c.fillStyle = vgrad(c, [[0, '#05030f'], [1, '#1c0512']], G, H); c.fillRect(p.x, G, p.w, H - G + 40);
        glow(c, p.x + p.w / 2, H + 10, p.w * .75, edge, .4 + .12 * Math.sin(t * 3)); for (const s of [p.x, p.x + p.w]) Draw.line(c, s, G + 2, s, H, edge, 3); x = p.x + p.w;
      }
      seg(x, x1);
    }
    weather(c, dt, t, vx) {
      const k = this.th.weather, st = { embers: ['#ff8ad0', 0, -36, 2], sand: ['#ffd9a0', -260, 12, 2], snow: ['#ffffff', -70, 110, 3.4], sparks: ['#d8ff6a', -14, -70, 2], spores: ['#ff8aec', -20, -24, 3] }[k];
      c.fillStyle = st[0];
      for (const f of this.flakes) { f.x += (st[1] - vx * .6) * f.z * dt + Math.sin(t * 2 + f.s) * .4; f.y += st[2] * f.z * dt; f.x = (f.x % W + W) % W; f.y = (f.y % H + H) % H; c.globalAlpha = .25 + f.z * .4; if (k === 'sand') c.fillRect(f.x, f.y, 24 * f.z, 1.5); else { c.beginPath(); c.arc(f.x, f.y, st[3] * f.z, 0, U.TAU); c.fill(); } }
      c.globalAlpha = 1;
    }
    space(c, t, speed = 20) { c.fillStyle = vgrad(c, [[0, '#03010f'], [.6, '#0e0836'], [1, '#2a0d52']]); c.fillRect(0, 0, W, H); glow(c, 250, 180, 420, '#3a1a8a', .5); glow(c, 1050, 420, 480, '#0a4a8a', .45); for (const s of this.menuStars) { const x = ((s.x - t * speed * s.z) % W + W) % W; c.globalAlpha = .3 + .7 * Math.abs(Math.sin(t * s.z * 2 + s.x)); c.fillStyle = '#fff'; const z = s.z * 2.3; c.fillRect(x, s.y, z, z); } c.globalAlpha = 1; }
    menu(c, t) {
      this.space(c, t); earth(c, 640, 1130, 640, 1);
      const ship = (i, x, y, s, a) => { c.save(); c.translate(x, y); c.scale(s, s); c.rotate(Math.sin(t * .8 + i) * .06); c.globalAlpha = a; INV.Boss.sprite(c, i, t); c.restore(); };
      ship(0, (t * 46) % 1700 - 200, 120 + Math.sin(t) * 24, .34, .9); ship(2, 1480 - (t * 33 + 500) % 1780, 250 + Math.sin(t * .7) * 30, .3, .9); ship(1, (t * 27 + 900) % 1800 - 260, 420 + Math.sin(t * 1.2) * 18, .26, .85);
      const bx = 1050 + Math.sin(t * .4) * 26, by = 345 + Math.sin(t * .9) * 16; c.globalAlpha = .16 + .05 * Math.sin(t * 6); Draw.poly(c, [bx - 50, by + 40, bx + 50, by + 40, bx + 170, 640, bx - 170, 640], '#ff6adf'); c.globalAlpha = 1; ship(4, bx, by, .6, 1);
      c.save(); c.translate(225, 560); c.scale(2.1, 2.1); INV.Player.sprite(c, { t, state: 'shoot', aim: -.42, vx: 120, shootT: .2, fireCd: 0, grounded: true, runPhase: 0, teeter: 0 }); c.restore();
      const k = (t * 1.3) % 1; for (let i = 0; i < 3; i++) { const u = (k + i / 3) % 1, x = 372 + u * 560, y = 352 - u * 120; Draw.line(c, x, y, x + 40, y - 9, '#3df2ff', 5); glow(c, x + 36, y - 8, 24, '#3df2ff', .9); }
    }
    /** Ending: the mothership breaks apart over Earth and the sky clears. */
    cinematic(c, t, rnd) {
      this.space(c, t, 8); earth(c, 420, 470, 250, 1);
      const boom = 4.2, sx = 880, sy = 230 + t * 5;
      if (t < boom) {
        c.save(); c.translate(sx + Math.sin(t * 60) * t * 2, sy); c.rotate(t * .04); INV.Boss.sprite(c, 4, t, { hurt: Math.min(1, .5 + t / 6) }); c.restore();
        for (let i = 0; i < 9; i++) { const u = (t * 1.5 + i * .37) % 1, k = Math.floor(t * 1.5 + i * .37) + i * 7, x = sx + Math.sin(k * 12.9) * 290, y = sy + Math.cos(k * 7.1) * 80; glow(c, x, y, 130 * u, '#ffb347', 1 - u); glow(c, x, y, 70 * u, '#fff', 1 - u); Draw.ellipse(c, x, y, 110 * u, 110 * u, null, `rgba(255,190,110,${(1 - u) * .7})`, 3); }
        const hx = U.lerp(800, 180, Math.min(1, t / 3.6)), hy = 300 + t * 24; glow(c, hx + 40, hy, 60, '#39d8ff', .9); Draw.poly(c, [hx - 34, hy, hx - 8, hy - 14, hx + 26, hy - 12, hx + 34, hy, hx + 26, hy + 12, hx - 8, hy + 14], '#dfe8ff', '#10183a', 3); Draw.ellipse(c, hx - 10, hy, 9, 7, '#21c7ff'); Draw.poly(c, [hx + 32, hy - 7, hx + 70 + rnd() * 34, hy, hx + 32, hy + 7], '#8ff');
      } else {
        const k = t - boom; for (let i = 0; i < 46; i++) { const a = i * 2.4, s = 60 + (i * 53) % 230, f = 1 - Math.exp(-k * .9), x = sx + Math.cos(a) * s * f * 3, y = sy + Math.sin(a) * s * f * 2, al = Math.max(0, 1 - k / 4.5); c.save(); c.globalAlpha = al; c.translate(x, y); c.rotate(a + k * 2); Draw.poly(c, [-15, -7, 13, -11, 18, 7, -9, 11], i % 3 ? '#7d3bb8' : '#f3d6ff', '#12001f', 2); c.restore(); glow(c, x, y, 26, i % 2 ? '#ff8a3a' : '#ff4fd8', al); }
        for (let i = 0; i < 4; i++) { const u = (k - i * .25) / 2.2; if (u > 0 && u < 1) { c.save(); c.translate(sx, sy); c.scale(1, .5); Draw.ellipse(c, 0, 0, 1100 * Math.sqrt(u), 1100 * Math.sqrt(u), null, `rgba(255,${200 - i * 30},255,${1 - u})`, 22 * (1 - u) + 1); c.restore(); } }
        glow(c, sx, sy, 520 * Math.exp(-k * .5), '#ffb3f0', Math.exp(-k * .6)); glow(c, sx, sy, 260 * Math.exp(-k * .4), '#fff', Math.exp(-k * .5));
        const fl = Math.exp(-k * 1.5); if (fl > .01) { c.globalAlpha = Math.min(1, fl * 1.3); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
      }
    }
    victory(c, t) { this.space(c, t, 14); glow(c, 1040, 190, 320, '#ffd98a', .6); earth(c, 640, 960, 520, 1.3); c.save(); c.translate(185, 640); c.scale(2.5, 2.5); INV.Player.sprite(c, { t, state: 'victory', vx: 60, runPhase: 0, grounded: true, aim: 0, teeter: 0 }); c.restore();
      for (let i = 0; i < 6; i++) { const u = (t * .45 + i / 6) % 1, k = Math.floor(t * .45 + i / 6) * 6 + i, x = 130 + Math.abs(Math.sin(k * 9.7)) * 1020, y = 90 + Math.abs(Math.cos(k * 5.3)) * 260, col = ['#3df2ff', '#ff4fd8', '#9dff4a', '#ffcf3a'][k % 4]; for (let j = 0; j < 18; j++) { const a = j / 18 * U.TAU, r = 130 * Math.sqrt(u); glow(c, x + Math.cos(a) * r, y + Math.sin(a) * r + u * u * 60, 13, col, 1 - u); } } }
  }
  INV.Background = Background;
})();
