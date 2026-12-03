/* audio.js — every sound is synthesised live with Web Audio (original, no asset files). */
'use strict';
(() => {
  const { Store } = INV;
  class AudioManager {
    constructor() { this.ctx = null; this.track = null; this.timer = null; this.last = {}; }
    /** Must be called from a user gesture at least once (browser autoplay rules). */
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        const comp = this.ctx.createDynamicsCompressor();
        this.master.connect(comp); comp.connect(this.ctx.destination);
        this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
        this.musicBus = this.ctx.createGain(); this.musicBus.connect(this.master);
        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, len);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.applyVolumes();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.track && !this.timer) this.runMusic();
    }
    applyVolumes() {
      if (!this.ctx) return;
      const s = Store.data;
      this.master.gain.value = s.sound ? .8 : 0;
      this.sfxBus.gain.value = s.sfx; this.musicBus.gain.value = s.music * .55;
    }
    toggle() { Store.data.sound = !Store.data.sound; Store.save(); this.unlock(); this.applyVolumes(); return Store.data.sound; }

    tone(type, f0, f1, dur, vol, delay = 0, bus) {
      const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(Math.max(1, f0), t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
      o.connect(g); g.connect(bus || this.sfxBus); o.start(t); o.stop(t + dur + .02);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    }
    noise(f0, f1, dur, vol, delay = 0, type = 'lowpass', bus) {
      const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noiseBuf; s.loop = true; f.type = type;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
      s.connect(f); f.connect(g); g.connect(bus || this.sfxBus); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
      s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); };
    }
    play(name) {
      if (!this.ctx || !Store.data.sound || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      if (now - (this.last[name] || -1) < .045) return;     // avoid stacking identical sounds
      this.last[name] = now;
      const T = this.tone.bind(this), N = this.noise.bind(this);
      switch (name) {
        case 'laser': T('sawtooth', 1150, 190, .14, .13); T('square', 1700, 420, .07, .05); break;
        case 'hit': T('square', 420, 160, .06, .07); break;
        case 'clank': T('triangle', 1500, 800, .09, .09); break;
        case 'alien': T('sawtooth', 300, 620, .16, .08); T('square', 190, 90, .2, .05); break;
        case 'jump': T('sine', 280, 780, .24, .22); T('triangle', 560, 1100, .16, .06); break;
        case 'land': N(320, 80, .1, .16); break;
        case 'coin': T('square', 990, 990, .07, .07); T('square', 1320, 1320, .16, .07, .06); break;
        case 'power': [523, 659, 784, 1047].forEach((f, i) => T('triangle', f, f * 1.02, .2, .16, i * .07)); break;
        case 'hurt': T('sawtooth', 260, 60, .3, .24); N(900, 120, .22, .2); break;
        case 'die': T('sawtooth', 440, 40, .9, .24); N(700, 60, .8, .24); break;
        case 'boom': N(1600, 60, .4, .4); T('sine', 160, 40, .35, .32); break;
        case 'bossShot': T('sawtooth', 520, 110, .3, .15); T('sine', 130, 60, .3, .18); break;
        case 'charge': T('sine', 140, 900, .8, .12); T('triangle', 70, 450, .8, .08); break;
        case 'beam': T('sawtooth', 95, 70, .6, .24); N(2600, 500, .5, .2); break;
        case 'missile': N(500, 2400, .4, .18); T('sawtooth', 180, 320, .35, .08); break;
        case 'wave': N(240, 70, .5, .4); T('sine', 90, 35, .5, .34); break;
        case 'warning': for (let i = 0; i < 4; i++) { T('square', 440, 430, .2, .12, i * .5); T('square', 330, 325, .2, .12, i * .5 + .25); } break;
        case 'shield': T('sine', 900, 400, .25, .14); T('sine', 1350, 600, .25, .07); break;
        case 'bossDie': for (let i = 0; i < 9; i++) N(1800, 60, .5, .34, i * .28); T('sine', 120, 25, 3, .4); N(900, 40, 2.2, .5, 2.5); break;
        case 'win': [523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => { T('square', f, f, .26, .09, i * .14); T('triangle', f / 2, f / 2, .3, .13, i * .14); }); break;
        case 'over': [440, 392, 330, 262, 196].forEach((f, i) => T('triangle', f, f * .97, .5, .18, i * .24)); break;
        case 'ui': T('sine', 660, 880, .08, .12); break;
        case 'select': T('triangle', 520, 1040, .16, .18); break;
      }
    }

    /* Step sequencer music. Each track: tempo, root, chord roots per bar, arp pattern, wave types. */
    music(name) {
      if (this.track === name) return;
      this.stopMusic(); this.track = name;
      if (name && this.ctx) this.runMusic();
    }
    runMusic() {
      const S = {
        menu: { bpm: 92, root: 45, bars: [0, -4, 3, -2], arp: [0, 7, 12, 15, 19, 15, 12, 7], drums: 0, lead: 'triangle' },
        l1: { bpm: 124, root: 45, bars: [0, 0, -4, -2], arp: [0, 12, 7, 15, 12, 19, 15, 7], drums: 1, lead: 'square' },
        l2: { bpm: 118, root: 43, bars: [0, 1, 0, -2], arp: [0, 1, 7, 8, 12, 8, 7, 1], drums: 1, lead: 'sawtooth' },
        l3: { bpm: 128, root: 47, bars: [0, 5, -4, 3], arp: [12, 19, 24, 19, 15, 19, 12, 7], drums: 1, lead: 'triangle' },
        l4: { bpm: 134, root: 41, bars: [0, 0, 3, -1], arp: [0, 0, 12, 0, 10, 0, 7, 6], drums: 2, lead: 'square' },
        l5: { bpm: 142, root: 40, bars: [0, -2, -4, -1], arp: [0, 12, 15, 18, 12, 18, 15, 24], drums: 2, lead: 'sawtooth' },
        boss: { bpm: 152, root: 38, bars: [0, 0, 1, -2], arp: [0, 12, 1, 12, 6, 12, 7, 13], drums: 3, lead: 'sawtooth' },
        win: { bpm: 110, root: 48, bars: [0, 7, 9, 5], arp: [0, 4, 7, 12, 16, 12, 7, 4], drums: 1, lead: 'triangle' }
      }[this.track];
      if (!S) return;
      let step = 0, next = this.ctx.currentTime + .08;
      const sp = 60 / S.bpm / 4, hz = m => 440 * Math.pow(2, (m - 69) / 12), B = this.musicBus;
      this.timer = setInterval(() => {
        if (this.ctx.state !== 'running') { next = this.ctx.currentTime + .08; return; }
        if (next < this.ctx.currentTime - .3) next = this.ctx.currentTime + .05;   // recover after tab throttling
        while (next < this.ctx.currentTime + .16) {
          const d = Math.max(0, next - this.ctx.currentTime), s = step % 16, r = S.root + S.bars[((step / 16) | 0) % 4];
          if (s % 2 === 0) this.tone('sawtooth', hz(r - 12), hz(r - 12), sp * 1.7, s % 4 ? .13 : .2, d, B);
          this.tone(S.lead, hz(r + 12 + S.arp[s % 8]), hz(r + 12 + S.arp[s % 8]), sp * 1.5, S.lead === 'triangle' ? .13 : .055, d, B);
          if (s === 0) [0, 7, 12].forEach(k => this.tone('triangle', hz(r + k), hz(r + k), sp * 14, .05, d, B));
          if (S.drums) {
            if (s % 4 === 0 || (S.drums > 1 && s === 14) || (S.drums > 2 && s % 8 === 3)) this.tone('sine', 150, 42, .17, .55, d, B);
            if (s % 8 === 4) this.noise(1900, 700, .14, .24, d, 'bandpass', B);
            if (s % 2 === 0 || S.drums > 1) this.noise(8000, 6500, .04, .07, d, 'highpass', B);
          }
          next += sp; step++;
        }
      }, 40);
    }
    stopMusic() { clearInterval(this.timer); this.timer = null; this.track = null; }
    pause(p) { if (this.musicBus) this.musicBus.gain.value = p ? 0 : Store.data.music * .55; }
  }
  INV.AudioManager = AudioManager;
})();
