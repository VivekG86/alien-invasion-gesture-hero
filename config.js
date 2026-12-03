/* config.js — shared namespace, constants, helpers and persistent settings. */
'use strict';
window.INV = {};

INV.CFG = {
  W: 1280, H: 720,          // virtual resolution; the canvas scales to the window
  GROUND: 590,              // y of the ground surface
  MODEL_URL: 'https://teachablemachine.withgoogle.com/models/ZFL6hl_Up/',
  TF_URL: 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js',
  TM_URL: 'https://cdn.jsdelivr.net/npm/@teachablemachine/image@0.8.5/dist/teachablemachine-image.min.js',
  RUN_SPEED: 310, GRAVITY: 2100, JUMP_V: 900,
  LIVES: 3, MAX_HP: 100
};

INV.U = {
  clamp: (v, a, b) => v < a ? a : v > b ? b : v,
  lerp: (a, b, t) => a + (b - a) * t,
  rand: (a, b) => a + Math.random() * (b - a),
  pick: a => a[(Math.random() * a.length) | 0],
  TAU: Math.PI * 2,
  /** Frame-rate independent easing factor. */
  ease: (rate, dt) => 1 - Math.exp(-rate * dt),
  /** Deterministic random generator for scenery. */
  seeded(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
};

/* Cached radial glow sprites: far cheaper than shadowBlur. */
INV.glow = (() => {
  const cache = new Map();
  return (ctx, x, y, r, color, alpha = 1) => {
    if (r <= 0 || alpha <= 0) return;
    let c = cache.get(color);
    if (!c) {
      c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.globalAlpha = .9; g.fillRect(0, 0, 64, 64);
      cache.set(color, c);
    }
    const op = ctx.globalCompositeOperation, a = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a * Math.min(1, alpha);
    ctx.drawImage(c, x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = op; ctx.globalAlpha = a;
  };
})();

INV.Draw = {
  ellipse(c, x, y, rx, ry, fill, stroke, lw) {
    c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, INV.U.TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); }
  },
  poly(c, pts, fill, stroke, lw) {
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); }
  },
  round(c, x, y, w, h, r, fill, stroke, lw) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 2; c.stroke(); }
  },
  line(c, x1, y1, x2, y2, color, w) {
    c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
  },
  /** Two-segment limb. Angles: 0 = straight down, positive = forward. Returns the end point. */
  limb(c, x, y, a1, l1, a2, l2, w, color, edge) {
    const kx = x + Math.sin(a1) * l1, ky = y + Math.cos(a1) * l1;
    const ex = kx + Math.sin(a2) * l2, ey = ky + Math.cos(a2) * l2;
    c.lineCap = c.lineJoin = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(kx, ky); c.lineTo(ex, ey);
    c.strokeStyle = edge || '#0a1024'; c.lineWidth = w + 4; c.stroke();
    c.strokeStyle = color; c.lineWidth = w; c.stroke();
    return { x: ex, y: ey, kx, ky };
  }
};

/* Settings + progress, stored in localStorage when the browser allows it. */
INV.Store = (() => {
  const KEY = 'alien-invasion-v1';
  const data = { sound: true, music: 0.5, sfx: 0.8, confidence: 0.75, sensitivity: 3, unlocked: 1, best: 0 };
  try { Object.assign(data, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage blocked: use defaults */ }
  return { data, save() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* not persisted */ } } };
})();
