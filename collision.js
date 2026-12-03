/* collision.js — geometry tests and the level-surface queries used by physics. */
'use strict';
INV.Collision = {
  rects: (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,

  circleRect(cx, cy, r, b) {
    const dx = cx - INV.U.clamp(cx, b.x, b.x + b.w), dy = cy - INV.U.clamp(cy, b.y, b.y + b.h);
    return dx * dx + dy * dy <= r * r;
  },

  /** Circle against an axis-aligned ellipse (boss hulls). */
  circleEllipse(cx, cy, r, ex, ey, rx, ry) {
    const dx = (cx - ex) / (rx + r), dy = (cy - ey) / (ry + r);
    return dx * dx + dy * dy <= 1;
  },

  /** The pit whose open part contains x (8px of forgiveness at each lip), or null. */
  pitAt(level, x) {
    for (const p of level.pits) if (x > p.x + 8 && x < p.x + p.w - 8) return p;
    return null;
  },

  /** True when something would hold up feet standing at (x, feet). */
  supported(level, x, feet) {
    if (!this.pitAt(level, x)) return true;
    for (const p of level.platforms)
      if (x > p.x - 14 && x < p.x + p.w + 14 && feet <= p.y + 10 && feet > p.y - 220) return true;
    return false;
  },

  /** Highest surface feet can land on moving prevY -> y. Returns {y, plat} or null. */
  landing(level, x, prevY, y) {
    let best = null;
    const test = (top, plat) => { if (prevY <= top + 8 && y >= top && (!best || top < best.y)) best = { y: top, plat }; };
    if (!this.pitAt(level, x)) test(INV.CFG.GROUND, null);
    for (const o of level.obstacles)
      if (o.solid && x + 14 > o.x && x - 14 < o.x + o.w) test(INV.CFG.GROUND - o.h, null);
    for (const p of level.platforms)
      if (x + 14 > p.x && x - 14 < p.x + p.w) test(p.y, p);
    return best;
  },

  /** Solid obstacle blocking a body at (x, feet), allowing small step-ups. */
  blocking(level, x, feet) {
    for (const o of level.obstacles)
      if (o.solid && x + 16 > o.x && x - 16 < o.x + o.w && feet > INV.CFG.GROUND - o.h + 22) return o;
    return null;
  },

  /** Surface height used by walking enemies (they hop over obstacles and hover over pits). */
  enemyFloor(level, x) {
    let y = INV.CFG.GROUND;
    for (const o of level.obstacles)
      if (o.solid && x + 24 > o.x && x - 24 < o.x + o.w) y = Math.min(y, INV.CFG.GROUND - o.h);
    return y;
  }
};
